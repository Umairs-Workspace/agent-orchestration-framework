// work:stop and work:resume — WORK HAS ONE LIFECYCLE FAMILY (229/ADR-006). `aof work start` begins work, `aof work
// stop` stops it and `aof work resume` picks it back up, an item or a range alike; `aof work loop` keeps only what
// runs one item, and its five lifecycle switches are gone with no alias (FF-22905).
//
// THE CODE MOVES; THE LOGIC DOES NOT (§5). A stop is `stopLoop`: the first request drains, a second cancels the
// session in flight. A resume is the loop's `--resume` body: it clears the stop request, settles stranded runs
// (`--reclaim` at once) and resumes the last declaration. `--hand-off` is `handOffLoop`. A range is stopped by
// stopping every member loop running in it and marking the range's record, so its runner starts no further member;
// it is resumed by running its start again, which carries on from the record.
import { commandError } from "@aof/contracts/error";

const RANGE = /^\d+-\d+$/u;
const numbered = (ref) => Number.parseInt(String(ref), 10);
const inRange = (range, ref) => {
  const [first, last] = range.split("-").map(numbered);
  const at = numbered(ref);
  return !String(ref).includes("/") && at >= first && at <= last;
};
const named = (scopes) => scopes.map((start) => start.scope).join(" and ");

// Application services are supplied once; construction performs no I/O. `launch` is core's foreground composition:
// `launch(kind, input, faceCtx)` runs the resumed loop or start with every session a child process.
export function createLifecycleCommands({ guidance, checkChallenges, resumeDecision, stops, runLoopBody, rangeRunner, invoke, launch = null }) {
  const { startsOnNode, stopLoop, handOffLoop, hasLoopOn } = stops;

  async function invokeRegistered(id, input, ctx) {
    if (typeof ctx?.invokeRegistered === "function") return await ctx.invokeRegistered(id, input, ctx);
    return await invoke(id, input, ctx);
  }

  const refused = (answer, notFound) => {
    throw commandError(answer.message, answer.code, answer.code === notFound ? 404 : 409);
  };

  // ---- work:stop ----------------------------------------------------------------------------------------------
  async function stop(input, ctx) {
    const ref = typeof input.ref === "string" ? input.ref.trim() : "";
    // The node is read only when the ref does not name one start: no ref, or a range.
    const live = ref === "" || RANGE.test(ref) ? (await startsOnNode(ctx.workspace, { now: input.now })).filter((start) => start.live) : [];
    if (ref === "") {
      if (live.length === 0) return { ok: true, stopped: [], nothing: true };
      if (live.length > 1) throw commandError(`More than one start is running on this node — ${named(live)}. Name the one to stop: \`aof work stop <ref>\`.`, "stop-ambiguous", 409);
      return await stop({ ...input, ref: live[0].scope }, ctx);
    }
    if (RANGE.test(ref)) {
      const stopped = [];
      for (const member of live.filter((start) => inRange(ref, start.scope))) {
        const answer = await stopLoop(ctx.workspace, { scope: member.scope, now: input.now });
        if (answer.ok === false) refused(answer, "loop-stop-no-declaration");
        stopped.push(answer);
      }
      // A range that never started has no runner to drain: nothing is marked, so no later start is stopped by it.
      if (await rangeRunner.readRecord(ctx.workspace, ref) == null && stopped.length === 0) return { ok: true, stopped: [], nothing: true, scope: ref };
      await rangeRunner.requestStop(ctx.workspace, ref);
      return { ok: true, scope: ref, range: true, stopped };
    }
    const answer = await stopLoop(ctx.workspace, { scope: ref, now: input.now });
    if (answer.ok === false) refused(answer, "loop-stop-no-declaration");
    return answer;
  }

  // ---- work:resume --------------------------------------------------------------------------------------------
  // What a resume of `ref` would do, or the refusal it meets; read before anything runs.
  async function resumeTarget(input, ctx) {
    const ref = typeof input.ref === "string" ? input.ref.trim() : "";
    if (input.cap !== undefined && !(Number.isSafeInteger(input.cap) && input.cap > 0)) {
      throw commandError(`--cap must be a whole number of attempts, and ${JSON.stringify(input.cap)} is not one.`, "loop-bound-unresolved", 400);
    }
    if (ref === "") {
      const starts = await startsOnNode(ctx.workspace, { now: input.now });
      const resumable = starts.filter((start) => !start.live && start.status !== "done");
      if (resumable.length === 0) return { nothing: true };
      if (resumable.length > 1) throw commandError(`More than one start on this node can be resumed — ${named(resumable)}. Name the one to resume: \`aof work resume <ref>\`.`, "resume-ambiguous", 409);
      return { scope: resumable[0].scope, range: false };
    }
    if (RANGE.test(ref)) {
      if (await rangeRunner.readRecord(ctx.workspace, ref) == null) {
        throw commandError(`${ref} was never started, so there is nothing to resume. Start it with \`aof work start ${ref}\`.`, "resume-not-started", 404);
      }
      return { scope: ref, range: true };
    }
    const starts = await startsOnNode(ctx.workspace, { now: input.now, top: ref.split("/")[0] });
    const start = starts.find((candidate) => candidate.scope === ref) ?? starts.find((candidate) => candidate.top === ref) ?? null;
    if (start == null && !(await hasLoopOn(ctx.workspace, ref))) {
      throw commandError(`${ref} has no start to resume. To re-create a failed run's lineage, run \`aof work run-retry ${ref}\`; to begin the work, \`aof work start ${ref}\`.`, "resume-not-started", 404);
    }
    // `--reclaim` is the operator's word that the start's loop is gone, so a run that still reads as live is settled.
    if (start?.live === true && input.reclaim !== true) throw commandError(`${ref} is still running, so there is nothing to resume. Stop it first with \`aof work stop ${ref}\` — or, if its loop's process is gone, resume it with \`aof work resume ${ref} --reclaim\`.`, "resume-running", 409);
    return { scope: ref, range: false };
  }

  const resumeInput = (input, scope) => ({
    scope,
    resume: true,
    ...(input.reclaim === true ? { reclaim: true } : {}),
    ...(input.holdVerify === true ? { holdVerify: true } : {}),
    ...(Number.isSafeInteger(input.cap) ? { cap: input.cap } : {}),
    ...(input.quiet === true ? { quiet: true } : {}),
  });

  async function refreshDelivery(target, ctx) {
    await checkChallenges?.(ctx, target.scope);
    if (target.range || !/^\d+$/u.test(target.scope)) return;
    const check = await invokeRegistered("work:assess", { ref: target.scope, dryRun: true }, ctx);
    if (check.current === false) await invokeRegistered("work:assess", { ref: target.scope }, ctx);
  }

  async function resume(input, ctx) {
    if (input.dryRun === true) {
      await checkChallenges?.(ctx, input.ref);
      const target = await resumeTarget(input, ctx);
      if (target.nothing) return { ok: true, nothing: true };
      await checkChallenges?.(ctx, target.scope);
      const preview = await invokeRegistered("work:start", { ref: target.scope, dryRun: true }, ctx);
      return { ...preview, ...await guidance?.(ctx.workspace, target.scope) };
    }
    if (input.handOff === true) {
      const ref = typeof input.ref === "string" ? input.ref.trim() : "";
      if (ref === "") throw commandError("--hand-off names the start to hand back: `aof work resume <ref> --hand-off`.", "missing-ref", 400);
      const answer = await handOffLoop(ctx.workspace, { scope: ref, now: input.now, ...(input.reclaim === true ? { reclaim: true } : {}) });
      if (answer.ok === false) refused(answer, "loop-hand-off-no-declaration");
      return { ...answer, handOff: true, ...await guidance?.(ctx.workspace, ref) };
    }
    const review = await resumeDecision?.(input, ctx);
    if (review) return review;
    await checkChallenges?.(ctx, input.ref);
    const target = await resumeTarget(input, ctx);
    if (target.nothing) return { ok: true, nothing: true };
    if (target.range) {
      await rangeRunner.clearStop(ctx.workspace, target.scope);
      // The range's members resume with the same word on their own loops: `--reclaim` and a raised `--cap` ride along.
      const resumed = await invokeRegistered("work:start", { ref: target.scope, resume: true, ...(input.reclaim === true ? { reclaim: true } : {}), ...(Number.isSafeInteger(input.cap) ? { cap: input.cap } : {}), ...(input.quiet === true ? { quiet: true } : {}) }, ctx);
      return { ...resumed, ...await guidance?.(ctx.workspace, target.scope) };
    }
    await refreshDelivery(target, ctx);
    const result = await runLoopBody(resumeInput(input, target.scope), ctx);
    const notice = await guidance?.(ctx.workspace, target.scope);
    return notice?.guidanceEvidence ? { ...result, ...notice } : result;
  }

  const RESUME_FLAGS = Object.freeze({
    dryRun: { type: "boolean", description: "preview the current plan without resuming or writing" },
    reclaim: { type: "boolean", description: "the start's loop is gone: settle every run it left running on this node at once, without waiting out the heartbeat window" },
    handOff: { type: "boolean", description: "hand a halted supervised start back to its supervisor, which resumes it on its next poll; starts nothing here" },
    holdVerify: { type: "boolean", description: "resume a range member held at built-and-reviewed (how aof work start resumes a joint-gated member)" },
    quiet: { type: "boolean", description: "silence the in-flight progress lines" },
  });

  const stopCommand = {
    id: "work:stop",
    input: {
      type: "object",
      properties: { ref: { type: "string" }, now: { type: "string" } },
      additionalProperties: false,
    },
    run: async (input, ctx) => await stop(input, ctx),
    cli: {
      route: ["work", "stop"],
      spec: { usage: "aof work stop [<ref>] [--json]", flags: {} },
      argv: (positionals) => ({ ...(positionals[0] ? { ref: positionals[0] } : {}) }),
      render: (result) => {
        if (result.nothing) return "Nothing to stop — no start is running on this node.";
        if (result.range) return `${result.scope} — stop requested: no further member starts${result.stopped.length ? `, and ${result.stopped.map((answer) => `${answer.scope} (${answer.request})`).join(", ")} ${result.stopped.length === 1 ? "drains" : "drain"}` : ""}.`;
        return `${result.scope} — stop requested (${result.request}) for loop ${result.loopRunId}, ${result.live ? "live" : "not live"}. ${result.path}`;
      },
      json: (result) => result,
    },
  };

  const resumeCommand = {
    id: "work:resume",
    input: {
      type: "object",
      properties: {
        ref: { type: "string" },
        dryRun: { type: "boolean" },
        reclaim: { type: "boolean" },
        handOff: { type: "boolean" },
        holdVerify: { type: "boolean" },
        quiet: { type: "boolean" },
        // A raised attempt ceiling: the only way past a halt that spent every attempt (the halt names it).
        cap: { type: "number" },
        now: { type: "string" },
      },
      additionalProperties: false,
    },
    run: async (input, ctx) => await resume(input, ctx),
    cli: {
      route: ["work", "resume"],
      spec: { usage: "aof work resume [<ref>] [--dry-run] [--reclaim] [--hand-off] [--cap N] [--json]", flags: { ...RESUME_FLAGS, cap: { type: "string", description: "raise the per-(ref, phase) attempt ceiling, past a halt that spent every attempt" } } },
      argv: (positionals, options) => ({
        ...(positionals[0] ? { ref: positionals[0] } : {}),
        ...(options.cap != null ? { cap: Number(options.cap) } : {}),
        ...Object.fromEntries(Object.keys(RESUME_FLAGS).filter((key) => options[key] === true).map((key) => [key, true])),
      }),
      // The foreground resume: the loop (or the range's start) in this terminal, every session a child.
      launch: (options) => (options.dryRun === true || options.handOff === true || typeof launch?.loop !== "function"
        ? null
        : async (input, faceCtx) => {
          const { ctx, report } = await launch.context(faceCtx);
          const review = await resumeDecision?.(input, ctx);
          if (review) { report(review.message); return review; }
          await checkChallenges?.(ctx, input.ref);
          const target = await resumeTarget(input, ctx);
          if (target.nothing) {
            report("Nothing to resume — no stopped start on this node.");
            return { ok: true, nothing: true };
          }
          const notice = await guidance?.(ctx.workspace, target.scope);
          if (notice?.guidanceNotice) report(notice.guidanceNotice.trim());
          await refreshDelivery(target, ctx);
          if (target.range) await rangeRunner.clearStop(ctx.workspace, target.scope);
          return target.range
            ? await launch.start({ ...input, ref: target.scope, resume: true }, faceCtx)
            : await launch.loop(resumeInput(input, target.scope), faceCtx);
        }),
      render: (result) => {
        if (result.dryRun) {
          const rows = result.members ?? [{ ref: result.ref, ...result.plan.assessed, steps: result.plan.steps?.map(step => step.step) }];
          return rows.map(row => [row.ref, row.delivery, row.deliveryReason, row.steps?.join(" → ")].filter(Boolean).join(" · ")).join("\n") + (result.guidanceNotice ?? "");
        }
        if (result.message) return result.message + (result.guidanceNotice ?? "");
        if (result.nothing) return "Nothing to resume — no stopped start on this node.";
        if (result.handOff) return `${result.scope} — handed back to the supervisor, which resumes it on its next poll. ${result.path ?? ""}`.trim() + (result.guidanceNotice ?? "");
        return `${result.scope ?? ""} — ${result.act?.act ?? "resumed"}${result.act?.stop ? ` on ${result.act.stop}` : ""}.` + (result.guidanceNotice ?? "");
      },
      json: (result) => result,
    },
  };

  return Object.freeze({ stopCommand, resumeCommand });
}
