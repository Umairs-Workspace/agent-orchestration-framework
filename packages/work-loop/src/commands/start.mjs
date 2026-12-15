// work:start — THE FRONT DOOR (229/ADR-005 §1, §2). One command begins any work: it assesses the item
// only when it has no plan, drives the judgement session (`/aof:assess`) only when the assessment says one
// is needed, and then runs the plan. A single item runs on `aof work loop <ref>`, which reads its plan
// (229/ADR-003); a range `<first>-<last>` runs its range plan through `range-plan.mjs`.
//
// `--dry-run` runs the mechanical assessment without writing and prints the plan, the run flags it would
// launch with, and a needed judgement as PENDING — so a dry run never calls a model. `--hand-off` writes a
// start request for the supervisor and starts nothing here (it replaces `aof work loop --hand-off-start`).
//
// The run flags are the loop's own (`--level`, `--model`, `--thinking`, `--autonomous`, `--refine`,
// `--no-repair`, `--no-code-review`, `--quiet`, `--supervised`), passed through unchanged: their defaults are
// the loop's, and this verb resolves none of them.
import { cp, mkdir, mkdtemp, rm, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { commandError } from "@aof/contracts/error";
import { assertNoRenamedConfigKeys } from "@aof/contracts/legacy-run-values";
import { benchmarkFromConfig, loopBoundsFromConfig, loopRepairFromConfig } from "@aof/contracts/loop-bounds";
import { PLAN_STEP_PHASES, PLAN_STEP_SCOPES, STEP, validatePlan } from "@aof/contracts/work-plan";
import { decisionReviewLine, planSteps } from "../plan-steps.mjs";
import { MEMBER_RESULT_ENV, readMemberResult } from "../child-drive.mjs";

export const START_USAGE = "aof work start <ref|range> [--dry-run] [--hand-off] [--supervised] [--joint-gate] [--level L1|L2|L3] [--model [PHASE=][MODEL][:EFFORT]]... [--thinking [PHASE=]LEVEL]... [--autonomous] [--refine per-story|whole_item] [--no-repair] [--no-code-review] [--no-decision-review] [--quiet] [--json]";

// The loop's run flags, by input key: the one list this verb passes through.
const RUN_FLAGS = Object.freeze(["level", "model", "thinking", "autonomous", "refine", "noRepair", "noCodeReview", "noDecisionReview", "quiet", "supervised"]);
const runFlagsOf = (input) => Object.fromEntries(RUN_FLAGS.filter((key) => input[key] !== undefined).map((key) => [key, input[key]]));
const exists = (file) => stat(file).then(() => true, () => false);
// A direct owner stays in progress at a joint gate. Only its own held loop can attest to the checkpoint.
const memberAct = (act, ref, holdVerify) => act?.act === "halt" ? { halt: act }
  : holdVerify && act?.act === "done" && act.ref === ref ? { heldAtVerify: true } : {};
const listOf = (value) => (value === undefined ? [] : Array.isArray(value) ? value : [value]);
// The words a resume carries to a member's own loop (229/05).
const resumeWords = (input) => ({ ...(input.reclaim === true ? { reclaim: true } : {}), ...(Number.isSafeInteger(input.cap) ? { cap: input.cap } : {}) });

// The run flags a child loop is launched with, as its argv spells them.
export const loopFlagArgs = (flags) => [
  ...(typeof flags.level === "string" ? ["--level", flags.level] : []),
  ...listOf(flags.model).flatMap((value) => ["--model", value]),
  ...listOf(flags.thinking).flatMap((value) => ["--thinking", value]),
  ...(typeof flags.refine === "string" ? ["--refine", flags.refine] : []),
  ...(flags.autonomous === true ? ["--autonomous"] : []),
  ...(flags.noRepair === true ? ["--no-repair"] : []),
  ...(flags.noDecisionReview === true ? ["--no-decision-review"] : []),
  ...(flags.noCodeReview === true ? ["--no-code-review"] : []),
];

// A MEMBER'S LOOP IS A WHOLE LOOP, NOT ONE DRIVE (229 verify, F-01). Its child is spawned through the family's one
// bounded seam, whose default bound is a minute, so the bound is sized here from the member's own plan. Each drive is
// counted at the drive bound (`startToCloseMs + startupGraceMs`, the bound the wave gives one lane drive), plus an
// ask's wait (`scheduleToCloseMs`) unless decisions are settled from evidence, since any drive may ask; each step's
// attempts, once per story for a story step and for refine (which the loop drives per story), once more for verify's
// item pass; a review step twice, for the fix each round may send back to build; and the whole doubled when a halt
// may be handed to a repair session. An approval adds its ask's wait. Every activity inside the loop keeps its own
// bound, so this is a fuse against a loop that stops making progress, never the pace of one that is working.
// A timer longer than this fires at once, so no fuse is armed past it.
export const MAX_FUSE_MS = 2 ** 31 - 1;
const REVIEW_PHASE = PLAN_STEP_PHASES[STEP.codeReview];
export function memberLoopFuseMs({ steps, caps = {}, cap = 1, stories = 1, bounds, benchmarkMs = 0, repair = true, waitsOnAsks = true }) {
  const drive = bounds.startToCloseMs + bounds.startupGraceMs + (waitsOnAsks ? bounds.scheduleToCloseMs : 0);
  let total = 0;
  for (const step of steps) {
    if (step === STEP.approve) {
      total += bounds.scheduleToCloseMs;
      continue;
    }
    const scope = step === STEP.refine ? "story" : PLAN_STEP_SCOPES[step];
    const passes = scope === "story" ? stories : scope === "story-then-item" ? stories + 1 : 1;
    const phase = step === STEP.securityReview ? REVIEW_PHASE : PLAN_STEP_PHASES[step];
    const each = step === STEP.benchmark ? Math.max(drive, benchmarkMs) : phase === REVIEW_PHASE ? 2 * drive : drive;
    total += Math.max(caps[phase] ?? 0, cap) * passes * each * (repair ? 2 : 1);
  }
  return Math.min(MAX_FUSE_MS, Math.max(drive, total));
}

// A RANGE MEMBER IN ITS OWN LANE (229/ADR-005 §4): `work:dispatch` opens a worktree for it, its loop runs there as
// a child, the lane is committed and merged home through the dispatch verbs, and the lane is cleaned up. The
// member's status is read in the primary once it is home.
//
// A lane is cut from HEAD, and an item's plan and a range's folder are the operator's to commit: so the member's
// `execution/` folder and the range's are CARRIED into the lane for the run — the member's loop then runs its own
// plan, and its accept gate reads the range's approval — and each carried file is put back as the lane held it
// before the lane is committed, so the lane's merge carries none of them home.
export function createLaneItemRunner({ invokeRegistered, spawnLoop, commitLane, mergeHome, resolveItemExact, readPlan = null, ctx, flags = {}, rangeFolder = null }) {
  const root = ctx.workspace.projectRoot;
  // The member's fuse, from the plan it is about to run. Work the fuse cannot size is bounded only by the timer's
  // ceiling: a member with no valid plan (the loop runs its default at a ceiling this runner does not read), and a
  // milestone with no stories yet, whose refine has not drawn them.
  async function fuseFor(item) {
    const workspace = ctx.workspace;
    const read = item?.dir == null || readPlan == null ? null : await readPlan(item.dir);
    const plan = read?.plan != null && validatePlan(read.plan, { path: read.path }).length === 0 ? read.plan : null;
    if (plan == null) return MAX_FUSE_MS;
    const { steps, caps, direct } = planSteps({ type: item?.type, plan, noCodeReview: flags.noCodeReview === true });
    let stories = 1;
    if (item?.type === "milestone" && !direct) {
      const rows = await invokeRegistered("work:list", {}, ctx);
      stories = (Array.isArray(rows) ? rows : []).filter((row) => row.parent === item.ref && row.type === "story").length;
      if (stories === 0) return MAX_FUSE_MS;
    }
    return memberLoopFuseMs({
      steps,
      caps,
      // A step with no phase of its own (a benchmark) counts at the plan's largest budget, or a resume's --cap.
      cap: Math.max(1, ...Object.values(caps), Number.isSafeInteger(flags.cap) ? flags.cap : 0),
      stories,
      bounds: loopBoundsFromConfig(workspace),
      benchmarkMs: benchmarkFromConfig(workspace)?.timeLimitMs ?? 0,
      repair: flags.noRepair !== true && loopRepairFromConfig(workspace) !== false,
      waitsOnAsks: flags.autonomous !== true,
    });
  }
  async function carry(lane, folders) {
    const restore = [];
    for (const folder of folders.filter((entry) => typeof entry === "string")) {
      if (!(await exists(folder))) continue;
      const target = path.join(lane, path.relative(root, folder));
      const held = await exists(target);
      const backup = held ? `${target}.aof-lane-held` : null;
      if (held) await cp(target, backup, { recursive: true });
      await mkdir(path.dirname(target), { recursive: true });
      await cp(folder, target, { recursive: true, force: true });
      restore.push(async () => {
        await rm(target, { recursive: true, force: true });
        if (backup != null) {
          await cp(backup, target, { recursive: true });
          await rm(backup, { recursive: true, force: true });
        }
      });
    }
    return async () => {
      for (const undo of restore.reverse()) await undo();
    };
  }

  // A lane comes home through the primary one at a time (`mergeDispatchLaneHome` merges serially), and a commit or
  // merge that throws is that member's halt, never the range's crash: its lane stays for `aof work dispatch --sweep`.
  let homeward = Promise.resolve();
  const oneAtATime = (work) => {
    const turn = homeward.then(work, work);
    // The member that threw is answered through `turn`, which its caller awaits; the chain only orders the next lane home.
    homeward = turn.then(() => undefined, () => undefined);
    return turn;
  };

  return async (ref, { holdVerify = false, resume = false } = {}) => {
    const opened = await invokeRegistered("work:dispatch", { ref }, ctx).catch((error) => ({ code: error?.code ?? "lane-open-error" }));
    const lane = opened?.worktree;
    if (typeof lane !== "string" || lane.length === 0) return { status: null, halt: { stop: "lane-open-failed", ref, ...(opened?.code ? { code: opened.code } : {}) } };
    const item = await resolveItemExact(ctx, ref);
    const resultDir = await mkdtemp(path.join(os.tmpdir(), "aof-member-"));
    const resultFile = path.join(resultDir, "result.json");
    let child;
    let account = null;
    try {
      const putBack = await carry(lane, [item?.dir == null ? null : path.join(item.dir, "execution"), rangeFolder]);
      try {
        // A member whose loop was declared is resumed in its lane (`aof work resume <ref>`), never started twice.
        const words = resumeWords(flags);
        const args = [...(resume ? [...(words.reclaim ? ["--reclaim"] : []), ...(words.cap ? ["--cap", String(words.cap)] : [])] : loopFlagArgs(flags)), ...(holdVerify ? ["--hold-verify"] : [])];
        child = await spawnLoop({ ref, lane, resume, args, deadlineMs: await fuseFor(item), env: { [MEMBER_RESULT_ENV]: resultFile } });
      } catch (error) {
        child = { outcome: "died", error: error?.code ?? String(error?.message ?? error) };
      } finally {
        await putBack();
      }
      account = child.outcome === "exited" ? await readMemberResult(resultFile) : null;
    } finally {
      await rm(resultDir, { recursive: true, force: true });
    }
    // A loop that did not end on its own, or ended in an error (its fuse expired, it was stopped, it died, it refused or
    // threw), left its lane mid-run: nothing in it comes home, and the lane stays for `aof work resume` or
    // `aof work dispatch --sweep`. The halt carries what the child said, so the cause is never lost.
    if (child.outcome !== "exited" || child.exitCode !== 0) {
      const stop = child.outcome !== "exited" ? `lane-loop-${child.outcome}` : "lane-loop-failed";
      const said = child.error ?? child.stderrTail?.at(-1) ?? null;
      return { status: null, lane, halt: { stop, ref, lane, ...(child.exitCode != null ? { exitCode: child.exitCode } : {}), ...(said ? { remedy: `${said} The lane is kept at ${lane}: resume the range, or clear it with \`aof work dispatch --sweep\`.` } : {}) } };
    }
    let merge;
    try {
      merge = await oneAtATime(async () => {
        await commitLane(lane, ref);
        return await mergeHome(ref, item);
      });
    } catch (error) {
      return { status: null, lane, halt: { stop: "lane-merge-refused", ref, reason: error?.code ?? "merge-home-error" } };
    }
    if (merge?.outcome === "refused" || merge?.outcome === "conflict") return { status: null, lane, halt: { stop: `lane-merge-${merge.outcome === "conflict" ? "conflict" : "refused"}`, ref } };
    await invokeRegistered("work:dispatch", { cleanup: true, ref, remove: true }, ctx).catch(() => null);
    return { status: (await resolveItemExact(ctx, ref))?.status ?? null, lane, ...memberAct(account?.act, ref, holdVerify) };
  };
}

// Application services are supplied once; construction performs no I/O.
// `launch(input, faceCtx)` is core's foreground composition: it answers `{ ctx, runItemLoop, runItem, decide,
// driveAssess, report }`, every session a child process.
export function createStartCommand({ loop, rangePlans, rangeRunner, invoke, launch = null, stops = null }) {
  const { runLoopBody } = loop;
  const hasDeclaredLoop = async (ref, ctx) => (typeof stops?.hasLoopOn === "function" ? await stops.hasLoopOn(ctx.workspace, ref) : false);

  async function invokeRegistered(id, input, ctx) {
    if (typeof ctx?.invokeRegistered === "function") return await ctx.invokeRegistered(id, input, ctx);
    return await invoke(id, input, ctx);
  }

  const assessInput = (input, extra = {}) => ({ ref: input.ref,
    ...(listOf(input.model).some(value => /^decision-review=[^:]/u.test(value)) ? { decisionReviewRequested: true } : {}), ...(input.jointGate === true ? { jointGate: true } : {}), ...(input.now == null ? {} : { now: input.now }), ...extra });

  // The plan the item already holds, judged from the path the assessment names: an item with one is run,
  // never assessed again (E3).
  async function heldPlan(answer, ctx) {
    return typeof answer?.path === "string" && await exists(path.resolve(ctx.workspace.projectRoot ?? process.cwd(), answer.path));
  }

  // What the run flags would launch with, read off the loop's own read-only probe, so this verb resolves none.
  const decisionFlags = input => input.noDecisionReview || [...listOf(input.model), ...listOf(input.thinking)].some(value => value.startsWith("decision-review="));
  async function flagsProbe(scope, input, ctx) {
    const probe = await invokeRegistered("work:loop", { scope, dryRun: true, ...runFlagsOf(input) }, ctx).catch(error => {
      if (decisionFlags(input) || error.path?.includes("decision-review") || error.path?.includes("decisionReview")) throw error;
      return null;
    });
    const models = Object.values(probe?.sessions?.phases ?? probe?.sessions ?? {}).map((phase) => phase?.model ?? null);
    const lines = [`level ${probe?.level ?? input.level ?? "L1"}`];
    if (listOf(input.model).length > 0 && models.length > 0 && models.every((model) => model != null && model === models[0])) lines.push(`every phase on "${models[0]}"`);
    else if (listOf(input.model).length > 0) lines.push(`models: ${listOf(input.model).join(", ")}`);
    if (input.autonomous === true) lines.push("decisions settled from evidence");
    if (input.noCodeReview === true) lines.push("code review off for this run");
    if (listOf(input.thinking).length > 0) lines.push(`thinking ${listOf(input.thinking).join(", ")}`);
    lines.push(decisionReviewLine(probe?.decisionReview));
    return { probe, lines };
  }

  const isDefaultPlan = (plan) => Array.isArray(plan?.steps) && plan.steps.every((step) => step.source === "default");

  async function dryRun(input, ctx) {
    assertNoRenamedConfigKeys(ctx?.workspace?.config);
    const answer = await invokeRegistered("work:assess", assessInput(input, { dryRun: true }), ctx);
    const held = await heldPlan(answer, ctx);
    const { probe, lines } = await flagsProbe(answer.item, input, ctx);
    const pending = (answer.type === "range"
      ? (answer.members ?? []).filter((member) => member.judgement === "needed").map((member) => member.ref)
      : answer.judgement === "needed" ? [answer.item] : []);
    // "The default plan" is a plan the type alone decides; one that still awaits a judgement is the mechanical plan.
    return { ref: answer.item, type: answer.type, dryRun: true, plan: answer.plan, held,
      ...(answer.members?.some(member => member.delivery) ? { members: answer.members } : {}), default: answer.type !== "range" && !held && pending.length === 0 && isDefaultPlan(answer.plan), judgementPending: pending, flags: lines, probe };
  }

  // The judgement session for each item that needs one: `/aof:assess <ref>`, before any refine, build or verify.
  async function judge(refs, input, ctx) {
    for (const ref of refs) {
      const driven = await (typeof ctx.driveAssess === "function"
        ? ctx.driveAssess({ ref, autonomous: input.autonomous === true })
        : invokeRegistered("work:drive-assess", { ref, ...(input.autonomous === true ? { autonomous: true } : {}) }, ctx));
      if (driven?.outcome !== "done") return { ref, outcome: driven?.outcome ?? "failed", failureReason: driven?.failureReason ?? null };
    }
    return null;
  }

  // The start itself, in either face: `runItemLoop(scope, input)` runs one item's loop (in this process for a
  // suite, through the launch for an operator), and `runItem` one range member's in its lane.
  async function start(input, ctx, { runItemLoop, runItem, decide, narrate = async () => {} }) {
    // 229/06 (ADR-007 §1) — refused before the assessment, so no judgement session starts under a key aof no longer reads.
    assertNoRenamedConfigKeys(ctx?.workspace?.config);
    const checked = await invokeRegistered("work:assess", assessInput(input, { dryRun: true }), ctx);
    if (decisionFlags(input) || checked.plan?.steps?.some(step => step.step === STEP.decisionReview)) await flagsProbe(checked.item, input, ctx);
    // `--joint-gate` on a range that already holds a plan re-assesses it, so the gate is in the plan the run and the
    // accept gate read (a re-assessment keeps what the plan holds and only adds).
    const changed = checked.current === false || checked.members?.some(member => member.current === false);
    const held = !changed && (await heldPlan(checked, ctx)) && !(input.jointGate === true && checked.type === "range");
    let assessed = checked;
    if (!held) assessed = await invokeRegistered("work:assess", assessInput(input), ctx);
    // A held plan still waiting on its judgement (a failed or never-run /aof:assess) is judged too: the assessment
    // answers `needed` for it, as for a plan it has just written.
    const needing = assessed.type === "range"
      ? (assessed.members ?? []).filter((member) => member.judgement === "needed").map((member) => member.ref)
      : assessed.judgement === "needed" ? [assessed.item] : [];
    const failed = await judge(needing, input, ctx);
    const startFacts = { assessed: !held, judged: needing, plan: assessed.path ?? null };
    if (failed != null) {
      return { scope: assessed.item, start: startFacts, act: { act: "halt", stop: "assess-failed", ref: failed.ref, failureReason: failed.failureReason } };
    }
    if (assessed.type !== "range") {
      const state = await runItemLoop(assessed.item, runFlagsOf(input));
      return { ...state, start: startFacts };
    }
    const file = path.resolve(ctx.workspace.projectRoot ?? process.cwd(), assessed.path);
    const plan = (await rangePlans.readPlanFile(file))?.plan;
    if (plan == null) throw commandError(`The range plan ${assessed.path} could not be read; run \`aof work assess ${assessed.item}\` and look at what it names.`, "plan-unreadable", 409);
    const dispatch = await invokeRegistered("work:dispatch", { list: true }, ctx).catch(() => null);
    const bound = Number.isSafeInteger(dispatch?.bound) && dispatch.bound > 0 ? dispatch.bound : 1;
    const builtAndReviewed = async (ref) => (await invokeRegistered("work:next", { scope: ref, throughReview: true }, ctx).catch(() => null))?.state === "done";
    const directMembers = new Set((assessed.members ?? []).filter(member => member.delivery === "spec").map(member => member.ref));
    const account = await rangeRunner.runRange({ plan, input, ctx, runItem, decide, bound, narrate, builtAndReviewed, directMembers });
    return { scope: assessed.item, start: startFacts, range: account, act: account.state === "done" ? { act: "done" } : account.state === "waiting" ? { act: "wait", waitingOn: account.waitingOn } : { act: "halt", ...account.halt } };
  }

  // The in-process face: each member's loop is the loop body in this process (a suite hands its own seams).
  function inProcessSeams(input, ctx) {
    const runItemLoop = (scope, flags) => runLoopBody({ scope, ...flags }, ctx);
    return {
      runItemLoop,
      runItem: ctx.rangeItemRunner ?? (async (ref, { holdVerify, resume = false }) => {
        const resumed = resume && await hasDeclaredLoop(ref, ctx);
        const state = await runItemLoop(ref, { ...runFlagsOf(input), ...(holdVerify ? { holdVerify: true } : {}), ...(resumed ? { resume: true, ...resumeWords(input) } : {}) });
        return { status: null, ...memberAct(state?.act, ref, holdVerify) };
      }),
      decide: ctx.rangeDecider ?? (async ({ spike, dependents }) => {
        for (const ref of dependents) await invokeRegistered("work:drive-assess", { ref, autonomous: true, decide: spike }, ctx);
      }),
    };
  }

  const startCommand = {
    id: "work:start",
    input: {
      type: "object",
      properties: {
        ref: { type: "string" },
        dryRun: { type: "boolean" },
        handOff: { type: "boolean" },
        jointGate: { type: "boolean" },
        level: { type: "string" },
        model: { type: ["array", "string"] },
        thinking: { type: ["array", "string"] },
        autonomous: { type: "boolean" },
        refine: { type: "string" },
        noRepair: { type: "boolean" },
        noDecisionReview: { type: "boolean" },
        noCodeReview: { type: "boolean" },
        quiet: { type: "boolean" },
        supervised: { type: "boolean" },
        // `now` (ISO-8601 UTC-Z) is an injected clock, never a CLI flag.
        now: { type: "string" },
        // 229/05 — `aof work resume <range>` runs the start again: a member whose loop was declared resumes it, with the
        // resume's `--reclaim` and raised `--cap`.
        resume: { type: "boolean" },
        reclaim: { type: "boolean" },
        cap: { type: "number" },
      },
      required: ["ref"],
      additionalProperties: false,
    },

    async run(input, ctx) {
      const ref = typeof input.ref === "string" ? input.ref.trim() : "";
      if (ref === "") throw commandError(`A ref or a range is required. Usage: ${START_USAGE}`, "missing-ref", 400);
      if (input.handOff === true) {
        if (input.dryRun === true) throw commandError("--hand-off asks the supervisor to start the work and is its own request — pass it without --dry-run.", "invalid-input", 400);
        // Resolved first, so a ref that names nothing is refused here and never handed to the supervisor.
        // No read here: the start request's own core validates the scope (its grammar, a running or resumable loop), as
        // the loop's start request always did; a range is told by its grammar.
        const answer = { item: ref, type: /^\d+-\d+$/u.test(ref) ? "range" : "item" };
        // The supervisor's start request carries a scope and a level and launches the loop on it; a range's plan,
        // and any other run flag, would be dropped on the way, so neither is handed off.
        const dropped = RUN_FLAGS.filter((key) => !["level", "supervised", "quiet"].includes(key) && input[key] !== undefined);
        if (answer.type === "range" || input.jointGate === true || dropped.length > 0) {
          throw commandError(`--hand-off starts ${answer.type === "range" ? `a single item; ${answer.item} is a range, whose plan the supervisor's start would not run` : `the item with its level only; ${dropped.length > 0 ? dropped.map((key) => `--${key.replace(/[A-Z]/gu, (letter) => `-${letter.toLowerCase()}`)}`).join(", ") : "--joint-gate"} would be dropped`}. Run \`aof work start ${answer.item}\` here instead.`, "start-hand-off-unsupported", 400);
        }
        const handed = await stops.handOffStart(ctx.workspace, { scope: answer.item, ...(input.level == null ? {} : { level: input.level }), now: input.now });
        if (handed.ok === false) throw commandError(handed.message, handed.code, /-(?:running|resumable|no-workspace)$/u.test(handed.code) ? 409 : 400);
        return { ref: answer.item, handOff: true, ...handed };
      }
      if (input.dryRun === true) return await dryRun({ ...input, ref }, ctx);
      return await start({ ...input, ref }, ctx, inProcessSeams({ ...input, ref }, ctx));
    },

    cli: {
      route: ["work", "start"],
      spec: {
        usage: START_USAGE,
        flags: {
          dryRun: { type: "boolean", description: "assess without writing and print the plan and the run flags; starts no session, and a needed judgement is reported pending" },
          handOff: { type: "boolean", description: "ask the supervisor to start this work on its next poll; starts nothing here" },
          jointGate: { type: "boolean", description: "a range only: hold every member at built-and-reviewed until the operator approves the set" },
          level: { type: "string", description: "the loop level the work runs at (L1, L2 or L3)" },
          model: { type: "string", repeatable: true, description: "repeatable: [PHASE=][MODEL][:EFFORT], as aof work loop takes it" },
          thinking: { type: "string", repeatable: true, description: "repeatable: [PHASE=]LEVEL, as aof work loop takes it" },
          autonomous: { type: "boolean", description: "settle decisions from evidence; never a joint gate" },
          refine: { type: "string", description: "per-story or whole_item, as aof work loop takes it" },
          noRepair: { type: "boolean", description: "do not hand a halt to a repair session" },
          noDecisionReview: { type: "boolean", description: "suppress automatic decision review without clearance. Enable review with --model decision-review=MODEL[:EFFORT]" },
          noCodeReview: { type: "boolean", description: "turn a configured code review off for this run" },
          quiet: { type: "boolean", description: "silence the in-flight progress lines" },
          supervised: { type: "boolean", description: "declare the loop supervised, so a restarted node relaunches it" },
        },
      },
      argv: (positionals, options) => ({
        ref: positionals[0],
        ...Object.fromEntries(["dryRun", "handOff", "jointGate", "autonomous", "noRepair", "noCodeReview", "noDecisionReview", "quiet", "supervised"].filter((key) => options[key] === true).map((key) => [key, true])),
        ...(typeof options.level === "string" ? { level: options.level } : {}),
        ...(typeof options.refine === "string" ? { refine: options.refine } : {}),
        ...(options.model !== undefined ? { model: options.model } : {}),
        ...(options.thinking !== undefined ? { thinking: options.thinking } : {}),
      }),
      // The foreground start: every session is a child process, as every loop drive is (child-drive.mjs).
      launch: (options) => (options.dryRun === true || options.handOff === true || typeof launch !== "function"
        ? null
        : async (input, faceCtx) => {
          const { ctx, report, ...seams } = await launch(input, faceCtx);
          const state = await start(input, { ...ctx, driveAssess: seams.driveAssess }, seams);
          report?.(renderStart(state));
          return state;
        }),
      render: (result) => renderStart(result),
      json: (result) => result,
    },
  };

  return Object.freeze({ START_USAGE, startCommand, start });
}

// The one rendering of a start's answer: a dry run's plan and flags, or the run's account.
export function renderStart(result) {
  if (result?.handOff === true) return `${result.ref} — start requested for the supervisor; nothing started here.${result.path ? ` ${result.path}` : ""}`;
  if (result?.dryRun === true) {
    const lines = [];
    if (result.default) {
      lines.push(`${result.ref} — the default plan: ${result.plan.steps.map((step) => step.step).join(", ")}.`);
    } else if (result.type === "range") {
      lines.push(`${result.ref} — the range plan${result.held ? " it holds" : ""}:`);
      for (const node of result.plan?.nodes ?? []) lines.push(`  ${node.id} (${node.kind})${node.after?.length ? ` after ${node.after.join(", ")}` : ""}${node.reason ? ` — ${node.reason}` : ""}`);
    } else {
      lines.push(`${result.ref} — ${result.held ? "the plan it holds" : "the mechanical plan"}: ${result.plan.steps.map((step) => step.step).join(", ")}.`);
      for (const step of result.plan.steps.filter((entry) => entry.reason)) lines.push(`  ${step.step} — ${step.reason}`);
    }
    for (const member of result.members ?? []) {
      if (member.delivery) lines.push([member.ref, member.delivery, member.steps.join(" → "), member.deliveryReason].filter(Boolean).join(" · "));
    }
    const assessed = result.plan?.assessed;
    if (assessed?.delivery) lines.push([assessed.delivery, assessed.deliveryReason].filter(Boolean).join(" — "));
    for (const ref of result.judgementPending ?? []) lines.push(`judgement pending: /aof:assess would run${result.type === "range" ? ` for ${ref}` : ""}.`);
    lines.push(`Run flags: ${result.flags.join("; ")}.`);
    lines.push("Dry run: nothing written, no session started.");
    return lines.join("\n");
  }
  const act = result?.act ?? {};
  const head = result?.start?.assessed ? `Assessed ${result.scope}${result.start.judged?.length ? `, judged ${result.start.judged.join(", ")}` : ""}. ` : "";
  if (result?.range != null) {
    const notBuilt = result.range.notBuilt.map((entry) => `${entry.ref} not built: ${entry.because}`);
    const tail = act.act === "wait" ? `waiting on ${act.waitingOn.map((ask) => `${ask.question.split("\n")[0]} (${ask.answer})`).join("; ")}` : act.act === "halt" ? `halted on ${act.stop}${act.ref ? ` at ${act.ref}` : ""}` : "done";
    // A member's own halt follows the range's: its stop, then its remedy, so the operator reads why it did not finish.
    const member = act.act === "halt" && act.loop?.stop != null ? ` ${act.loop.ref ?? act.ref} halted on ${act.loop.stop}.${act.loop.remedy ? ` ${act.loop.remedy}` : ""}` : "";
    return `${head}${result.scope} — range ${tail}.${member}${notBuilt.length ? ` ${notBuilt.join("; ")}.` : ""}`;
  }
  if (act.act === "halt") return `${head}${result.scope} — halted on ${act.stop}${act.ref ? ` at ${act.ref}` : ""}.`;
  return `${head}${result?.scope ?? ""} — ${act.act ?? "done"}.`;
}
