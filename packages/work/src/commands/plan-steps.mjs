// `aof work approve` and `aof work benchmark` — two plan steps as verbs an operator runs by hand
// (2026-12-21, software-factory 02 F-3).
//
// THE LOOP SEQUENCES VERBS; IT OWNS NO STEP. Before these, an approval and a benchmark had one producer,
// the loop, so a milestone built story by story could not satisfy a plan that asked for either, and the
// accept gate's only remedies were "start a loop" or a `--skip-step` waiver. Each verb writes exactly the
// run the gate reads (`plan-gate.mjs`'s evidence table) and the loop reads back: a step run whose brief
// names the phase, with the step's record beside it. The loop calls `work:benchmark` itself, lending its
// run identity (`ctx.loopStep`) the way it lends a drive its run; its approval waits on a question that
// `aof work approve` answers, and an approval recorded before the loop asks settles the step outright.
import { commandError } from "@aof/contracts/error";
import { benchmarkFromConfig, heartbeatFromConfig } from "@aof/contracts/loop-bounds";
import { STEP } from "@aof/contracts/work-plan";
import { readItemPlan } from "../plan-gate.mjs";

const APPROVE = STEP.approve;
const BENCHMARK = STEP.benchmark;
const ANSWERS = Object.freeze({ approve: "Approve", reject: "Reject" });
const CAPTURE_BYTES = 16 * 1024 * 1024;
const seconds = (ms) => `${Math.round(ms / 1000)} s`;
const phaseOf = (run) => run?.brief?.loop?.phase ?? run?.brief?.phase ?? null;

// The step a run's approval stands before, or null for a run that is not an approval still running.
export const approvalBefore = (run) => (run?.state === "running" && phaseOf(run) === APPROVE ? run.brief?.approve?.before ?? "verify" : null);

// Whether a loop can still hear the answer to this run's question. A question that was parked, or whose run
// has gone silent, was given up (`liveOwnerHolds`). So was one this node asked with no ask file left here:
// the file is the only thing its loop listens to. A run record is committed, so it can reach a checkout
// where nothing listens at all.
export function questionIsHeard(run, { file, node, stalenessMs, nowMs, liveOwnerHolds }) {
  return liveOwnerHolds(run, { stalenessMs, nowMs }) && (file != null || (run.node ?? null) !== node);
}

// Core supplies resolution, the run store's transitions and asks, the loop's ask files and liveness rule,
// the worker overlay, and the bounded child-process runner.
export function createPlanStepCommands({ resolveItemExact, requireLocalCheckout, readRuns, transitionRunStart, transitionRunComplete, openRunAsk, answerRunAsk, standingAsk, liveOwnerHolds, loopAsksDir, askEnvFor, readAsk, clearAsk, readExecutionOverlay, resolveScopedExecution, awaitsAnswer, meshNodeIdOf, spawnBenchmark, loadCommandCore }) {
  async function invokeRegistered(id, input, ctx) {
    if (typeof ctx?.invokeRegistered === "function") return await ctx.invokeRegistered(id, input, ctx);
    const { invoke } = await loadCommandCore();
    return await invoke(id, input, ctx);
  }

  async function itemOf(input, ctx) {
    const ref = typeof input.ref === "string" ? input.ref.trim() : "";
    if (ref === "") throw commandError("A work ref is required.", "missing-ref", 400);
    const item = await resolveItemExact(ctx, ref);
    if (!item) throw commandError(`No item resolves to ref "${ref}".`, "ref-not-found", 404);
    requireLocalCheckout(item, ref);
    return item;
  }

  // A step run of an operator verb: its own brief names the phase (no loop declaration), as a direct drive's does.
  async function recordStep(item, brief, ctx, now, settle = async () => {}) {
    const lent = ctx.loopStep;
    const options = lent?.transitionOptions ?? { trackingWorkspace: ctx.workspace };
    const { record } = await transitionRunStart(item, {
      brief: lent?.brief == null ? { phase: brief.phase, ...brief.record } : { ...lent.brief, ...brief.record },
      node: meshNodeIdOf(ctx.workspace.config) ?? null,
      now,
    }, options);
    await settle(record);
    await transitionRunComplete(item, { runId: record.runId, outcome: "done", now: new Date().toISOString() }, options);
    return record;
  }

  // ── aof work approve ──────────────────────────────────────────────────────────────────────

  const approveCommand = {
    id: "work:approve",
    input: {
      type: "object",
      properties: {
        ref: { type: "string" },
        before: { type: "string" },
        reject: { type: "boolean" },
        as: { type: "string" },
        // An INJECTED clock (ISO-8601 UTC-Z), a test input, never a CLI flag.
        now: { type: "string" },
      },
      required: ["ref"],
      additionalProperties: false,
    },

    async run(input, ctx) {
      // An approval is a person's. A session may record one it was given, so a driven session, which no
      // person is talking to, is refused here and not only told so in its prompt.
      const env = askEnvFor(ctx);
      if (ctx.loopDrive || env.AOF_RUN_ID || env.AOF_LOOP_RUN_ID || env.AOF_LOOP_RESULT_FILE) {
        throw commandError("Only the operator can approve a step. This session was started by a loop: leave the approval open and report it.", "approve-operator", 409);
      }
      const item = await itemOf(input, ctx);
      const before = typeof input.before === "string" && input.before.trim() !== "" ? input.before.trim() : "verify";
      const plan = await readItemPlan(item);
      const step = (plan?.plan?.steps ?? []).find((entry) => entry.step === APPROVE && entry.required === true && (entry.before ?? "verify") === before);
      if (step == null) {
        throw commandError(`${item.ref}'s plan requires no approval before ${before}, so there is nothing to approve. \`aof work assess ${item.ref}\` writes the plan.`, "approve-not-required", 409);
      }
      const answer = input.reject === true ? ANSWERS.reject : ANSWERS.approve;
      const now = typeof input.now === "string" ? input.now : new Date().toISOString();

      const by = typeof input.as === "string" && input.as.trim() !== "" ? input.as.trim() : "you";
      const waiting = (await readRuns(item)).filter((run) => approvalBefore(run) === before && standingAsk(run) != null);
      const asksDir = loopAsksDir(askEnvFor(ctx));
      if (waiting.length > 0) {
        const newest = waiting.at(-1);
        const node = meshNodeIdOf(ctx.workspace.config) ?? null;
        const file = await readAsk(asksDir, newest.runId);
        const stalenessMs = heartbeatFromConfig(ctx.workspace);
        const heard = questionIsHeard(newest, { file, node, stalenessMs, nowMs: Date.parse(now), liveOwnerHolds });
        const worker = resolveScopedExecution(await readExecutionOverlay(ctx.workspace, { globalWorkStoreOptions: ctx.globalWorkStoreOptions ?? {} }), item.ref)?.execution ?? null;
        // A loop still waiting on this approval hears it the way it hears any answer: through its own question.
        if (awaitsAnswer(worker) || (heard && file != null)) {
          await invokeRegistered("work:answer", { ref: item.ref, text: answer, ...(input.as ? { as: input.as } : {}) }, ctx);
          return Object.freeze({ ref: item.ref, before, answer, runId: newest.runId, recorded: "answered the loop's question" });
        }
        if (heard) {
          throw commandError(`A loop on node ${newest.node ?? "unknown"} is asking for this approval, last seen ${newest.heartbeatAt ?? newest.updatedAt}. Approve ${item.ref} there, or run this again once that loop has been silent for ${seconds(stalenessMs)}.`, "approve-asked-elsewhere", 409);
        }
      }

      // A direct (spec) milestone's approval is of the evidence the verify read: the loop matches it by this.
      const evidence = plan.plan.assessed?.delivery === "spec" && before === "verify"
        ? (await invokeRegistered("work:status", { ref: item.ref, evidence: true }, ctx)).specEvidence
        : null;
      const spec = evidence?.approval ?? null;
      // The question names each human result it approves, as the loop's does: an answer counts for no other.
      const reason = (spec ? [step.reason, ...evidence.questions].filter(Boolean).join("\n") : step.reason) ?? null;

      // A question its loop left behind is settled here, on the loop's own run, so a resume reads the same
      // answer. One asked about other evidence approves nothing now: it is closed, and the approval is new.
      const options = { trackingWorkspace: ctx.workspace };
      const sameEvidence = (run) => spec == null || ["owner", "revision", "content"].every((key) => run.brief?.approve?.spec?.[key] === spec[key]);
      const left = waiting.filter(sameEvidence).at(-1) ?? null;
      for (const run of waiting) {
        if (run === left) await answerRunAsk(item, run.runId, { answer, by, now });
        await transitionRunComplete(item, { runId: run.runId, outcome: run === left ? "done" : "cancelled", now }, options);
        await clearAsk(asksDir, run.runId);
      }
      if (left != null) return Object.freeze({ ref: item.ref, before, answer, runId: left.runId, recorded: "answered the question a stopped loop left" });

      const record = await recordStep(item, { phase: APPROVE, record: { approve: { before, reason, ...(spec ? { spec } : {}) } } }, ctx, now, async (run) => {
        await openRunAsk(item, run.runId, { question: `Approve ${before} for ${item.ref}?${reason == null ? "" : ` (${reason})`}`, phase: APPROVE, now });
        await answerRunAsk(item, run.runId, { answer, by, now });
      });
      return Object.freeze({ ref: item.ref, before, answer, runId: record.runId, recorded: "a new approval" });
    },

    cli: {
      route: ["work", APPROVE],
      spec: {
        usage: "aof work approve <ref> [--before <step>] [--reject] [--as <actor>] [--json]",
        flags: {
          before: { type: "string", description: "the step the approval stands before (default verify)" },
          reject: { type: "boolean", description: "record a Reject instead of an Approve" },
          as: { type: "string", description: "who is approving (defaults to \"you\")" },
        },
      },
      argv: (positionals, options = {}) => ({
        ...(positionals[0] ? { ref: positionals[0] } : {}),
        ...(typeof options.before === "string" ? { before: options.before } : {}),
        ...(options.reject === true ? { reject: true } : {}),
        ...(typeof options.as === "string" ? { as: options.as } : {}),
      }),
      render: (result) => `${result.answer === ANSWERS.approve ? "Approved" : "Rejected"} ${result.before} for ${result.ref} — ${result.recorded}, run ${result.runId}.`,
    },
  };

  // ── aof work benchmark ────────────────────────────────────────────────────────────────────

  const benchmarkCommand = {
    id: "work:benchmark",
    input: {
      type: "object",
      properties: {
        ref: { type: "string" },
        now: { type: "string" },
      },
      required: ["ref"],
      additionalProperties: false,
    },

    // Runs `work.benchmark` once in the project root (a lent loop step names its lane's tree) within its
    // time limit, and records `pass` or `fail` with its exit code on a benchmark run.
    async run(input, ctx) {
      const item = await itemOf(input, ctx);
      const benchmark = benchmarkFromConfig(ctx.workspace);
      if (benchmark.configured !== true || benchmark.invalid != null) {
        throw commandError(`No benchmark to run for ${item.ref}: ${benchmark.invalid ?? "work.benchmark is not set"}.`, benchmark.invalid != null ? "benchmark-invalid" : "benchmark-unconfigured", 409);
      }
      const startedAt = typeof input.now === "string" ? input.now : new Date().toISOString();
      const ran = await (ctx.loopStep?.spawn ?? spawnBenchmark)(benchmark.command, benchmark.args, {
        cwd: ctx.loopStep?.cwd ?? ctx.workspace.projectRoot, env: process.env, stdio: ["ignore", "pipe", "pipe"], timeout: benchmark.timeLimitMs, maxBuffer: CAPTURE_BYTES,
      });
      const timedOut = ran?.error?.code === "ETIMEDOUT";
      const exitCode = Number.isSafeInteger(ran?.status) ? ran.status : null;
      const result = !timedOut && exitCode === 0 ? "pass" : "fail";
      const record = await recordStep(item, { phase: BENCHMARK, record: { benchmark: {
        command: benchmark.line, result, exitCode, timeLimitMs: benchmark.timeLimitMs, timedOut, startedAt, finishedAt: new Date().toISOString(),
        ...(ran?.signal != null && !timedOut ? { signal: ran.signal } : {}),
        ...(ran?.error != null && !timedOut ? { error: String(ran.error.message ?? ran.error) } : {}),
      } } }, ctx, startedAt);
      const why = timedOut ? `still running at its time limit of ${seconds(benchmark.timeLimitMs)}, stopped`
        : exitCode == null ? `ended without an exit code${ran?.signal != null ? ` (${ran.signal})` : ""}` : `exit code ${exitCode}`;
      return Object.freeze({ ref: item.ref, command: benchmark.line, result, exitCode, timedOut, timeLimitMs: benchmark.timeLimitMs, why, runId: record.runId });
    },

    cli: {
      route: ["work", BENCHMARK],
      spec: { usage: "aof work benchmark <ref> [--json]", flags: {} },
      argv: (positionals) => (positionals[0] ? { ref: positionals[0] } : {}),
      render: (result) => `Benchmark ${result.ref} — ${result.result}: ${result.command}, ${result.why}, on run ${result.runId}.`,
      exit: (result) => (result.result === "pass" ? 0 : 1),
    },
  };

  return { approveCommand, benchmarkCommand };
}
