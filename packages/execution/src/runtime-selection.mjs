import { EXECUTION_RUNTIMES, resolveLoopRuntime, loopRuntimeSettingFromConfig, loopPhaseRuntimesSettingFromConfig, executionForPhase, parseRuntimeChoices, phaseChoiceOf } from "@aof/contracts/loop-bounds";
import { PLAN_STEP_PHASES } from "@aof/contracts/work-plan";
import { promptVersionFromConfig } from "@aof/contracts/agent-mode";
import { currentExecution } from "@aof/contracts/legacy-run-values";
import { DEFAULT_EFFORT, EFFORT_LEVELS, SESSION_PHASES, PLAN_PHASES, CODE_REVIEW_PHASE, CODE_REVIEW_FLAG_PHASE, CODE_REVIEW_CONFIG_PATH, normalizeEffort, resolveSessionLaunch } from "./session-model.mjs";

const own = (object, key) => Object.prototype.hasOwnProperty.call(object ?? {}, key);
const object = value => value !== null && typeof value === "object" && !Array.isArray(value);
const named = value => typeof value === "string" && value.trim().length > 0;
export const EXECUTION_PROFILES = Object.freeze({
  claude: Object.freeze({ transport: "pty", profile: "claude-pty-v1", profileVersion: 1 }),
  codex: Object.freeze({ transport: "app-server-stdio", profile: "codex-app-server-v1", profileVersion: 1 }),
});

function fail(code, path, source, detail) {
  const error = new Error(`${path} (${source}): ${detail}`);
  Object.assign(error, { code, path, source });
  throw error;
}
function closed(value, keys, path, source = "project") {
  if (!object(value)) fail("invalid-runtime-settings", path, source, "must be an object");
  for (const key of Object.keys(value)) {
    if (!keys.includes(key)) fail("invalid-runtime-settings", `${path}.${key}`, source, "unknown setting");
  }
}

// A missing advisor leaves all model routing as configured by the project. An explicit runtime
// wins; otherwise the model's own family or catalogue entry names it (`runtimeForModel`), and an
// opaque id no catalogue contradicts stays the Codex one-shot it was before a runtime was named.
export function refinementAdvisor(config, { capabilities = {} } = {}) {
  const setting = config?.work?.agents?.advisor;
  if (setting === undefined) return null;
  const key = "work.agents.advisor";
  closed(setting, ["runtime", "model", "effort"], key);
  if (setting.runtime !== undefined && !EXECUTION_RUNTIMES.includes(setting.runtime)) fail("invalid-runtime-settings", key, "project", "expected runtime claude or codex");
  if (!named(setting.model)) fail("invalid-runtime-settings", key, "project", "expected a non-empty model id");
  if (setting.effort !== undefined && !["low", "medium", "high", "xhigh"].includes(setting.effort)) {
    fail("invalid-runtime-settings", key, "project", "expected effort low, medium, high or xhigh");
  }
  const model = setting.model.trim();
  const runtime = setting.runtime ?? runtimeForModel(model, capabilities, { allowUnproven: true, path: key, source: "project" });
  return { runtime, model, effort: setting.effort ?? "high" };
}

// ── THE NATIVE ADVISOR PAIR (221/ADR-002) ──
//
// A driven Claude session can start with `--advisor <model>`. Claude Code silently drops an advisor
// that ranks below the session's own model, so the loop checks the pair before it spawns and refuses
// one it cannot show to be accepted. The table is Claude Code's published eligibility table (read
// 2026-12-06, https://code.claude.com/docs/en/advisor): an advisor must rank at or above the session
// model, an equal model is accepted, and a model outside the table is never guessed at.
//
// The four aliases resolve to a family's built-in default, which advances with Claude Code. These
// are what Claude Code 2.1.336 answered when each was run on 2026-12-06 (the `modelUsage` of a
// no-tools print call). Name a full model id to pin a pair against a later or earlier default.
const CLAUDE_ALIAS_DEFAULTS = Object.freeze({ fable: "claude-fable-5-2", opus: "claude-opus-5-5", sonnet: "claude-sonnet-5-5", haiku: "claude-haiku-5-5" });
const ver = (major, minor = 0) => major * 100 + minor;
const span = (family, lo, hi = lo) => ({ family, lo, hi });
const atLeast = (family, lo = 0) => span(family, lo, Infinity);
const HAIKU_5_5 = span("haiku", ver(5, 5));
const ADVISOR_TABLE = Object.freeze([
  [span("haiku", ver(4, 5)), [atLeast("fable"), atLeast("opus"), atLeast("sonnet"), HAIKU_5_5]],
  [span("sonnet", ver(4, 6)), [atLeast("fable"), atLeast("opus"), atLeast("sonnet"), HAIKU_5_5]],
  [span("opus", ver(4, 6)), [atLeast("fable"), atLeast("opus"), atLeast("sonnet", ver(5)), HAIKU_5_5]],
  [span("sonnet", ver(5)), [atLeast("fable"), atLeast("opus", ver(4, 7)), atLeast("sonnet", ver(5)), HAIKU_5_5]],
  [HAIKU_5_5, [atLeast("fable"), atLeast("opus", ver(4, 7)), atLeast("sonnet", ver(5)), HAIKU_5_5]],
  [span("opus", ver(4, 7), ver(4, 8)), [atLeast("fable"), atLeast("opus", ver(4, 7)), span("sonnet", ver(5, 5))]],
  [span("sonnet", ver(5, 5)), [atLeast("fable"), atLeast("opus", ver(5)), span("sonnet", ver(5, 5))]],
  [span("opus", ver(5), ver(5, 5)), [atLeast("fable"), atLeast("opus", ver(5))]],
  [span("fable", ver(5)), [span("fable", ver(5), ver(5, 2))]],
  [span("fable", ver(5, 1)), [span("fable", ver(5, 1), ver(5, 2))]],
  [span("fable", ver(5, 2)), [span("fable", ver(5, 2))]],
]);

// The family and version a Claude model name stands for, or null when it cannot be told.
function claudeIdentity(name) {
  if (!named(name)) return null;
  const bare = name.trim().replace(/\[1m\]$/u, "");
  const id = CLAUDE_ALIAS_DEFAULTS[bare] ?? bare;
  const found = /^claude-(fable|opus|sonnet|haiku)-(\d+)(?:-(\d{1,2}))?(?:-\d{8})?$/u.exec(id);
  return found == null ? null : { id, family: found[1], version: ver(Number(found[2]), Number(found[3] ?? 0)) };
}
const within = (identity, range) => identity.family === range.family && identity.version >= range.lo && identity.version <= range.hi;

// nativeAdvisorFor(config, { phase, autonomous, model }) -> `{ model }` to attach as `--advisor`, or null.
// Only an autonomous refine or build on a Claude session whose configured advisor is a Claude model
// attaches one; every other launch, and every other pairing, returns null. A pair the table does not
// accept, or one whose models cannot be identified, is refused here, before any session is spawned.
export function nativeAdvisorFor(config, { phase, autonomous, model } = {}) {
  if (autonomous !== true || !["refine", "build"].includes(phase)) return null;
  const advisor = refinementAdvisor(config);
  if (advisor?.runtime !== "claude") return null;
  const refuse = detail => fail("advisor-ineligible", "work.agents.advisor", "project", detail);
  const settable = `set work.agents.session.models.${phase} (or pass --model) to a Claude model this check can identify, such as claude-opus-4-8`;
  if (!named(model)) refuse(`the ${phase} session has no explicit model, so its default cannot be matched to the native advisor eligibility table; ${settable}`);
  const parent = claudeIdentity(model);
  if (parent == null) refuse(`the ${phase} session model "${model}" is not a Claude model this check can identify; ${settable}`);
  const chosen = claudeIdentity(advisor.model);
  if (chosen == null) refuse(`the advisor model "${advisor.model}" is not a Claude model this check can identify as a supported advisor; name an alias (fable, opus, sonnet) or a full id such as claude-sonnet-5-5`);
  const row = ADVISOR_TABLE.find(([main]) => within(parent, main));
  if (row == null) refuse(`the ${phase} session model ${model} (${parent.id}) is outside the models Claude Code lets use an advisor`);
  if (!row[1].some(range => within(chosen, range))) {
    refuse(`the ${phase} session model ${model} (${parent.id}) cannot use the advisor ${advisor.model} (${chosen.id}): an advisor must rank at or above the session's model, and Claude Code would drop this one silently`);
  }
  return { model: advisor.model };
}

// ── CODE REVIEW (222/00, ADR-001) ──
//
// `work.agents.codeReview` turns code review on; its optional `model`, `runtime` and `effort` override
// build's part by part, and an empty `{}` reviews with build's own choice. Answers the validated
// block, or null when it is absent (code review off in settings).
export function codeReviewSetting(config) {
  return reviewerSetting(config, "codeReview", CODE_REVIEW_CONFIG_PATH);
}

export const decisionReviewSetting = config => reviewerSetting(config, "decisionReview", "work.agents.decisionReview");

function reviewerSetting(config, name, key) {
  const agents = config?.work?.agents;
  if (!own(agents, name)) return null;
  const setting = agents[name];
  closed(setting, ["runtime", "model", "effort"], key);
  if (setting.runtime !== undefined && !EXECUTION_RUNTIMES.includes(setting.runtime)) fail("invalid-runtime-settings", `${key}.runtime`, "project", "expected runtime claude or codex");
  for (const part of ["model", "effort"]) if (setting[part] !== undefined && !named(setting[part])) fail("invalid-runtime-settings", `${key}.${part}`, "project", "must be a non-empty string");
  return {
    ...(setting.runtime === undefined ? {} : { runtime: setting.runtime }),
    ...(setting.model === undefined ? {} : { model: setting.model.trim() }),
    ...(setting.effort === undefined ? {} : { effort: setting.effort }),
  };
}

// resolveCodeReview(config, { choices, runtime, off, recorded }) -> `{ on, source }`, before any plan is resolved.
// On from the flag (`--model code-review=<model>`, source `flag`) or from settings (source `settings`);
// off by default (source `default`) or for one run by `--no-code-review` (source `flag`). A code-review
// effort or runtime alone, with code review off, has nothing to apply to and is refused, naming the flag
// that turns it on; so is `--no-code-review` given beside a code-review choice.
//
// On a RESUME, `recorded` is the declaration's own `codeReview` and a resume keeps it: `--no-code-review`
// against a recorded "on", or a code-review choice against a recorded "off", is a resume conflict. A
// declaration that recorded nothing (written before 222, or off by default) resolves as a fresh start
// would; its review choice is then the recorded build choice (`resolveExecutionResume`).
//
// 229/ADR-003 §3 — CODE REVIEW IS A PLAN STEP. `planned` is true when an item's plan holds `code-review`:
// it turns code review on (source `plan`) where nothing else did. `--no-code-review` still wins for the
// run, and the accept gate still owes the step (ADR-004).
export function resolveCodeReview(config, { choices = {}, runtime, off = false, recorded = null, planned = false } = {}) {
  const choice = choices?.[CODE_REVIEW_PHASE] ?? {};
  const runtimeFlag = parseRuntimeChoices(runtime)[CODE_REVIEW_PHASE];
  const flagged = choice.model !== undefined || choice.effort !== undefined || runtimeFlag !== undefined;
  if (object(recorded)) {
    if (off === true && recorded.on === true) fail("execution-resume-conflict", "--no-code-review", "flag", "this loop was declared with code review on, and a resume keeps it. Start a fresh loop to run without it.");
    if (flagged && recorded.on !== true) fail("execution-resume-conflict", choice.modelFlag ?? choice.effortFlag ?? "--runtime", "flag", `this loop was declared with code review off, and a resume keeps it: a ${CODE_REVIEW_FLAG_PHASE} model, effort or runtime has nothing to apply to. Start a fresh loop with --model ${CODE_REVIEW_FLAG_PHASE}=<model>[:<effort>].`);
    return { on: recorded.on === true, source: recorded.source ?? null };
  }
  const setting = codeReviewSetting(config);
  if (off === true) {
    if (flagged) fail("code-review-conflict", "--no-code-review", "flag", `--no-code-review turns code review off for this run, so it cannot also be given a ${CODE_REVIEW_FLAG_PHASE} model, effort or runtime. Give one.`);
    return { on: false, source: "flag" };
  }
  if (named(choice.model)) return { on: true, source: "flag" };
  if (setting !== null) return { on: true, source: "settings" };
  if (planned === true) return { on: true, source: "plan" };
  if (flagged) {
    const given = choice.effort !== undefined ? `${choice.effortFlag ?? "--thinking"} ${CODE_REVIEW_FLAG_PHASE}=${choice.effort}` : `--runtime ${CODE_REVIEW_FLAG_PHASE}=${runtimeFlag}`;
    fail("code-review-off", choice.effortFlag ?? (choice.effort !== undefined ? "--thinking" : "--runtime"), "flag",
      `${given} only shapes code review, and code review is off for this run. Turn it on with --model ${CODE_REVIEW_FLAG_PHASE}=<model>[:<effort>], or in settings with ${CODE_REVIEW_CONFIG_PATH}.`);
  }
  return { on: false, source: "default" };
}

// 229/ADR-003 §4 — A PLAN STEP'S OWN SESSION. A step's `model`, `effort` and `runtime` are phase choices,
// and the plan's beat the flags for that step alone (the plan step, then `--model`/`--thinking`, then
// config), so they are laid over the flag choices here, in the owner of execution choices (FF-15402),
// before `resolveCodeReview` and `resolveExecution` read them. A model the step's runtime cannot launch
// is refused before any session starts, naming the item, the step, the model and the runtime. `steps` holds
// at most one entry per step name (the loop's `forRun` keeps the first plan's), so two plans never blend.
export function withPlannedChoices({ choices = {}, runtime, steps = [] } = {}) {
  const merged = { ...choices };
  let runtimes = runtime === undefined ? [] : [...(Array.isArray(runtime) ? runtime : [runtime])];
  for (const step of steps) {
    const phase = PLAN_STEP_PHASES[step?.step];
    if (phase === undefined) continue;
    const flagPhase = phase === CODE_REVIEW_PHASE ? CODE_REVIEW_FLAG_PHASE : phase;
    const from = `${typeof step.item === "string" ? `${step.item}'s` : "the"} plan's ${step.step} step`;
    if (step.runtime !== undefined) {
      if (!EXECUTION_RUNTIMES.includes(step.runtime)) fail("plan-step-runtime-mismatch", from, "plan", `${from} names the runtime ${step.runtime}; expected claude or codex`);
      if (named(step.model) && (step.runtime === "claude") !== claudeModelFamily(step.model.trim())) {
        fail("plan-step-runtime-mismatch", from, "plan", `${from} names the model ${step.model}, which the runtime ${step.runtime} cannot launch`);
      }
      runtimes = [...runtimes.filter((value) => !String(value).startsWith(`${flagPhase}=`)), `${flagPhase}=${step.runtime}`];
    }
    const part = {
      ...(named(step.model) ? { model: step.model.trim(), modelFlag: from } : {}),
      ...(named(step.effort) ? { effort: step.effort, effortFlag: from } : {}),
    };
    if (Object.keys(part).length > 0) merged[phase] = { ...merged[phase], ...part };
  }
  return { choices: merged, runtime: runtimes.length === 0 ? runtime : runtimes };
}

export function validateRuntimeSettings(config, { roles = null } = {}) {
  const agents = config?.work?.agents;
  if (own(agents, "session")) {
    closed(agents.session, ["models", "effort"], "work.agents.session");
    for (const [part, map] of Object.entries(agents.session)) {
      closed(map, SESSION_PHASES, `work.agents.session.${part}`);
      for (const [phase, value] of Object.entries(map)) {
        if (!named(value)) fail("invalid-runtime-settings", `work.agents.session.${part}.${phase}`, "project", "must be a non-empty string");
      }
    }
  }
  const configuredRuntime = loopRuntimeSettingFromConfig({ config });
  if (configuredRuntime.present && resolveLoopRuntime(configuredRuntime.value) === null) {
    fail("unsupported-runtime", "work.loop.runtime", "project", "expected claude or codex");
  }
  const phaseRuntimes = loopPhaseRuntimesSettingFromConfig({ config });
  if (phaseRuntimes.present) {
    closed(phaseRuntimes.value, SESSION_PHASES, "work.loop.runtimes");
    for (const [phase, runtime] of Object.entries(phaseRuntimes.value)) {
      if (!EXECUTION_RUNTIMES.includes(runtime)) fail("unsupported-runtime", `work.loop.runtimes.${phase}`, "project", "expected claude or codex");
    }
  }
  codeReviewSetting(config);
  decisionReviewSetting(config);
  if (!own(agents, "runtimes")) return;
  const root = "work.agents.runtimes";
  closed(agents.runtimes, EXECUTION_RUNTIMES, root);
  for (const [runtime, settings] of Object.entries(agents.runtimes)) {
    const base = `${root}.${runtime}`;
    closed(settings, ["session", "models", "effort"], base);
    if (own(settings, "session")) {
      closed(settings.session, ["models", "effort"], `${base}.session`);
      for (const [part, map] of Object.entries(settings.session)) {
        closed(map, SESSION_PHASES, `${base}.session.${part}`);
        for (const [phase, value] of Object.entries(map)) {
          if (!named(value)) fail("invalid-runtime-settings", `${base}.session.${part}.${phase}`, "project", "must be a non-empty string");
        }
      }
    }
    for (const part of ["models", "effort"]) {
      if (!own(settings, part)) continue;
      if (!object(settings[part])) fail("invalid-runtime-settings", `${base}.${part}`, "project", "must be a role map");
      for (const [role, value] of Object.entries(settings[part])) {
        if (roles !== null && !roles.includes(role)) fail("invalid-runtime-settings", `${base}.${part}.${role}`, "project", "unknown AOF role");
        if (!named(value)) fail("invalid-runtime-settings", `${base}.${part}.${role}`, "project", "must be a non-empty string");
      }
    }
  }
}

export { parseRuntimeChoices };

// Model ownership selects the transport; native capabilities still decide whether
// that exact model/effort can launch. Unknown names require catalogue discovery.
// A Claude alias or id, known without any capability catalogue. The loop's door asks this before
// any read, to keep Claude's effort vocabulary strict when no model could route to Codex.
// A Codex v2 tier can inherit the phase model. Other roles and the
// phase model itself still require an advertised native identifier.
export function incompatibleCodexHelperModel(config, role, model) {
  return promptVersionFromConfig(config) === 2 && (role === "aof-helper-light" || role === "aof-helper-standard")
    && named(model) && claudeModelFamily(model.trim());
}

export const claudeModelFamily = (model) => /^(?:sonnet|opus|haiku|fable)(?:\[1m\])?$|^opusplan$|^claude-|(?:^|[.:/])(?:anthropic\.)?claude[-.]/.test(model);

export function runtimeForModel(model, capabilities = {}, { allowUnproven = false, path = "--model", source = "flag" } = {}) {
  const matches = EXECUTION_RUNTIMES.filter(runtime => Array.isArray(capabilities[runtime]?.models) && capabilities[runtime].models.some(entry => entry?.id === model || entry?.model === model));
  const family = claudeModelFamily(model) ? "claude"
    : /^(?:gpt-|o\d+(?:-|$))/.test(model) ? "codex" : null;
  const owners = [...new Set([...matches, ...(family == null ? [] : [family])])];
  if (owners.length > 1) fail("ambiguous-model", path, source, "model is advertised by more than one assistant; choose a unique model id");
  if (owners.length === 1) return owners[0];
  if (allowUnproven && capabilities.codex?.models === undefined) return "codex";
  fail("unsupported-model", path, source, "model is not recognized by an assistant; choose an advertised model id");
}

// 222/00 — with `review`, code review's runtime is resolved too: its own runtime flag, else its flag
// model's owner, else the configured `runtime`, else the configured model's owner, else build's.
// An unphased `--runtime` reaches the three session phases only, as an unphased `--model` does.
export function resolvePhaseRuntimes(config, flagged, { choices = {}, capabilities = {}, allowUnproven = false, review = false } = {}) {
  const selected = sessionPhaseRuntimes(config, flagged, { choices, capabilities, allowUnproven });
  if (review !== true) return selected;
  const flags = parseRuntimeChoices(flagged);
  const setting = codeReviewSetting(config) ?? {};
  const flagModel = choices?.[CODE_REVIEW_PHASE]?.model;
  const owner = (model, path, source) => runtimeForModel(model, capabilities, { allowUnproven, path, source });
  selected[CODE_REVIEW_PHASE] = flags[CODE_REVIEW_PHASE] !== undefined ? { runtime: flags[CODE_REVIEW_PHASE], source: "flag" }
    : named(flagModel) ? { runtime: owner(flagModel, choices[CODE_REVIEW_PHASE].modelFlag ?? "--model", "flag"), source: "model" }
    : setting.runtime !== undefined ? { runtime: setting.runtime, source: "project" }
    : named(setting.model) ? { runtime: owner(setting.model, `${CODE_REVIEW_CONFIG_PATH}.model`, "project"), source: "model" }
    : { ...selected.build };
  return selected;
}

function sessionPhaseRuntimes(config, flagged, { choices = {}, capabilities = {}, allowUnproven = false } = {}) {
  validateRuntimeSettings(config);
  const flags = parseRuntimeChoices(flagged);
  const configured = loopRuntimeSettingFromConfig({ config });
  const phaseRuntimes = loopPhaseRuntimesSettingFromConfig({ config }).value;
  return Object.fromEntries(SESSION_PHASES.map(phase => {
    const model = choices[phase]?.model ?? config?.work?.agents?.session?.models?.[phase];
    if (flags[phase] === undefined && flags.default === undefined && named(model)) return [phase, {
      runtime: runtimeForModel(model, capabilities, { allowUnproven, path: choices[phase]?.modelFlag ?? `work.agents.session.models.${phase}`, source: choices[phase]?.model ? "flag" : "project" }), source: "model",
    }];
    return [phase, {
      runtime: flags[phase] ?? flags.default ?? phaseRuntimes?.[phase] ?? configured.value ?? "claude",
      source: flags[phase] !== undefined || flags.default !== undefined ? "flag" : phaseRuntimes?.[phase] !== undefined || configured.present ? "project" : "default",
    }];
  }));
}

// 222/00 (ADR-001) — `review: true` pins code review as a fourth phase of the plan: a v1 envelope gains
// `phases.review`, and a review on another runtime than its neighbours makes the plan mixed, with its
// own native envelope in `phaseExecutions.review`. `reviewBase` is internal: the build choice a review
// on ANOTHER runtime inherits its effort from (never its model, which is the other runtime's).
export function resolveExecution(config, { runtime: flagged, choices = {}, capabilities = {}, roles = null, allowUnproven = false, singleRuntime = false, review = false, reviewBase } = {}) {
  validateRuntimeSettings(config, { roles });
  closed(choices, PLAN_PHASES, "choices", "flag");
  if (review !== true && own(choices, CODE_REVIEW_PHASE)) fail("code-review-off", `choices.${CODE_REVIEW_PHASE}`, "flag", `code review is off, so a ${CODE_REVIEW_FLAG_PHASE} choice has nothing to apply to`);
  if (!singleRuntime) {
    const selected = resolvePhaseRuntimes(config, flagged, { choices, capabilities, allowUnproven, review });
    const reviewChoice = choices[CODE_REVIEW_PHASE];
    // Neutral phase settings work for either provider. Keep their provenance, and
    // keep another provider's choices out of each native validation envelope.
    if (flagged === undefined) choices = Object.fromEntries(SESSION_PHASES.map(phase => [phase, {
      ...Object.fromEntries(["model", "effort"].flatMap(part => {
        const value = config?.work?.agents?.session?.[part === "model" ? "models" : "effort"]?.[phase];
        return named(value) ? [[part, value], [`${part}Flag`, `work.agents.session.${part === "model" ? "models" : "effort"}.${phase}`]] : [];
      })), ...choices[phase],
    }]));
    const nativeConfig = runtime => ({ ...config, work: { ...config?.work, agents: { ...config?.work?.agents,
      session: Object.fromEntries(["models", "effort"].map(part => [part, Object.fromEntries(Object.entries(config?.work?.agents?.session?.[part] ?? {}).filter(([phase]) => selected[phase]?.runtime === runtime))])),
    } } });
    const sessionChoicesOn = runtime => Object.fromEntries(Object.entries(choices).filter(([key]) => key !== CODE_REVIEW_PHASE && selected[key]?.runtime === runtime));
    const withReview = reviewChoice === undefined ? {} : { [CODE_REVIEW_PHASE]: reviewChoice };
    const planned = review === true ? PLAN_PHASES : SESSION_PHASES;
    if (new Set(Object.values(selected).map(value => value.runtime)).size > 1) {
      const phaseExecutions = {};
      for (const phase of SESSION_PHASES) {
        const selection = selected[phase];
        // The native record keeps all of its runtime's settings, never another provider's aliases.
        phaseExecutions[phase] = resolveExecution(nativeConfig(selection.runtime), { runtime: selection.runtime, choices: sessionChoicesOn(selection.runtime), capabilities, roles, allowUnproven, singleRuntime: true });
        phaseExecutions[phase].runtimeSource = selection.source;
      }
      if (review === true) {
        const selection = selected[CODE_REVIEW_PHASE];
        // On build's runtime the review inherits from that native envelope's own build; on
        // another runtime it inherits only build's effort, checked against its own runtime.
        const continued = phaseExecutions.build.phases.build;
        const base = selection.runtime === selected.build.runtime ? undefined : { model: null, modelSource: null, effort: continued.effort, effortSource: "inherit-build" };
        phaseExecutions.review = resolveExecution(nativeConfig(selection.runtime), { runtime: selection.runtime, choices: { ...sessionChoicesOn(selection.runtime), ...withReview }, capabilities, roles, allowUnproven, singleRuntime: true, review: true, reviewBase: base });
        phaseExecutions.review.runtimeSource = selection.source;
      }
      const diagnostics = planned.flatMap(phase => (phaseExecutions[phase].diagnostics ?? []).map(entry => ({ ...entry, phase })));
      return { version: 2, runtime: "mixed", runtimeSource: "phase-map",
        phases: Object.fromEntries(planned.map(phase => [phase, { ...phaseExecutions[phase].phases[phase], runtime: selected[phase].runtime }])),
        phaseExecutions, ...(diagnostics.length ? { unproven: true, diagnostics } : {}) };
    }
    // Phase-only flags/config can also resolve to one runtime; retain the v1 wire format.
    const choice = selected.build;
    const resolved = resolveExecution(nativeConfig(choice.runtime), { runtime: choice.runtime, choices: { ...choices, ...withReview }, capabilities, roles, allowUnproven, singleRuntime: true, review });
    resolved.runtimeSource = choice.source;
    return resolved;
  }
  for (const [phase, choice] of Object.entries(choices)) {
    closed(choice, ["model", "modelFlag", "effort", "effortFlag"], `choices.${phase}`, "flag");
    for (const part of ["model", "effort"]) if (own(choice, part) && !named(choice[part])) fail(`unsupported-${part}`, choice[`${part}Flag`] ?? `choices.${phase}.${part}`, "flag", "must be a non-empty choice");
  }
  const configuredRuntime = loopRuntimeSettingFromConfig({ config });
  const project = configuredRuntime.value;
  const runtime = resolveLoopRuntime(flagged === undefined ? project : flagged);
  const runtimeSource = flagged !== undefined ? "flag" : configuredRuntime.present ? "project" : "default";
  if (runtime === null) fail("unsupported-runtime", flagged !== undefined ? "--runtime" : "work.loop.runtime", runtimeSource, "expected claude or codex");
  const agents = config?.work?.agents ?? {};
  const scoped = agents.runtimes?.[runtime] ?? {};
  const legacy = runtime === "claude" ? agents.session ?? {} : {};
  const session = Object.fromEntries(["models", "effort"].map(part => [part, { ...(legacy[part] ?? {}), ...(scoped.session?.[part] ?? {}) }]));
  const reviewSetting = review === true ? codeReviewSetting(config) ?? {} : {};
  const { compatible, levels, diagnostics } = nativeChoices(runtime, runtimeSource, capabilities, allowUnproven,
    [...Object.values(session.effort ?? {}), ...Object.values(scoped.effort ?? {}), ...Object.values(choices).map(choice => choice.effort), reviewSetting.effort, reviewBase?.effort]);
  const phases = Object.fromEntries(SESSION_PHASES.map(phase => {
    const entry = resolveSessionLaunch({ work: { agents: { session } } }, phase, { choice: choices[phase], effortLevels: levels });
    const modelPath = own(scoped.session?.models, phase) ? `work.agents.runtimes.${runtime}.session.models.${phase}` : `work.agents.session.models.${phase}`;
    const effortPath = own(scoped.session?.effort, phase) ? `work.agents.runtimes.${runtime}.session.effort.${phase}` : `work.agents.session.effort.${phase}`;
    if (entry.modelSource === "config") entry.modelSource = modelPath;
    if (entry.effortSource === "config") entry.effortSource = effortPath;
    // A scoped value must never disappear into the legacy resolver's tolerant fallback.
    const raw = choices[phase]?.effort ?? session.effort?.[phase];
    if (raw !== undefined && (choices[phase]?.effort !== undefined || own(scoped.session?.effort, phase)) && normalizeEffort(raw, { levels }) === null) {
      fail("unsupported-effort", choices[phase]?.effortFlag ?? effortPath, choices[phase]?.effortFlag ?? effortPath, `unsupported effort ${raw}`);
    }
    return [phase, compatible({ model: entry.model ?? null, modelSource: entry.modelSource ?? null, effort: entry.effort, effortSource: entry.effortSource }, choices[phase]?.modelFlag ?? modelPath, choices[phase]?.effortFlag ?? effortPath)];
  }));
  // 222/00 — code review, part by part: its flag, then `work.agents.codeReview`, then build's
  // resolved choice (`inherit-build`), checked against THIS runtime like any other phase.
  if (review === true) {
    const choice = choices[CODE_REVIEW_PHASE] ?? {};
    const base = reviewBase ?? phases.build;
    const settingPath = part => `${CODE_REVIEW_CONFIG_PATH}.${part}`;
    const part = (name, flagWord) => named(choice[name]) ? { value: choice[name], source: choice[`${name}Flag`] ?? flagWord, path: choice[`${name}Flag`] ?? flagWord }
      : named(reviewSetting[name]) ? { value: reviewSetting[name], source: settingPath(name), path: settingPath(name) }
      : { value: base[name] ?? null, source: base[name] == null ? null : "inherit-build", path: settingPath(name) };
    const model = part("model", "--model");
    const effort = part("effort", "--thinking");
    phases[CODE_REVIEW_PHASE] = compatible({ model: model.value, modelSource: model.source, effort: effort.value, effortSource: effort.source }, model.path, effort.path);
  }
  const legacyRoles = runtime === "claude" ? agents : {};
  const roleModels = { ...(legacyRoles.models ?? {}), ...(scoped.models ?? {}) };
  const roleEffort = { ...(legacyRoles.effort ?? {}), ...(scoped.effort ?? {}) };
  const roleKeys = [...new Set([...(roles ?? []), ...Object.keys(roleModels), ...Object.keys(roleEffort)])];
  const resolvedRoles = Object.fromEntries(roleKeys.map(role => {
    const modelPath = own(scoped.models, role) ? `work.agents.runtimes.${runtime}.models.${role}` : `work.agents.models.${role}`;
    const effortPath = own(scoped.effort, role) ? `work.agents.runtimes.${runtime}.effort.${role}` : `work.agents.effort.${role}`;
    const model = runtime === "codex" && incompatibleCodexHelperModel(config, role, roleModels[role]) ? null : roleModels[role] ?? null;
    const entry = { model, modelSource: model ? modelPath : "inherit-session", effort: roleEffort[role] ?? null, effortSource: roleEffort[role] ? effortPath : "inherit-session" };
    // Check inheritance against every resolved phase rather than guessing one phase.
    if (entry.model !== null || entry.effort !== null) {
      for (const phase of Object.values(phases)) {
        const checked = compatible({ ...entry, model: entry.model ?? phase.model, effort: entry.effort ?? phase.effort }, modelPath, effortPath);
        if (entry.model !== null) entry.model = checked.model;
      }
      if (entry.effort !== null) entry.effort = normalizeEffort(entry.effort, { levels });
    }
    return [role, entry];
  }));
  return { version: 1, runtime, runtimeSource, ...EXECUTION_PROFILES[runtime], phases, roles: resolvedRoles,
    ...(diagnostics.length ? { unproven: true, diagnostics } : {}) };
}

function nativeChoices(runtime, runtimeSource, capabilities, allowUnproven, efforts) {
  const catalog = capabilities[runtime]?.models;
  if (catalog !== undefined && (!Array.isArray(catalog) || catalog.some(model => !object(model) || !named(model.id) || !named(model.model) || !Array.isArray(model.supportedReasoningEfforts) || model.supportedReasoningEfforts.some(value => !named(typeof value === "string" ? value : value?.reasoningEffort))))) {
    fail("invalid-runtime-capabilities", `execution.${runtime}.models`, "native", "malformed native model catalog");
  }
  const proven = Array.isArray(catalog) && catalog.length > 0;
  const unprovenEfforts = runtime === "codex" && !proven && allowUnproven
    ? efforts.filter(named) : [];
  const levels = [...new Set([...EFFORT_LEVELS, ...unprovenEfforts, ...(catalog ?? []).flatMap(model => model.supportedReasoningEfforts?.map(value => typeof value === "string" ? value : value.reasoningEffort) ?? [])])];
  const diagnostics = [];
  if (runtime === "codex" && !proven) {
    if (!allowUnproven) fail("runtime-capabilities-unavailable", "execution.codex.models", runtimeSource, "native model capabilities are required before launch");
    diagnostics.push({ code: "runtime-capabilities-unavailable", path: "execution.codex.models", source: runtimeSource, message: "Native model capabilities are unproven; no launch compatibility is claimed." });
  }
  function compatible(entry, modelPath, effortPath) {
    const rawEffort = entry.effort;
    if (rawEffort !== null) {
      const canonical = normalizeEffort(rawEffort, { levels });
      if (canonical === null) fail("unsupported-effort", effortPath, entry.effortSource, `unsupported effort ${rawEffort}`);
      entry.effort = canonical;
    }
    if (!proven) return entry;
    const defaults = catalog.filter(value => value.isDefault === true);
    if (entry.model === null && defaults.length > 1) fail("invalid-runtime-capabilities", modelPath, "native", "native default model is ambiguous");
    const model = entry.model === null ? defaults[0] : catalog.find(value => value.id === entry.model || value.model === entry.model);
    if (!model) fail("unsupported-model", modelPath, entry.modelSource ?? "runtime-default", "model is not advertised by the selected runtime");
    const supported = model.supportedReasoningEfforts?.map(value => typeof value === "string" ? value : value.reasoningEffort) ?? [];
    if (entry.effort !== null && !supported.includes(entry.effort)) fail("unsupported-effort", effortPath, entry.effortSource, `effort is not advertised for ${model.model}`);
    if (entry.model === null) entry.modelSource = "runtime-default";
    entry.model = model.model;
    return entry;
  }
  return { compatible, levels, diagnostics };
}

// Decision review has its own declaration. It never lends a choice to the build or code reviewer.
export function resolveDecisionReview(config, {
  choice = {}, runtime, suppress = false, recorded, step, refine = {}, subject,
  attempts, capabilities = {}, allowUnproven = false,
} = {}) {
  const key = "decision-review";
  const flagRuntime = parseRuntimeChoices(runtime)[key];
  const flagged = choice.model != null || choice.effort != null || flagRuntime != null;
  if (recorded !== undefined) {
    const change = (suppress && !recorded?.suppressed) || (flagged && !recorded)
      || (choice.model != null && choice.model !== recorded?.model)
      || (choice.effort != null && choice.effort !== recorded?.effort)
      || (flagRuntime != null && flagRuntime !== recorded?.runtime);
    if (change) fail("execution-resume-conflict", key, "flag", "resume keeps the recorded reviewer and suppression. Start a new run to change them.");
    if (!recorded || !subject || recorded.owner !== subject.owner) return recorded;
    const used = Math.max(subject.used ?? 0, recorded.revision === subject.revision ? recorded.used ?? 0 : 0);
    return { ...recorded, revision: subject.revision, members: subject.members, state: subject.state,
      owed: subject.owed === true, used, remaining: Math.max(0, recorded.attempts - used) };
  }
  if (suppress && flagged) fail("decision-review-conflict", "--no-decision-review", "flag", "remove suppression or the decision-review model, effort or runtime flag");
  const setting = decisionReviewSetting(config);
  const required = step?.required === true;
  const source = required ? "plan" : choice.model != null ? "flag" : setting ? "settings" : subject?.obligation ? "prior" : null;
  if (!source) {
    if (flagged) fail("decision-review-off", choice.effortFlag ?? "--runtime", "flag", "enable review with --model decision-review=<model> or work.agents.decisionReview");
    return null;
  }
  if (subject === null) return null;
  const layers = [required ? step : {}, { ...choice, runtime: flagRuntime }, setting ?? {}];
  const part = name => layers.find(layer => layer[name] !== undefined)?.[name];
  const selected = part("model");
  const base = refine.runtime ?? "claude";
  const route = layers.find(layer => layer.runtime != null || layer.model != null);
  const target = route?.runtime ?? (selected == null ? base : runtimeForModel(selected, capabilities, { allowUnproven, path: key }));
  const model = selected ?? (target === base ? refine.model : null) ?? null;
  const effort = part("effort") ?? refine.effort ?? DEFAULT_EFFORT;
  if (!EXECUTION_RUNTIMES.includes(target) || (model != null && (target === "claude") !== claudeModelFamily(model))) {
    fail("plan-step-runtime-mismatch", key, source, `model ${model} cannot run on ${target}`);
  }
  const { compatible, diagnostics } = nativeChoices(target, source, capabilities, allowUnproven, [effort]);
  const checked = compatible({ model, effort, modelSource: source, effortSource: source }, key + ".model", key + ".effort");
  const reason = required ? step.reason ?? "required plan step" : source === "flag" ? "--model decision-review"
    : source === "settings" ? "work.agents.decisionReview" : "outstanding review from an earlier run";
  const budget = step?.budget?.attempts ?? attempts;
  const used = subject?.used ?? 0;
  return { owner: subject?.owner, revision: subject?.revision, members: subject?.members, source, reason,
    runtime: target, model: checked.model, effort: checked.effort, ...(diagnostics.length ? { unproven: true } : {}),
    ...(required && choice.model != null ? { requestedForRun: true } : {}),
    suppressed: suppress, state: subject?.state ?? "deferred", owed: subject?.owed === true,
    attempts: budget, used, remaining: Math.max(0, budget - used) };
}

// 222/00 — an inspection shows the code-review phase whenever settings turn it on.
export function inspectExecution(config, options = {}) {
  try { return { execution: resolveExecution(config, { review: own(config?.work?.agents, "codeReview"), ...options, allowUnproven: true }), diagnostics: [] }; }
  catch (error) { return { execution: null, diagnostics: [{ code: error.code, path: error.path, source: error.source, message: error.message }] }; }
}

const plannedPhases = phases => (object(phases) && own(phases, CODE_REVIEW_PHASE) ? PLAN_PHASES : SESSION_PHASES);

export function validateExecutionEnvelope(recorded) {
  // 229/06 — a recorded envelope is read through the translation table: an envelope written before
  // the rename keys its build phase `continue`, and is read as `build` (ADR-007 §3).
  const value = currentExecution(recorded);
  const invalid = (path, message) => fail("invalid-record", `execution.${path}`, "recorded", message);
  if (!object(value)) invalid("", "must be a versioned execution envelope");
  if (value.version === 2) {
    const keys = ["version", "runtime", "runtimeSource", "phases", "phaseExecutions"];
    if (Object.keys(value).length !== keys.length || keys.some(key => !own(value, key)) || value.runtime !== "mixed" || value.runtimeSource !== "phase-map") invalid("", "invalid phase execution plan");
    // 222/00 — a plan with code review on carries `review` in both maps; a three-phase plan stays valid.
    const planned = plannedPhases(value.phases);
    for (const field of ["phases", "phaseExecutions"]) if (!object(value[field]) || Object.keys(value[field]).length !== planned.length || planned.some(phase => !own(value[field], phase))) invalid(field, planned === PLAN_PHASES ? "all three phases and the code-review phase are required" : "all three phases are required");
    for (const phase of planned) {
      if (value.phaseExecutions[phase]?.version !== 1) invalid(`phaseExecutions.${phase}`, "a phase requires a native v1 envelope");
      const native = validateExecutionEnvelope(value.phaseExecutions[phase]);
      if (!object(native.phases[phase])) invalid(`phaseExecutions.${phase}`, "the native envelope carries no entry for its phase");
      const expected = { ...native.phases[phase], runtime: native.runtime };
      const entry = value.phases[phase];
      if (!object(entry) || Object.keys(entry).length !== Object.keys(expected).length || Object.entries(expected).some(([key, item]) => entry[key] !== item)) invalid(`phases.${phase}`, "phase settings differ from their native envelope");
    }
    return structuredClone(value);
  }
  const keys = ["version", "runtime", "runtimeSource", "transport", "profile", "profileVersion", "phases", "roles"];
  if (Object.keys(value).some(key => !keys.includes(key)) || keys.some(key => !own(value, key))) invalid("", "missing or unknown envelope field");
  if (value.version !== 1 || !EXECUTION_RUNTIMES.includes(value.runtime)) invalid("version", "unknown execution version or runtime");
  const expected = EXECUTION_PROFILES[value.runtime];
  if (value.profile !== expected.profile || value.profileVersion !== expected.profileVersion || value.transport !== expected.transport) {
    fail("unsupported-profile", "execution.profile", "recorded", "unsupported runtime transport/profile");
  }
  if (!["flag", "project", "default", "model"].includes(value.runtimeSource)) invalid("runtimeSource", "unknown provenance");
  const planned = plannedPhases(value.phases);
  if (!object(value.phases) || Object.keys(value.phases).length !== planned.length || planned.some(phase => !own(value.phases, phase))) invalid("phases", "all three phases are required");
  if (!object(value.roles)) invalid("roles", "must be a role map");
  for (const [path, entry] of [...Object.entries(value.phases).map(([key, entry]) => [`phases.${key}`, entry]), ...Object.entries(value.roles).map(([key, entry]) => [`roles.${key}`, entry])]) {
    const role = path.startsWith("roles.");
    if (!object(entry) || Object.keys(entry).length !== 4 || !["model", "modelSource", "effort", "effortSource"].every(key => own(entry, key))) invalid(path, "invalid resolved entry");
    if (entry.model !== null && !named(entry.model)) invalid(`${path}.model`, "invalid model");
    if (!role && value.runtime === "codex" && entry.model === null) invalid(`${path}.model`, "Codex requires a resolved native model");
    if (entry.modelSource !== null && !named(entry.modelSource)) invalid(`${path}.modelSource`, "invalid provenance");
    if (entry.model !== null && entry.modelSource === null) invalid(`${path}.modelSource`, "a chosen model requires provenance");
    if (!(role && entry.effort === null) && !named(entry.effort)) invalid(`${path}.effort`, "invalid effort");
    if (!named(entry.effortSource)) invalid(`${path}.effortSource`, "invalid provenance");
  }
  return structuredClone(value);
}

export function resolveExecutionResume(record, { runtime, choices = {}, execution } = {}) {
  if (!own(record, "execution")) {
    if (Object.values(parseRuntimeChoices(runtime)).some(value => value !== "claude")) fail("execution-resume-conflict", "--runtime", "flag", "legacy records resume on Claude; start a fresh run to change runtime");
    for (const choice of Object.values(choices)) {
      if (named(choice.model) && runtimeForModel(choice.model, {}, { allowUnproven: true }) !== "claude") fail("execution-resume-conflict", choice.modelFlag ?? "--model", "flag", "legacy records resume on Claude; start a fresh run to change assistant");
    }
    if (execution !== undefined) fail("execution-resume-conflict", "execution", "flag", "legacy record has no execution envelope to replace");
    return null;
  }
  const pinned = validateExecutionEnvelope(record.execution);
  const runtimeFlags = parseRuntimeChoices(runtime);
  for (const phase of SESSION_PHASES) {
    const requested = runtimeFlags[phase] ?? runtimeFlags.default;
    if (requested !== undefined && requested !== executionForPhase(pinned, phase).runtime) fail("execution-resume-conflict", "--runtime", "flag", `${phase} runtime differs from the recorded choice`);
  }
  // 222/00 (ADR-001) — the recorded review choice, which a three-phase record answers with its
  // recorded build choice, runtime included. Current settings never replace it.
  const reviewed = phaseChoiceOf(pinned, CODE_REVIEW_PHASE);
  if (runtimeFlags[CODE_REVIEW_PHASE] !== undefined && runtimeFlags[CODE_REVIEW_PHASE] !== reviewed.runtime) fail("execution-resume-conflict", "--runtime", "flag", `${CODE_REVIEW_FLAG_PHASE} runtime differs from the recorded choice`);
  for (const [phase, choice] of Object.entries(choices)) {
    if (!PLAN_PHASES.includes(phase)) fail("execution-resume-conflict", `choices.${phase}`, "flag", "unknown phase");
    const recorded = phase === CODE_REVIEW_PHASE ? reviewed : pinned.phases[phase];
    for (const part of ["model", "effort"]) {
      if (choice[part] !== undefined && choice[part] !== recorded[part]) fail("execution-resume-conflict", choice[`${part}Flag`] ?? `choices.${phase}.${part}`, "flag", phase === CODE_REVIEW_PHASE ? `${CODE_REVIEW_FLAG_PHASE} ${part} differs from the recorded choice` : "choice differs from the recorded value");
    }
  }
  if (execution !== undefined && JSON.stringify(validateExecutionEnvelope(execution)) !== JSON.stringify(pinned)) fail("execution-resume-conflict", "execution", "flag", "recorded envelope cannot be replaced on resume");
  return pinned;
}

// Recheck the recorded choices on the receiving machine; preserve their original provenance.
export function validateExecutionCapabilities(value, capabilities) {
  const pinned = validateExecutionEnvelope(value);
  if (pinned.version === 2) {
    for (const phase of plannedPhases(pinned.phases)) {
      const native = executionForPhase(pinned, phase);
      validateExecutionCapabilities(native, capabilities?.[native.runtime]);
    }
    return pinned;
  }
  if (pinned.runtime === "codex" && (capabilities?.profile !== pinned.profile || capabilities?.profileVersion !== pinned.profileVersion)) fail("unsupported-profile", "execution.profile", "native", "worker does not support the recorded native profile");
  const choices = Object.fromEntries(Object.entries(pinned.phases).map(([phase, choice]) => [phase, { ...(choice.model == null ? {} : { model: choice.model }), effort: choice.effort }]));
  const config = { work: { agents: { runtimes: { [pinned.runtime]: {
    models: Object.fromEntries(Object.entries(pinned.roles).filter(([, choice]) => choice.model != null).map(([role, choice]) => [role, choice.model])),
    effort: Object.fromEntries(Object.entries(pinned.roles).filter(([, choice]) => choice.effort != null).map(([role, choice]) => [role, choice.effort])),
  } } } } };
  const review = own(pinned.phases, CODE_REVIEW_PHASE);
  resolveExecution(config, { runtime: review ? [pinned.runtime, `${CODE_REVIEW_FLAG_PHASE}=${pinned.runtime}`] : pinned.runtime, choices, capabilities: { [pinned.runtime]: capabilities }, review });
  return pinned;
}
