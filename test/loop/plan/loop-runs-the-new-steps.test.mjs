import { defaultApplication as aof } from "aof/default-application";
// Traceability wiring for milestone 229 / story 08 — wiki/work/229_milestone_work-execute-front-door/
// stories/08_story_the-loop-runs-the-new-steps/tasks/:
//   00_a-security-review-runs-cold.feature            (R1, E1-E3, the lens, the order, the re-review, incomplete)
//   01_a-benchmark-runs-the-configured-command.feature (R2, E4, E5, E10, E11, the malformed key, the wait, the probe)
//   02_an-approval-waits-for-a-person.feature          (R3, E6-E9, an approval before build, the questions list)
//
// The loop runs the three steps 229/08 adds from the item's plan (229/ADR-003 §2): a security review is code
// review's lifecycle with the security lens, a benchmark is the project's configured command, and an approval
// is the loop's ask on its own run. Driven through the real loop body, the real run store, the real ask files
// and the real `aof work answer` / `aof work questions` verbs, with the phase drivers as 222/02's doubles.
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { STORY, addStory, blocker, codeReviewFixture, codeReviewRegistry, runLoop, setStoryStatus, storyRuns } from "../../support/loop/code-review-fixture.mjs";
import { resolveWorkspaceId } from "@aof/mesh/workspace-identity";
import { composeReviewInput } from "../../../packages/work-loop/src/review-result.mjs";
import { collector, emits, fakeLaneChild, fakeSignals, fakeTimers, laneCtx, passingTap, stubRubric, withLaneRepo } from "../../support/loop/lane-fixture.mjs";

const loopCommand = aof.getCommand("work:loop");
const { answerAsk, loopAsksDir, readAsk } = aof.loop.askRequest;
const readRuns = aof.execution.runs.readRuns;
const resolveItemExact = aof.work.commandTools.resolve.resolveItemExact;

const step = (name, extra = {}) => ({ step: name, required: true, source: "default", reason: null, budget: { attempts: 3 }, ...extra });
const signal = (name, reason, extra = {}) => step(name, { source: "signal", reason, ...extra });
const model = (name, reason, extra = {}) => step(name, { source: "model", reason, ...extra });

async function writePlan(dir, item, type, steps) {
  await mkdir(path.join(dir, "execution"), { recursive: true });
  const plan = { schema: 1, item, type, assessed: { at: "2026-12-12T00:00:00.000Z", stage: "refined", judgement: "done" }, range: null, steps };
  await writeFile(path.join(dir, "execution", "plan.json"), `${JSON.stringify(plan, null, 2)}\n`, "utf8");
}
const storyPlan = (fx, steps) => writePlan(fx.storyDir, STORY, "story", steps);
const milestonePlan = (fx, steps) => writePlan(fx.milestoneDir, "03", "milestone", steps);

const SECURITY = signal("security-review", "a task carries @security");
const CODE_REVIEW = signal("code-review", "work.agents.codeReview is set");
const BENCHMARK = signal("benchmark", "a task carries @benchmark");
const DROPS_TABLE = "the migration drops a table";

// Every case runs in a fixture with its own aof home, so the loop, `aof work answer` and `aof work questions`
// name one ask directory and nothing reaches the real one.
async function withFixture(options, body) {
  const fx = await codeReviewFixture(options);
  const home = await mkdtemp(path.join(tmpdir(), "aof-new-steps-home-"));
  fx.ctx.globalWorkStoreOptions = { env: { AOF_GLOBAL_HOME: home } };
  fx.asksDir = loopAsksDir({ AOF_GLOBAL_HOME: home });
  try {
    return await body(fx);
  } finally {
    await fx.cleanup();
    await rm(home, { recursive: true, force: true });
  }
}

const runsOf = async (fx, ref) => await readRuns(await resolveItemExact({ workspace: fx.workspace }, ref));
const lensOf = (call) => call.review?.lens ?? "code";
const reviewRuns = async (fx) => (await storyRuns(fx)).filter((run) => run.brief?.loop?.phase === "review").sort((a, b) => (a.runId < b.runId ? -1 : 1));
const buildRuns = async (fx) => (await storyRuns(fx)).filter((run) => run.brief?.loop?.phase === "build").sort((a, b) => (a.runId < b.runId ? -1 : 1));
const caught = async (promise) => {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  assert.fail("expected a refusal");
};

// ---- the benchmark ---------------------------------------------------------------------------------------

const BENCH = { command: "node", args: ["scripts/bench.mjs"], timeLimitMs: 600000 };

// A benchmark script in the fixture's project root that appends the directory it ran in to a marker, then exits.
async function benchScript(fx, exitCode) {
  await mkdir(path.join(fx.projectRoot, "scripts"), { recursive: true });
  await writeFile(path.join(fx.projectRoot, "scripts", "bench.mjs"), `import { appendFileSync } from "node:fs";\nappendFileSync(${JSON.stringify(path.join(fx.projectRoot, "bench.ran"))}, process.cwd() + "\\n");\nprocess.exit(${exitCode});\n`, "utf8");
}
const benchRuns = async (fx) => (await runsOf(fx, "03").catch(() => [])).filter((run) => run.brief?.loop?.phase === "benchmark");
const benchRan = async (fx) => (await readFile(path.join(fx.projectRoot, "bench.ran"), "utf8").catch(() => "")).split("\n").filter(Boolean);

// A milestone whose every story is reviewed: its one story is done, so the loop's next step is the milestone's.
async function reviewedMilestone(fx, steps) {
  await setStoryStatus(fx, "done");
  await milestonePlan(fx, steps);
}

// The milestone's verify, accepted: the double sets the milestone done in its record, as a verify session
// would once it accepted it (the regression gate and the accept door are not this suite's subject).
const milestoneVerify = (fx, driven) => async (input) => {
  driven.push(["verify", input.ref]);
  if (input.ref === "03") {
    const spec = path.join(fx.milestoneDir, "SPEC.md");
    await writeFile(spec, (await readFile(spec, "utf8")).replace(/^status:\s*\S+/mu, "status: done"));
  }
  return { outcome: "done", sessionId: `verifier-${input.ref}` };
};

// ---- the approval ----------------------------------------------------------------------------------------

// The loop's ask wait, over the real ask files: `onWait` runs at the wait's first check (where the operator
// answers), and an unanswered ask parks there rather than waiting in place.
function askWait(fx, { onWait = null } = {}) {
  let waited = false;
  return {
    read: (runId) => readAsk(fx.asksDir, runId),
    now: () => new Date(),
    expired: () => true,
    next: async () => {
      if (!waited) {
        waited = true;
        await onWait?.();
      }
    },
  };
}
const answer = (fx, ref, text) => aof.invoke("work:answer", { ref, text }, fx.ctx);
const approveRuns = async (fx, ref = "03") => (await runsOf(fx, ref)).filter((run) => run.brief?.loop?.phase === "approve");

const T00 = "229/08 task00";
const T01 = "229/08 task01";
const T02 = "229/08 task02";

export const loopRunsTheNewStepsTests = [
  // ---- task 00 · a security review runs cold -------------------------------------------------------------
  {
    name: `${T00} E1 — a clean security review is recorded with its lens, and the story moves to in-review`,
    run: () => withFixture({ codeReview: null }, async (fx) => {
      await storyPlan(fx, [step("refine"), step("build"), SECURITY, step("verify")]);
      const registry = codeReviewRegistry(fx, { reviews: [[]] });
      await runLoop(fx, registry);
      const reviews = registry.of("work:drive-review");
      assert.deepEqual(reviews.map(lensOf), ["security"], "one review session, with the security lens");
      const [build] = await buildRuns(fx);
      const [run] = await reviewRuns(fx);
      assert.equal(run.brief.reviewResult.lens, "security", "the run records the lens");
      assert.equal(run.brief.reviewResult.verdict, "clean");
      assert.equal(run.brief.reviewResult.buildRunId, build.runId, "the verdict is for the story's current change");
      assert.ok(registry.statuses.some((move) => move.ref === STORY && move.to === "in-review"), `the story moved to in-review: ${JSON.stringify(registry.statuses)}`);
      assert.equal(reviews[0].status, "in-progress", "the review ran before the story reached in-review");
    }),
  },
  {
    name: `${T00} E2 — a security Blocker goes back to build, and the fix is reviewed again in a fresh session`,
    run: () => withFixture({ codeReview: null, reviewRounds: 2 }, async (fx) => {
      await storyPlan(fx, [step("refine"), step("build"), SECURITY, step("verify")]);
      const registry = codeReviewRegistry(fx, { reviews: [[blocker("a token reaches the log")], []] });
      await runLoop(fx, registry);
      const builds = registry.of("work:drive-build");
      assert.equal(builds.length, 2, "a fix build was driven");
      assert.ok(builds[1].fix?.findings?.some((finding) => JSON.stringify(finding).includes("a token reaches the log")), `the fix carries the Blocker: ${JSON.stringify(builds[1].fix)}`);
      const reviews = registry.of("work:drive-review");
      assert.deepEqual(reviews.map(lensOf), ["security", "security"]);
      assert.notEqual(reviews[1].runId, reviews[0].runId, "a new review session");
      assert.equal(reviews[1].review.buildRun.runId, builds[1].runId, "it reviews the fix's change");
      assert.equal(reviews[1].review.priorBlockers.length, 1, "it judges the fix against the Blocker it answers");
      assert.ok(registry.statuses.some((move) => move.to === "in-review"), "the clean pass moves the story");
    }),
  },
  {
    name: `${T00} E3 — security Blockers that do not shrink halt the story as a code review halts, below verify`,
    run: () => withFixture({ codeReview: null, reviewRounds: 3 }, async (fx) => {
      await storyPlan(fx, [step("refine"), step("build"), SECURITY, step("verify")]);
      const two = () => [blocker("defect a"), blocker("defect b")];
      const registry = codeReviewRegistry(fx, { reviews: [two(), two(), two(), two()] });
      const { state, lines } = await runLoop(fx, registry);
      assert.equal(state.act.stop, "no-progress", JSON.stringify(state.act));
      assert.equal(state.act.producer, "review:blocker-count-not-decreasing");
      assert.equal(state.act.blockerCount, 2);
      assert.equal(state.act.previousBlockerCount, 2);
      assert.deepEqual(registry.of("work:drive-verify"), [], "verify does not run");
      assert.equal(registry.statuses.some((move) => move.to === "in-review"), false, "the story stays below review");
      assert.deepEqual(state.act.workItems.map((item) => item.finding.summary), ["defect a", "defect b"], "its last findings are named");
      assert.match(lines.at(-1), /defect a/u, "on the halt line");
    }),
  },
  {
    // Review round 1 (structural Blocker): a plan with security-review alone tells the build's session that the
    // loop moves the story to in-review, so the session never moves it ahead of its security review.
    name: `${T00} — with a security review owed and no code review, the build leaves the move to in-review to the loop`,
    run: () => withFixture({ codeReview: null }, async (fx) => {
      await storyPlan(fx, [step("refine"), step("build"), SECURITY, step("verify")]);
      const order = [];
      const registry = codeReviewRegistry(fx, {
        reviews: [[]],
        // The double follows the installed procedure's rule: a session moves its story to in-review itself
        // unless its build run says the loop owns the move (`AOF_LOOP_CODE_REVIEW`, set from that record).
        onContinue: async (ctx) => {
          const build = (await storyRuns(fx)).find((run) => run.runId === ctx.loopDrive.runId);
          order.push(["build", build.brief?.codeReview?.lenses ?? null]);
          if (!(build.brief?.loop?.codeReview?.on === true || build.brief?.codeReview?.lenses?.length > 0)) await setStoryStatus(fx, "in-review");
        },
        onInvoke: async (id) => { if (id === "work:drive-review") order.push(["review", null]); },
      });
      await runLoop(fx, registry);
      assert.deepEqual(order[0], ["build", ["security"]], "the build run names the lens the loop reviews it with");
      assert.equal(registry.of("work:drive-review")[0].status, "in-progress", "the story was still in progress when its security review ran");
      assert.ok(registry.statuses.some((move) => move.to === "in-review"), "the loop made the move, after the review");
    }),
  },
  {
    // Review round 1: an approval may stand before a review step too; it is asked before that review runs.
    name: `${T02} — an approval placed before the security review is asked before the review runs`,
    run: () => withFixture({ codeReview: null }, async (fx) => {
      await storyPlan(fx, [step("refine"), step("build"), model("approve", "the review reads production secrets", { before: "security-review" }), SECURITY, step("verify")]);
      fx.ctx.askWait = askWait(fx);
      const registry = codeReviewRegistry(fx);
      const { state } = await runLoop(fx, registry);
      assert.equal(state.act.stop, "session-needs-input");
      const [run] = await approveRuns(fx, STORY);
      assert.match((await readAsk(fx.asksDir, run.runId)).question, /^Approve security-review for 03\/01\?/u);
      assert.deepEqual(registry.of("work:drive-review"), [], "no security review starts");
    }),
  },
  {
    // Review round 1: the cross to verify inside the ladder asks a story's own approval of verify too.
    name: `${T02} — a story's approval of verify is asked at the ladder's cross to verify`,
    run: () => withFixture({ codeReview: null }, async (fx) => {
      await storyPlan(fx, [step("refine"), step("build"), model("approve", DROPS_TABLE), step("verify")]);
      fx.ctx.askWait = askWait(fx);
      const registry = codeReviewRegistry(fx);
      const { state } = await runLoop(fx, registry);
      assert.equal(state.act.stop, "session-needs-input");
      const [run] = await approveRuns(fx, STORY);
      assert.match((await readAsk(fx.asksDir, run.runId)).question, /^Approve verify for 03\/01\?/u);
      assert.deepEqual(registry.of("work:drive-verify"), [], "no verify session starts");
    }),
  },
  {
    // Review round 1 (behavioural Blocker): under refine_first the build runs in a lane; the lane asks first.
    name: `${T02} — under refine_first, an approval placed before build waits before the lane builds, and a Reject given before --resume builds nothing`,
    run: async () => {
      const planText = `${JSON.stringify({ schema: 1, item: "07/01", type: "story", assessed: { at: "2026-12-12T00:00:00.000Z", stage: "refined", judgement: "done" }, range: null, steps: [step("refine"), model("approve", "the build rewrites the shared schema", { before: "build" }), step("build", { irreversible: true }), step("verify")] }, null, 2)}\n`;
      await withLaneRepo(async (fx) => {
        const report = collector();
        const env = { AOF_GLOBAL_HOME: path.join(fx.root, ".aof", "mesh", "test-home") };
        const dir = loopAsksDir(env);
        const child = fakeLaneChild(fx);
        let end;
        const ctx = laneCtx(fx, {
          report, child, rubric: stubRubric(emits(passingTap())), timers: fakeTimers(), signals: fakeSignals(),
          extra: { onLoopEnd(value) { end = value; }, globalWorkStoreOptions: { env }, askWait: { next: async () => {}, now: () => new Date(), read: (id) => readAsk(dir, id), expired: () => true } },
        });
        const state = await aof.loop.commandTools.loop.runLoopBody({ scope: "07" }, ctx);
        assert.equal(state.act.stop, "session-needs-input", report.lines.join("\n"));
        assert.deepEqual(child.calls.filter((call) => call.ref === "07/01" && call.phase === "build"), [], "no build of 07/01 was spawned");
        const parked = end.halt.details.parked.find((entry) => entry.ref === "07/01");
        assert.ok(parked?.runId, JSON.stringify(end.halt.details));
        assert.match((await readAsk(dir, parked.runId)).question, /^Approve build for 07\/01\?/u);
        // Review round 2: the operator answers Reject while the loop is parked, then resumes. The lane's waiting
        // approval is settled by its own step, never re-driven as the lane's build.
        await answerAsk(dir, { workspaceId: resolveWorkspaceId(fx.workspace), ref: "07/01", text: "Reject" });
        const before = report.lines.length;
        const resumed = await aof.loop.commandTools.loop.runLoopBody({ scope: "07", resume: true }, ctx);
        assert.equal(resumed.act.stop, "approval-refused", `${JSON.stringify(resumed.act)}\n${report.lines.slice(before).join("\n")}`);
        assert.deepEqual(child.calls.filter((call) => call.ref === "07/01" && call.phase === "build"), [], "no build of 07/01 was spawned on the Reject");
      }, { stories: ["01"], commit: { "wiki/work/07_milestone_wave/stories/01_story_s01/execution/plan.json": planText } });
    },
  },
  {
    // Review close (229/08): a lane parked on an approval that stands before a review step re-enters that wait on
    // --resume, rather than refusing to reopen its lane.
    name: `${T02} — under refine_first, an approval before the security review parks the lane and is settled on --resume`,
    run: async () => {
      const planText = `${JSON.stringify({ schema: 1, item: "07/01", type: "story", assessed: { at: "2026-12-12T00:00:00.000Z", stage: "refined", judgement: "done" }, range: null, steps: [step("refine"), step("build"), model("approve", "the review reads production secrets", { before: "security-review" }), SECURITY, step("verify")] }, null, 2)}\n`;
      await withLaneRepo(async (fx) => {
        const report = collector();
        const env = { AOF_GLOBAL_HOME: path.join(fx.root, ".aof", "mesh", "test-home") };
        const dir = loopAsksDir(env);
        const child = fakeLaneChild(fx);
        let end;
        const ctx = laneCtx(fx, {
          report, child, rubric: stubRubric(emits(passingTap())), timers: fakeTimers(), signals: fakeSignals(),
          extra: { onLoopEnd(value) { end = value; }, globalWorkStoreOptions: { env }, askWait: { next: async () => {}, now: () => new Date(), read: (id) => readAsk(dir, id), expired: () => true } },
        });
        const first = await aof.loop.commandTools.loop.runLoopBody({ scope: "07" }, ctx);
        assert.equal(first.act.stop, "session-needs-input", report.lines.join("\n"));
        const parked = end.halt.details.parked.find((entry) => entry.ref === "07/01");
        assert.match((await readAsk(dir, parked.runId)).question, /^Approve security-review for 07\/01\?/u);
        assert.deepEqual(child.calls.filter((call) => call.ref === "07/01" && call.phase === "review"), [], "no security review before the approval");
        await answerAsk(dir, { workspaceId: resolveWorkspaceId(fx.workspace), ref: "07/01", text: "Approve" });
        const before = report.lines.length;
        const resumed = await aof.loop.commandTools.loop.runLoopBody({ scope: "07", resume: true }, ctx);
        assert.notEqual(resumed.act.stop, "lane-open-failed", report.lines.slice(before).join("\n"));
        assert.match(report.lines.slice(before).join("\n"), /Approval 07\/01 — security-review approved/u, "the resumed lane settled the approval on its answer");
        assert.ok(child.calls.some((call) => call.ref === "07/01" && call.phase === "review"), "and its security review ran");
      }, { stories: ["01"], commit: { "wiki/work/07_milestone_wave/stories/01_story_s01/execution/plan.json": planText } });
    },
  },
  {
    name: `${T00} — the security review is told its lens, the story, the build run and the change, and its limits`,
    run: () => withFixture({ codeReview: null }, async (fx) => {
      const text = composeReviewInput("/aof:review 03/01", {
        ref: STORY,
        buildRun: { runId: "20261212T000000000Z-0001" },
        change: { changeId: "aaa..bbb", baseline: "aaa", after: "bbb", files: "M\tsrc/list.mjs", diff: "" },
        reviewRunId: "20261212T000000000Z-0002",
        resultFile: "/tmp/report.json",
        lens: "security",
      });
      assert.match(text, /^Lens: security — judge the change through the security lens alone/mu, "the security lens");
      assert.match(text, /^Story: 03\/01$/mu, "the story");
      assert.match(text, /^Build run: 20261212T000000000Z-0001$/mu, "the build run");
      assert.match(text, /^Change: aaa\.\.bbb$/mu, "the change under review");
      assert.match(text, /Report findings only\./u, "findings only");
      assert.match(text, /Do not edit implementation, tests or task contracts/u, "no code, test or contract edited");
      // …and the loop hands the drive that lens.
      await storyPlan(fx, [step("refine"), step("build"), SECURITY, step("verify")]);
      const registry = codeReviewRegistry(fx, { reviews: [[]] });
      await runLoop(fx, registry);
      const [call] = registry.of("work:drive-review");
      assert.equal(call.review.lens, "security", "the loop's review transport names the lens");
      assert.equal(call.review.buildRun.runId, (await buildRuns(fx))[0].runId, "and the build run");
    }),
  },
  ...[
    ["\"code-review\" and \"security-review\"", [CODE_REVIEW, SECURITY], ["code", "security"]],
    ["\"security-review\" alone", [SECURITY], ["security"]],
  ].map(([reviews, steps, order]) => ({
    name: `${T00} — the order of the two reviews: ${reviews} runs ${order.join(", then ")}`,
    run: () => withFixture({ codeReview: null }, async (fx) => {
      await storyPlan(fx, [step("refine"), step("build"), ...steps, step("verify")]);
      const registry = codeReviewRegistry(fx, { reviews: [[], []] });
      await runLoop(fx, registry);
      assert.deepEqual(registry.of("work:drive-review").map(lensOf), order);
      assert.equal(registry.statuses.filter((move) => move.to === "in-review").length, 1, "the story moves to in-review once, after the last review");
    }),
  })),
  {
    name: `${T00} — a fix prompted by code review is security-reviewed again, on the new change`,
    run: () => withFixture({ codeReview: null, reviewRounds: 2 }, async (fx) => {
      await storyPlan(fx, [step("refine"), step("build"), CODE_REVIEW, SECURITY, step("verify")]);
      const registry = codeReviewRegistry(fx, { reviews: [[blocker("the parser drops a field")], [], []] });
      await runLoop(fx, registry);
      const builds = registry.of("work:drive-build");
      assert.equal(builds.length, 2, "the code review's Blocker drove a fix");
      const onFix = registry.of("work:drive-review").filter((call) => call.review.buildRun.runId === builds[1].runId);
      assert.deepEqual(onFix.map(lensOf), ["code", "security"], "both reviews ran on the new change");
    }),
  },
  {
    name: `${T00} — an incomplete security review is recorded as incomplete, and never read as clean`,
    run: () => withFixture({ codeReview: null, cap: 2 }, async (fx) => {
      await storyPlan(fx, [step("refine"), step("build"), SECURITY, step("verify")]);
      const registry = codeReviewRegistry(fx, { reviews: Array.from({ length: 6 }, () => "incomplete") });
      const { state } = await runLoop(fx, registry);
      const runs = await reviewRuns(fx);
      assert.ok(runs.length > 0, "a security review ran");
      for (const run of runs) {
        assert.equal(run.brief.reviewResult.status, "incomplete");
        assert.equal(run.brief.reviewResult.lens, "security");
      }
      assert.equal(registry.statuses.some((move) => move.to === "in-review"), false, "the story did not move to in-review");
      assert.equal(state.state, "halted", JSON.stringify(state.act));
      assert.deepEqual(registry.of("work:drive-verify"), []);
    }),
  },

  // ---- task 01 · a benchmark runs the configured command ---------------------------------------------------
  {
    name: `${T01} E4 — a benchmark that exits 0 passes, once, in the project root, and the milestone goes on to verify`,
    run: () => withFixture({ codeReview: null }, async (fx) => {
      fx.workspace.config.work.benchmark = BENCH;
      await benchScript(fx, 0);
      await reviewedMilestone(fx, [step("refine"), step("build"), BENCHMARK, step("verify")]);
      const driven = [];
      const registry = codeReviewRegistry(fx, { overrides: { "work:drive-verify": milestoneVerify(fx, driven) } });
      const { state } = await runLoop(fx, registry);
      assert.deepEqual(await benchRan(fx), [await realpath(fx.projectRoot)], "node scripts/bench.mjs ran once, in the project root");
      const [run] = await benchRuns(fx);
      assert.equal(run.brief.benchmark.result, "pass");
      assert.equal(run.brief.benchmark.exitCode, 0);
      assert.equal(run.brief.benchmark.command, "node scripts/bench.mjs");
      assert.deepEqual(driven, [["verify", "03"]], `the milestone went on to verify: ${JSON.stringify(state.act)}`);
    }),
  },
  {
    name: `${T01} E5 — a non-zero exit halts the loop as benchmark-failed, naming the command and exit code 3`,
    run: () => withFixture({ codeReview: null }, async (fx) => {
      fx.workspace.config.work.benchmark = BENCH;
      await benchScript(fx, 3);
      await reviewedMilestone(fx, [step("refine"), step("build"), BENCHMARK, step("verify")]);
      const registry = codeReviewRegistry(fx);
      const { state, lines } = await runLoop(fx, registry);
      assert.equal(state.act.stop, "benchmark-failed");
      assert.equal(state.act.ref, "03");
      assert.match(lines.at(-1), /node scripts\/bench\.mjs/u, "the halt names the command");
      assert.match(lines.at(-1), /exitCode=3/u, "and exit code 3");
      const [run] = await benchRuns(fx);
      assert.equal(run.brief.benchmark.result, "fail");
      assert.equal(run.brief.benchmark.exitCode, 3);
      assert.deepEqual(registry.of("work:drive-verify"), [], "verify does not run");
      assert.ok(state.stops.includes("benchmark-failed"), "the stop is one of the loop's");
    }),
  },
  {
    name: `${T01} E10 — a benchmark past its time limit is stopped, and the loop halts naming the limit of 600 s`,
    run: () => withFixture({ codeReview: null }, async (fx) => {
      fx.workspace.config.work.benchmark = BENCH;
      await reviewedMilestone(fx, [step("refine"), step("build"), BENCHMARK, step("verify")]);
      const spawned = [];
      fx.ctx.spawnBenchmark = async (command, args, options) => {
        spawned.push({ command, args, timeout: options.timeout, cwd: options.cwd });
        // The runner's own answer for a child it killed at its deadline (`spawnRubricAsync`).
        return { status: null, stdout: "", stderr: "", error: Object.assign(new Error("the runner did not finish within its deadline"), { code: "ETIMEDOUT" }), signal: "SIGKILL" };
      };
      const registry = codeReviewRegistry(fx);
      const { state, lines } = await runLoop(fx, registry);
      assert.deepEqual(spawned, [{ command: "node", args: ["scripts/bench.mjs"], timeout: 600000, cwd: fx.projectRoot }], "the command runs under its 600 s limit, which stops it");
      assert.equal(state.act.stop, "benchmark-failed");
      assert.equal(state.act.producer, "benchmark:time-limit");
      assert.match(lines.at(-1), /timeLimit=600 s/u, "the halt names the time limit");
      const [run] = await benchRuns(fx);
      assert.equal(run.brief.benchmark.result, "fail");
      assert.equal(run.brief.benchmark.timedOut, true);
    }),
  },
  {
    name: `${T01} E11 — a plan that needs a benchmark refuses before any session starts in a project without one`,
    run: () => withFixture({ codeReview: null }, async (fx) => {
      await milestonePlan(fx, [step("refine"), step("build"), BENCHMARK, step("verify")]);
      const registry = codeReviewRegistry(fx);
      const error = await caught(runLoop(fx, registry));
      assert.equal(error.code, "benchmark-unconfigured");
      assert.match(error.message, /work\.benchmark/u, "it names the key");
      assert.deepEqual(registry.calls, [], "no session started");
    }),
  },
  ...[
    [{ args: ["bench.mjs"] }, "the missing command", /no "command"/u],
    [{ command: "node", timeLimitMs: -1 }, "the time limit", /timeLimitMs, the time limit/u],
    ["node bench.mjs", "the expected object", /must be an object/u],
  ].map(([value, what, names]) => ({
    name: `${T01} — a malformed benchmark setting is refused before the run starts: ${JSON.stringify(value)} names ${what}`,
    run: () => withFixture({ codeReview: null }, async (fx) => {
      fx.workspace.config.work.benchmark = value;
      await milestonePlan(fx, [step("refine"), step("build"), BENCHMARK, step("verify")]);
      const registry = codeReviewRegistry(fx);
      const error = await caught(runLoop(fx, registry));
      assert.equal(error.code, "benchmark-invalid");
      assert.match(error.message, names);
      assert.deepEqual(registry.calls, [], "no session started");
    }),
  })),
  {
    name: `${T01} — the benchmark waits for every story: a milestone with a story still building builds it first`,
    run: () => withFixture({ codeReview: null }, async (fx) => {
      fx.workspace.config.work.benchmark = BENCH;
      await benchScript(fx, 0);
      for (const number of [2, 3]) {
        const other = await addStory(fx, { number, slug: `reviewed-${number}` });
        await writeFile(path.join(other.dir, "STORY.md"), (await readFile(path.join(other.dir, "STORY.md"), "utf8")).replace(/^status:\s*\S+/mu, "status: done"));
      }
      await milestonePlan(fx, [step("refine"), step("build"), BENCHMARK, step("verify")]);
      const state = await loopCommand.run({ scope: "03" }, fx.ctx);
      assert.deepEqual(state.act, { act: "drive", ref: STORY, phase: "build" }, "the story still building is the next step");
      assert.deepEqual(await benchRan(fx), [], "the benchmark has not run");
      assert.deepEqual(await benchRuns(fx), []);
    }),
  },
  {
    name: `${T01} — --dry-run names the benchmark command beside the step`,
    run: () => withFixture({ codeReview: null }, async (fx) => {
      fx.workspace.config.work.benchmark = BENCH;
      await reviewedMilestone(fx, [step("refine"), step("build"), BENCHMARK, step("verify")]);
      const state = await loopCommand.run({ scope: "03", dryRun: true }, fx.ctx);
      assert.deepEqual(state.benchmark, { step: "benchmark", command: "node scripts/bench.mjs", timeLimitMs: 600000 });
      assert.match(loopCommand.cli.render(state), /Benchmark: node scripts\/bench\.mjs\./u, "the probe's line lists it");
      assert.deepEqual(await benchRuns(fx), [], "the probe runs nothing");
    }),
  },

  {
    name: "236/04 E3 · a direct autonomous verify waits for the named human result and records the operator answer",
    run: () => withFixture({ codeReview: null }, async fx => {
      const ref = "12";
      const dir = path.join(fx.workDir, "12_milestone_export");
      await mkdir(dir);
      await writeFile(path.join(dir, "SPEC.md"), [
        "---", "type: milestone", "number: 12", "slug: export", "title: Export", "delivery: spec",
        "status: in-progress", "created: 2026-12-12", "updated: 2026-12-12", "schema: 1", "---",
        "# Export", "", "## Acceptance", "- [display] human | Check descending order.", "",
      ].join("\n"));
      await aof.invoke("work:assess", { ref }, fx.ctx);
      fx.ctx.askWait = askWait(fx);
      const registry = codeReviewRegistry(fx, { overrides: {
        "work:drive-verify": async () => ({ outcome: "needs-input", sessionId: "verifier" }),
      } });
      const first = await runLoop(fx, registry, { scope: ref, autonomous: true });
      assert.equal(first.state.act.stop, "session-needs-input", JSON.stringify(first.state.act));
      assert.deepEqual(registry.of("work:drive-verify"), []);
      const [run] = await approveRuns(fx, ref);
      assert.deepEqual(run.brief.approve.spec.ids, ["display"]);
      assert.match((await readAsk(fx.asksDir, run.runId)).question, /\[display\] Check descending order/);
      await answer(fx, ref, "Approve");
      await runLoop(fx, registry, { scope: ref, resume: true }).catch(error => assert.fail(error.message + " " + JSON.stringify(error.lines)));
      const current = await aof.invoke("work:status", { ref, evidence: true }, fx.ctx);
      assert.equal(current.specEvidence.checks[0]?.id, "display", JSON.stringify(current.specEvidence));
      assert.equal(current.specEvidence.checks[0].actor, (await approveRuns(fx, ref))[0].asks[0].by);
    }),
  },
  // ---- 2026-12-21 · the loop runs the operator's verbs, and a story inherits its milestone's story steps ----
  {
    name: "2026-12-21 — an approval recorded with aof work approve before the loop asks settles the step, and verify runs with no question",
    run: () => withFixture({ codeReview: null }, async (fx) => {
      await reviewedMilestone(fx, [step("refine"), step("build"), model("approve", DROPS_TABLE), step("verify")]);
      const approved = await aof.invoke("work:approve", { ref: "03" }, fx.ctx);
      fx.ctx.askWait = askWait(fx, { onWait: () => assert.fail("the loop asks nothing: the approval is on record") });
      const driven = [];
      const registry = codeReviewRegistry(fx, { overrides: { "work:drive-verify": milestoneVerify(fx, driven) } });
      const { state } = await runLoop(fx, registry);
      assert.deepEqual(await approveRuns(fx), [], "the loop minted no approval run of its own");
      assert.ok((await runsOf(fx, "03")).some((run) => run.runId === approved.runId && run.brief.phase === "approve"));
      assert.deepEqual(driven, [["verify", "03"]], `the loop ran verify on 03: ${JSON.stringify(state.act)}`);
    }),
  },
  {
    name: "2026-12-21 — aof work approve answers the question the loop is waiting on, and the loop runs verify",
    run: () => withFixture({ codeReview: null }, async (fx) => {
      await reviewedMilestone(fx, [step("refine"), step("build"), model("approve", DROPS_TABLE), step("verify")]);
      let answered = null;
      fx.ctx.askWait = askWait(fx, { onWait: async () => { answered = await aof.invoke("work:approve", { ref: "03" }, fx.ctx); } });
      const driven = [];
      const registry = codeReviewRegistry(fx, { overrides: { "work:drive-verify": milestoneVerify(fx, driven) } });
      await runLoop(fx, registry);
      const [run] = await approveRuns(fx);
      assert.equal(answered.runId, run.runId, "the verb answered the loop's own approval run");
      assert.equal(run.asks.at(-1).answer, "Approve");
      assert.deepEqual(driven, [["verify", "03"]]);
    }),
  },
  {
    name: "2026-12-21 — a story with no plan runs the security review its milestone's plan requires",
    run: () => withFixture({ codeReview: null }, async (fx) => {
      await milestonePlan(fx, [step("refine"), step("build"), SECURITY, step("verify")]);
      const registry = codeReviewRegistry(fx, { reviews: [[]] });
      await runLoop(fx, registry);
      assert.deepEqual(registry.of("work:drive-review").map(lensOf), ["security"], "the story's build is security-reviewed");
      const [run] = await reviewRuns(fx);
      assert.equal(run.brief.reviewResult.lens, "security");
    }),
  },
  // ---- task 02 · an approval waits for a person ------------------------------------------------------------
  {
    name: `${T02} E6 — the loop asks "Approve verify for 229?" with the plan's reason and its two options, and parks`,
    run: () => withFixture({ codeReview: null }, async (fx) => {
      await reviewedMilestone(fx, [step("refine"), step("build"), model("approve", DROPS_TABLE), step("verify")]);
      fx.ctx.askWait = askWait(fx);
      const registry = codeReviewRegistry(fx);
      const { state, lines } = await runLoop(fx, registry);
      assert.equal(state.act.stop, "session-needs-input", "the run parks on the question");
      const [run] = await approveRuns(fx);
      assert.equal(run.state, "running", "the approval's run waits");
      assert.deepEqual(run.brief.approve, { before: "verify", reason: DROPS_TABLE });
      const ask = await readAsk(fx.asksDir, run.runId);
      assert.match(ask.question, /^Approve verify for 03\?/u);
      assert.match(ask.question, /the migration drops a table/u, "with the plan's reason");
      assert.deepEqual(ask.choices, ["Approve", "Reject"]);
      assert.match(lines.join("\n"), /aof work answer 03 /u, "the halt prints the answer line");
      assert.deepEqual(registry.of("work:drive-verify"), [], "no verify session starts");
    }),
  },
  {
    name: `${T02} E7 — Approve, given with aof work answer, is recorded with who and when, and the loop runs verify`,
    run: () => withFixture({ codeReview: null }, async (fx) => {
      await reviewedMilestone(fx, [step("refine"), step("build"), model("approve", DROPS_TABLE), step("verify")]);
      fx.ctx.askWait = askWait(fx, { onWait: () => answer(fx, "03", "Approve") });
      const driven = [];
      const registry = codeReviewRegistry(fx, { overrides: { "work:drive-verify": milestoneVerify(fx, driven) } });
      const { state } = await runLoop(fx, registry);
      const [run] = await approveRuns(fx);
      const answered = run.asks.at(-1);
      assert.equal(answered.answer, "Approve");
      assert.equal(typeof answered.answeredAt, "string", "when");
      assert.ok(typeof answered.by === "string" && answered.by.length > 0, `who answered is named: ${JSON.stringify(answered)}`);
      assert.equal(run.state, "done");
      assert.deepEqual(driven, [["verify", "03"]], `the loop ran verify on 03: ${JSON.stringify(state.act)}`);
    }),
  },
  {
    name: `${T02} E8 — Reject halts the item as approval-refused, naming it and the step, and verify does not run`,
    run: () => withFixture({ codeReview: null }, async (fx) => {
      await reviewedMilestone(fx, [step("refine"), step("build"), model("approve", DROPS_TABLE), step("verify")]);
      fx.ctx.askWait = askWait(fx, { onWait: () => answer(fx, "03", "Reject") });
      const registry = codeReviewRegistry(fx);
      const { state, lines } = await runLoop(fx, registry);
      assert.equal(state.act.stop, "approval-refused");
      assert.equal(state.act.ref, "03");
      assert.match(lines.at(-1), /step=verify/u, "the halt names the step");
      assert.deepEqual(registry.of("work:drive-verify"), [], "verify does not run");
    }),
  },
  {
    name: `${T02} E9 — under --autonomous the approval is still put to the operator, and no session decides it`,
    run: () => withFixture({ codeReview: null }, async (fx) => {
      await reviewedMilestone(fx, [step("refine"), step("build"), model("approve", DROPS_TABLE), step("verify")]);
      fx.ctx.askWait = askWait(fx);
      const registry = codeReviewRegistry(fx);
      const { state } = await runLoop(fx, registry, { autonomous: true });
      const [run] = await approveRuns(fx);
      const ask = await readAsk(fx.asksDir, run.runId);
      assert.match(ask.question, /^Approve verify for 03\?/u, "the same ask is posted");
      assert.equal(run.state, "running", "and the run parks on it");
      assert.equal(run.asks.at(-1).answer, null, "unanswered");
      assert.deepEqual(registry.calls.filter((call) => call.ref === "03"), [], `no session was driven on 03: ${JSON.stringify(registry.calls)}`);
      assert.notEqual(state.act.stop, "approval-refused");
    }),
  },
  {
    name: `${T02} — an approval placed before an irreversible build waits before any build`,
    run: () => withFixture({ codeReview: null }, async (fx) => {
      await storyPlan(fx, [step("refine"), model("approve", "the build rewrites the shared schema", { before: "build" }), step("build", { irreversible: true }), step("verify")]);
      fx.ctx.askWait = askWait(fx);
      const registry = codeReviewRegistry(fx);
      const { state } = await runLoop(fx, registry);
      assert.equal(state.act.stop, "session-needs-input");
      const [run] = await approveRuns(fx, STORY);
      assert.match((await readAsk(fx.asksDir, run.runId)).question, /^Approve build for 03\/01\?/u);
      assert.deepEqual(registry.of("work:drive-build"), [], "no build session starts");
    }),
  },
  {
    // Review close (229/08): an approval may stand before the benchmark too; it is asked before the command runs.
    name: `${T02} — an approval placed before the benchmark is asked before the benchmark runs`,
    run: () => withFixture({ codeReview: null }, async (fx) => {
      fx.workspace.config.work.benchmark = BENCH;
      await benchScript(fx, 0);
      await reviewedMilestone(fx, [step("refine"), step("build"), model("approve", "the benchmark loads production data", { before: "benchmark" }), BENCHMARK, step("verify")]);
      fx.ctx.askWait = askWait(fx);
      const { state } = await runLoop(fx, codeReviewRegistry(fx));
      assert.equal(state.act.stop, "session-needs-input");
      const [run] = await approveRuns(fx);
      assert.match((await readAsk(fx.asksDir, run.runId)).question, /^Approve benchmark for 03\?/u);
      assert.deepEqual(await benchRan(fx), [], "the benchmark waits for the approval");
    }),
  },
  {
    name: `${T02} — the approval is listed by aof work questions, with its reason and the answer line`,
    run: () => withFixture({ codeReview: null }, async (fx) => {
      await reviewedMilestone(fx, [step("refine"), step("build"), model("approve", DROPS_TABLE), step("verify")]);
      fx.ctx.askWait = askWait(fx);
      await runLoop(fx, codeReviewRegistry(fx));
      const listed = await aof.invoke("work:questions", {}, fx.ctx);
      const text = JSON.stringify(listed);
      assert.match(text, /Approve verify for 03\?/u, `the approval for 03 is listed: ${text}`);
      assert.match(text, /the migration drops a table/u, "with its reason");
      assert.match(text, /aof work answer 03/u, "and the line that replies to it");
    }),
  },
];
