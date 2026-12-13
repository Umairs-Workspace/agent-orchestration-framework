// The loop's runtime invocation boundary: grammar and pinned resolution, never phase sequencing.
import { commandError } from '@aof/contracts/error';
import { AUTO_APPROVE_KEY, loopAutoApproveFromConfig, loopRuntimeSettingFromConfig, loopPhaseRuntimesSettingFromConfig, executionRuntimes, executionForPhase, parseRuntimeChoices, phaseChoiceOf } from '@aof/contracts/loop-bounds';
import { validateNativeAssets } from './runtime-assets.mjs';

export const phaseRetryKey = (ref, phase) => `${ref}:${phase}`;

// A native permission halt (156): the unattended adapter declined an approval, so the run is not
// retryable and a bare aof work resume cannot help. The halt carries this remedy instead of a resume command.
const PERMISSION_HALT_REMEDY = "This run recorded a native permission failure. Current Codex drives delegate task-related approvals to native automatic review. After automatic-review setup is available, start a new loop with the same model flags (aof work start, not aof work resume). A bare aof work resume cannot retry this historical run; native policy denials remain in force.";
export function notePermissionHalt(act, details) {
  if (act?.producer === "run-store:not-retryable" && details.failureReason === "operator_action_required") act.remedy = PERMISSION_HALT_REMEDY;
}
// A prompt no one is there to answer (215): the run stopped `blocked_screen` on claude's folder-trust
// or MCP dialog, which no retry gets past. The halt names the folder claude asks about, what would
// answer it on this machine, and the loop to start again: a fresh one, since a bare --resume re-reads
// the same non-retryable run. `facts` is the approvals read for the loop's checkout, `{ root,
// undecided }`, and `autoApprove` the opt-in as it resolved, so a remedy never asks for the trust the
// opt-in already gives.
export const APPROVAL_SCREENS = Object.freeze(["trust", "mcp-approval"]);
export function isApprovalHalt(act, details) {
  return act?.producer === "run-store:not-retryable" && details?.failureReason === "blocked_screen" && APPROVAL_SCREENS.includes(details?.screen);
}
export function noteApprovalHalt(act, details, { root, undecided = [], autoApprove = null, scope }) {
  if (!isApprovalHalt(act, details)) return;
  const trusted = autoApprove?.trust === true;
  const restart = `Then start the loop again: aof work loop ${scope}.`;
  if (details.screen === "trust") {
    act.remedy = `claude is asking whether to trust ${root}, and no one is there to answer it. `
      + (trusted
        ? `work.loop.autoApprove is on, so aof should have recorded that trust before the lane spawned: the claude-trust degrade says why it could not. `
        : `To let loop lanes on this machine answer it, run \`aof work auto-approve --trust\` in ${root}, which writes work.loop.autoApprove to .aof/aof.config.local.json (it trusts the repository for your own claude sessions there too). `)
      + `Or run \`claude\` once in ${root} and answer the prompt yourself. ${restart}`;
    return;
  }
  const servers = undecided.length > 0 ? `${undecided.join(", ")} ${undecided.length === 1 ? "is" : "are"} undecided for ${root}` : `the project's MCP servers are undecided for ${root}`;
  act.remedy = `claude is asking which of this project's MCP servers to enable: ${servers}, and no one is there to answer it. `
    + `To decide them for loop lanes on this machine, run \`aof work auto-approve ${trusted ? "" : "--trust "}--enable <server> --decline <server>\` in ${root}, which writes work.loop.autoApprove to .aof/aof.config.local.json. `
    + `Or run \`claude\` once in ${root} and decide the servers yourself. ${restart}`;
}

// The halt's remedy read off the loop's own checkout as the halt is printed, never earlier, so it names
// what is undecided now. `trust` is claude-trust's reader; a halt of any other kind is left alone.
export async function noteApprovalRemedy(act, details, { trust, workspace, scope }) {
  if (!isApprovalHalt(act, details) || trust?.readRepositoryApprovals == null || workspace == null) return;
  const autoApprove = loopAutoApproveFromConfig(workspace);
  const facts = await trust.readRepositoryApprovals(workspace.projectRoot, { autoApprove: autoApprove ?? undefined });
  noteApprovalHalt(act, details, { ...facts, autoApprove, scope });
}

// A malformed `work.loop.autoApprove` is refused `loop-bound-unresolved`, naming the key, before any lane
// opens, as `work.loop.repair` is: the lanes would otherwise run as if it were off, and stop on the
// prompt it was set to answer. Answers the refusal, or null.
export function autoApproveRefusal(workspace) {
  if (loopAutoApproveFromConfig(workspace) !== null) return null;
  return { code: "loop-bound-unresolved", field: AUTO_APPROVE_KEY, message: `${AUTO_APPROVE_KEY} must be { "trust": true, "mcpServers": { "enable": [...], "decline": [...] } } (it is off when unset); \`aof project validate\` names what is wrong with it.` };
}

export function permissionHaltLine(state) {
  if (state.act.remedy == null || state.act.producer !== "run-store:not-retryable") return null;
  return `${state.scope} — halted on ${state.act.stop} at ${state.act.ref ?? state.scope} (producer ${state.act.producer}). ${state.act.remedy}`;
}

// The loop's `sessions` table speaks 143/03's provenance words: a value read from configuration is
// `config`. The execution envelope keeps the exact config path it came from (154/ADR-002); only the
// table the loop declares and probes is mapped back, so neither record loses what it promised.
const tableSource = (source) => (typeof source === "string" && source.startsWith("work.agents.") ? "config" : source);
export const loopSessionTable = (phases) => Object.fromEntries(Object.entries(phases).map(([phase, entry]) =>
  [phase, { ...entry, modelSource: tableSource(entry.modelSource), effortSource: tableSource(entry.effortSource) }]));

// Old loops could relabel a repair retry as verify while keeping its Claude
// envelope. Preserve that failed record, but start a correctly selected phase.
export function compatiblePhaseRetry(entry, phase, execution) {
  const record = entry?.prior;
  if (record?.brief?.loop?.phase !== phase) return null;
  if (execution != null && record.execution != null) {
    // 222/00 — review compares its own pinned choice when the plan carries one, else build's.
    const wanted = phaseChoiceOf(execution, phase);
    const prior = phaseChoiceOf(record.execution, phase);
    if (wanted.runtime !== prior.runtime || ['model', 'effort'].some(key => wanted[key] !== prior[key])) return null;
  }
  return entry;
}

// Internal mesh transport, consumed only by the CLI launch context. It is not a setting.
export function decodeExecutionHandoff(text, resolveExecutionResume) {
  if (text === undefined) return null;
  if (typeof text !== "string" || Buffer.byteLength(text) > 65536) throw commandError("Invalid mesh execution transport", "invalid-record", 409);
  let value;
  try { value = JSON.parse(text); } catch { throw commandError("Invalid mesh execution transport", "invalid-record", 409); }
  return resolveExecutionResume({ execution: value });
}

const INHERITED = "inherit-build";
// The sessions-table row for code review: its own pinned choice (runtime included), or — on a plan
// that pins none — the recorded build choice, marked as inherited.
function reviewRow(execution, table) {
  const own = execution == null ? null : executionForPhase(execution, "review")?.phases?.review;
  const choice = execution == null ? { ...table.build } : phaseChoiceOf(execution, "review");
  if (own != null) return loopSessionTable({ review: choice }).review;
  return { ...loopSessionTable({ review: choice }).review, modelSource: choice.model == null ? null : INHERITED, effortSource: INHERITED };
}

export function createRuntimeInvocation({ claudeModelFamily, configuredSessionModels, configuredCodeReview, normalizeEffort, parseSessionChoices, resolveDecisionReview, resolveCodeReview, resolveExecution, resolveExecutionResume, runtimeSession, managedCodexAssets, validateAssets = validateNativeAssets, withPlannedChoices = ({ choices, runtime }) => ({ choices, runtime }) }) {
  const flagValues = (value) => (Array.isArray(value) ? value : typeof value === "string" && value.length > 0 ? [value] : []);
  function requestedSessions(input, native = false) {
    const model = flagValues(input?.model);
    const thinking = flagValues(input?.thinking);
    const effortLevels = native ? [...new Set(["low", "medium", "high", "xhigh", "max", ...thinking.map(value => value.split("=").at(-1)), ...model.filter(value => value.includes(":")).map(value => value.split(":").at(-1)).filter(value => /^[a-z][a-z-]*$/.test(value))])] : undefined;
    const parsed = parseSessionChoices({ model, thinking }, effortLevels == null ? {} : { effortLevels });
    if (parsed.refusal) throw commandError(parsed.refusal.message, parsed.refusal.code, 400);
    const unphased = thinking.find((value) => typeof value === "string" && !value.includes("="));
    const { "decision-review": decisionChoice, ...choices } = parsed.choices;
    return { choices, decisionChoice, explicit: model.length + thinking.length > 0, thinking: unphased === undefined ? null : normalizeEffort(unphased) };
  }


  // 156 widens the effort words for Codex's own levels. Only a model that is not a Claude alias or id
  // (flagged or configured) can route a phase to Codex, so a Claude-only request keeps 143/03's door:
  // an unknown level is refused before any registered read.
  function codexEligibleModels(input, ctx) {
    const flagged = Object.values(requestedSessions(input, true).choices).map(choice => choice.model);
    const configured = [...Object.values(configuredSessionModels(ctx.workspace.config)), configuredCodeReview?.(ctx.workspace.config)?.model];
    return [...flagged, ...configured].some(model => typeof model === "string" && model.trim() !== "" && !claudeModelFamily(model));
  }

  function requestedRuntimeSessions(input, ctx) {
    const flags = parseRuntimeChoices(input.runtime);
    const native = Object.values(flags).includes("codex") || Object.values(loopPhaseRuntimesSettingFromConfig(ctx.workspace).value ?? {}).includes("codex")
      || codexEligibleModels(input, ctx)
      || executionRuntimes(ctx.executionHandoff).includes("codex") || loopRuntimeSettingFromConfig(ctx.workspace).value === "codex" || input.resume === true;
    return requestedSessions(input, native);
  }

  // A code-review refusal from the resolver, as the command-error contract the loop's door speaks.
  const CODE_REVIEW_REFUSALS = { "decision-review-off": 400, "decision-review-conflict": 400, "code-review-off": 400, "code-review-conflict": 400, "execution-resume-conflict": 409, "plan-step-runtime-mismatch": 400 };
  function codeReviewDecision(decide) {
    try { return decide(); }
    catch (error) {
      if (Object.hasOwn(CODE_REVIEW_REFUSALS, error?.code ?? "")) throw commandError(error.message.replace(/^[^:]*\((?:flag|plan)\): /u, ""), error.code, CODE_REVIEW_REFUSALS[error.code]);
      throw error;
    }
  }

  async function resolveRuntimeInvocation({ input, ctx, resume, resolved, sessionRequest, planned = { codeReview: false, steps: [] } }) {
    const configured = loopRuntimeSettingFromConfig(ctx.workspace);
    // 222/00 — code review on or off, settled before any plan is resolved or run minted.
    // A resume keeps what its declaration recorded; the owner (FF-15402) decides both cases.
    const resuming = input.resume === true && resume.lastDeclaration != null;
    // 229/ADR-003 §3-§4 — a fresh run's plans: a step's own session choices lie over the flags (the owner
    // lays them, FF-15402), and a plan's `code-review` step turns review on. A resume reads neither: it
    // keeps the choices its declaration pinned, whatever the plan says since. Whether review is on reads
    // the operator's own flags, never the plan's choices laid over them: a plan's review model is not a
    // `--model code-review=` the operator gave, so it neither conflicts with `--no-code-review` nor
    // records the flag as the source.
    const fresh = resuming || ctx.executionHandoff != null ? { choices: sessionRequest.choices, runtime: input.runtime }
      : codeReviewDecision(() => withPlannedChoices({ choices: sessionRequest.choices, runtime: input.runtime, steps: planned.steps }));
    const codeReview = !resuming && ctx.executionHandoff != null ? { on: executionForPhase(ctx.executionHandoff, "review")?.phases?.review != null, source: "plan" }
      : codeReviewDecision(() => resolveCodeReview(ctx.workspace.config, { choices: sessionRequest.choices, runtime: input.runtime, off: input.noCodeReview === true, recorded: resuming ? resume.lastDeclaration.codeReview : null, planned: planned.codeReview === true }));
    resolved.codeReview = codeReview;
    const review = codeReview.on === true;
    const checkAssets = async execution => {
      const security = planned.securityReview === true;
      const phases = review || security ? ["refine", "build", "verify", "review"] : ["refine", "build", "verify"];
      let inventory;
      for (const phase of phases) {
        if (execution == null || executionForPhase(execution, phase).runtime !== "codex") continue;
        await validateAssets(ctx.workspace.projectRoot, phase, ctx.workspace.config, {
          managedCodexAssets: config => inventory ??= managedCodexAssets(config),
          lens: phase === "review" && security ? "security" : null,
        });
      }
    };
    // A plan with code review on is always resolved, so its choice is pinned with the declaration.
    let capabilities = {};
    const decision = (allowUnproven) => codeReviewDecision(() => resolveDecisionReview?.(ctx.workspace.config, {
      choice: sessionRequest.decisionChoice, runtime: input.runtime, suppress: input.noDecisionReview === true,
      recorded: resuming ? resume.lastDeclaration.decisionReview ?? null : undefined,
      step: planned.decisionStep, subject: planned.subject, attempts: resolved.cap,
      refine: phaseChoiceOf(resolved.execution, "refine") ?? resolved.sessions?.refine,
      capabilities, allowUnproven,
    }));
    const previewReview = decision(true);
    const hasRuntime = review || fresh.runtime !== undefined || configured.present || loopPhaseRuntimesSettingFromConfig(ctx.workspace).value !== undefined
      || Object.values(fresh.choices).some(choice => choice.model !== undefined) || Object.keys(configuredSessionModels(ctx.workspace.config)).length > 0;
    if (resuming) {
      const pinned = resolveExecutionResume?.(resume.lastDeclaration, { runtime: input.runtime, choices: sessionRequest.choices, ...(ctx.executionHandoff == null ? {} : { execution: ctx.executionHandoff }) });
      if (pinned != null) { resolved.execution = pinned; resolved.sessions = loopSessionTable(pinned.phases); }
    } else if (ctx.executionHandoff != null) {
      const pinned = resolveExecutionResume({ execution: ctx.executionHandoff }, { runtime: input.runtime, choices: sessionRequest.choices });
      resolved.execution = pinned; resolved.sessions = loopSessionTable(pinned.phases);
    } else if (hasRuntime) {
      // A plan's code-review choice never reaches here with review off: `--no-code-review` takes the step
      // out, choices and all, before the plans' choices are laid (plan-steps.mjs `forRun`).
      const { choices } = fresh;
      const preview = resolveExecution(ctx.workspace.config, { runtime: fresh.runtime, choices, allowUnproven: true, review });
      try {
        if (executionRuntimes(preview).includes("codex")) capabilities = { codex: await runtimeSession.inspectCapabilities("codex", { ...(ctx.agentSessionDriverOptions ?? {}), cwd: ctx.workspace.projectRoot }) };
      } catch (error) {
        if (["runtime_unavailable", "unsupported_profile", "runtime_discovery_failed", "runtime_preflight_failed"].includes(error.code)) throw commandError(error.message, error.code, 409);
        throw error;
      }
      resolved.execution = resolveExecution(ctx.workspace.config, { runtime: fresh.runtime, choices, capabilities, review });
      resolved.sessions = loopSessionTable(resolved.execution.phases);
    }
    if (review) resolved.sessions = { ...Object.fromEntries(Object.entries(resolved.sessions ?? {}).filter(([phase]) => phase !== "review")), review: reviewRow(resolved.execution, resolved.sessions) };
    else if (resolved.sessions?.review !== undefined) resolved.sessions = Object.fromEntries(Object.entries(resolved.sessions).filter(([phase]) => phase !== "review"));
    if (previewReview) {
      const selected = decision(true);
      if (!resuming && selected.runtime === "codex" && !capabilities.codex && !input.dryRun) {
        capabilities.codex = await runtimeSession.inspectCapabilities("codex", { ...(ctx.agentSessionDriverOptions ?? {}), cwd: ctx.workspace.projectRoot });
      }
      resolved.decisionReview = decision(input.dryRun === true);
    }
    await checkAssets(resolved.execution);
  }
  return Object.freeze({ requestedSessions, requestedRuntimeSessions, resolveRuntimeInvocation });
}
