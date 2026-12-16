import { defaultApplication as aof } from "aof/default-application";
// Traceability wiring for milestone 229 / story 02 — wiki/work/229_milestone_work-execute-front-door/
// stories/02_story_the-loop-runs-the-plan/tasks/:
//   00_the-loop-takes-its-steps-from-the-plan.feature  (R1, E1-E4, the default plan per type)
//   01_a-step-runs-on-its-own-model-and-budget.feature (R2, E5-E7, precedence, the probe)
//
// The loop takes each next step from the item's plan (`planSteps`, plan-steps.mjs), and an item with no
// plan runs its default plan, which is today's loop (229/ADR-003). Driven through the real loop body
// and the real run store, with the phase drivers as the doubles 222/02's fixture supplies.
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { STORY, addStory, codeReviewFixture, codeReviewRegistry, runLoop } from "../../support/loop/code-review-fixture.mjs";
import { fakeStopSource } from "../loop-command-probe.test.mjs";
import { createPlanFacts } from "../../../packages/work-loop/src/plan-steps.mjs";
import { codeReviewFor } from "../../../packages/work-loop/src/engine.mjs";

const loopCommand = aof.getCommand("work:loop");
const step = (name, extra = {}) => ({ step: name, required: true, source: "default", reason: null, budget: { attempts: 3 }, ...extra });
const signal = (name, extra = {}) => step(name, { source: "signal", reason: "work.agents.codeReview is set", ...extra });

async function writePlan(dir, item, type, steps, assessed = {}) {
  await mkdir(path.join(dir, "execution"), { recursive: true });
  const plan = { schema: 1, item, type, assessed: { at: "2026-12-12T00:00:00.000Z", stage: "refined", judgement: "done", ...assessed }, range: null, steps };
  await writeFile(path.join(dir, "execution", "plan.json"), `${JSON.stringify(plan, null, 2)}\n`, "utf8");
}
const storyPlan = (fx, steps) => writePlan(fx.storyDir, STORY, "story", steps);

async function withFixture(options, body) {
  const fx = await codeReviewFixture(options);
  try {
    return await body(fx);
  } finally {
    await fx.cleanup();
  }
}

// A top-level item beside the fixture's milestone: a chore, a spike or a uat session.
async function addDriver(fx, { number, type, status = "not-started" }) {
  const dir = path.join(fx.workDir, `${number}_${type}_d${number}`);
  await mkdir(dir, { recursive: true });
  const doc = type === "uat" ? "SESSION.md" : type === "spike" ? "SPIKE.md" : "CHORE.md";
  await writeFile(path.join(dir, doc), `---\ntype: ${type}\nnumber: ${number}\nslug: d${number}\ntitle: "${type} ${number}"\nstatus: ${status}\nschema: 1\n---\n# ${number}\n`, "utf8");
  return dir;
}

async function plantBuildRun(dir, ref) {
  await mkdir(path.join(dir, "runs"), { recursive: true });
  const at = "2026-12-12T00:00:00.000Z";
  const record = { runId: "20261212T000000000Z-0000", itemRef: ref, state: "done", attempt: 1, outcome: "done", sessionId: null, brief: { loop: { loopRunId: "earlier", phase: "build" } }, createdAt: at, updatedAt: at, failureReason: null, heartbeatAt: at, retryOf: null, reclaimedAt: null, node: null, resumeAfter: null, spend: null, asks: [] };
  await writeFile(path.join(dir, "runs", `${record.runId}.json`), JSON.stringify(record, null, 2), "utf8");
}

const probe = (fx, scope, input = {}) => loopCommand.run({ scope, ...input }, fx.ctx);
const STEP_OF = { refine: "refine", build: "build", verify: "verify" };
const nextStep = (state) => (state.act?.act === "drive" ? STEP_OF[state.act.phase] : state.act?.act);

const T00 = "229/02 task00";
const T01 = "229/02 task01";

async function milestone(fx, ref, delivery, steps) {
  const dir = path.join(fx.workDir, `${ref}_milestone_export`);
  await mkdir(dir, { recursive: true });
  const spec = path.join(dir, "SPEC.md");
  const text = `---\ntype: milestone\nnumber: ${ref}\nslug: export\ntitle: Export\nstatus: in-progress\ncreated: 2026-12-12\nupdated: 2026-12-12\nschema: 1\ndelivery: ${delivery}\n---\n# Export\n\n## Acceptance\n- [page] agent | Export the current page.\n`;
  await writeFile(spec, text);
  if (!steps) return;
  await writePlan(dir, ref, "milestone", steps, { delivery });
  await aof.invoke("work:assess", { ref }, fx.ctx);
  return {
    "work:drive-verify": async input => {
      assert.equal(input.ref, ref);
      await writeFile(spec, text.replace("status: in-progress", "status: done"));
      return { outcome: "done", sessionId: "verifier" };
    },
  };
}

export const loopRunsThePlanTests = [
  {
    name: "236/03 E1-E2 • preview offers an unplanned spec for build and an empty ACD owner for refine",
    run: () => withFixture({ codeReview: null }, async fx => {
      await milestone(fx, "12", "spec");
      await milestone(fx, "13", "acceptance-criteria");
      assert.deepEqual((await probe(fx, "12-13")).act, { act: "drive", ref: "12", phase: "build" });
      assert.equal(nextStep(await probe(fx, "13")), "refine");
    }),
  },
  ...[false, true].map(autonomous => ({
    name: `236/03 E1 • build and verify the same spec owner (autonomous=${autonomous})`,
    run: () => withFixture({ codeReview: null }, async fx => {
      if (autonomous) fx.workspace.config.work.loop.concurrency = "refine_first";
      const overrides = await milestone(fx, "12", "spec", [step("build"), step("verify")]);
      const visits = [];
      const registry = codeReviewRegistry(fx, { overrides, onInvoke: id => visits.push(id) });
      const { state } = await runLoop(fx, registry, { scope: "12", autonomous });
      assert.deepEqual(state.driven.map(row => [row.ref, row.phase]), [["12", "build"], ["12", "verify"]], JSON.stringify(state.act));
      assert.ok(visits.includes("work:validate") && visits.includes("work:doctor"));
      assert.deepEqual(registry.statuses, []);
    }),
  })),
  {
    name: "236/03 E3 • a reviewed spec held at the checkpoint resumes with verification on its owner",
    run: () => withFixture({ codeReview: null }, async fx => {
      const overrides = await milestone(fx, "14", "spec", [step("build"), signal("code-review"), signal("security-review"), step("verify")]);
      const registry = codeReviewRegistry(fx, { overrides });
      const first = await runLoop(fx, registry, { scope: "14", holdVerify: true });
      assert.deepEqual(first.state.act, { act: "done", ref: "14" });
      assert.equal(first.state.driven.some(row => row.phase === "verify"), false);
      assert.deepEqual(registry.of("work:drive-review").map(call => [call.ref, call.review.lens ?? "code"]), [["14", "code"], ["14", "security"]]);
      assert.deepEqual(registry.statuses, [], "a direct owner never moves a child into review");
      const resumed = await runLoop(fx, registry, { scope: "14", resume: true });
      assert.deepEqual(resumed.state.driven.map(row => [row.ref, row.phase]), [["14", "verify"]]);
    }),
  },
  {
    name: "236/03 E3 • stopping after the build keeps the outstanding review on resume",
    run: () => withFixture({ codeReview: null }, async fx => {
      const overrides = await milestone(fx, "14", "spec", [step("build"), signal("code-review"), step("verify")]);
      const source = fakeStopSource();
      fx.ctx.stopSource = source;
      const stopped = await runLoop(fx, codeReviewRegistry(fx, {
        overrides, onContinue: () => source.raise(1, "SIGINT"),
      }), { scope: "14", autonomous: true });
      assert.equal(stopped.state.act.stop, "operator-interrupt");
      assert.deepEqual(stopped.state.driven.map(row => row.phase), ["build"]);
      fx.ctx.stopSource = fakeStopSource();
      const checks = [];
      const registry = codeReviewRegistry(fx, { overrides, onInvoke: (id, args) => {
        if (id === "work:grade" && args.run) checks.push(args.ref);
      } });
      const resumed = await runLoop(fx, registry, { scope: "14", resume: true });
      assert.deepEqual(resumed.state.driven.map(row => [row.ref, row.phase]), [["14", "review"], ["14", "verify"]]);
      assert.deepEqual(checks, ["14"]);
    }),
  },
  {
    name: "236/03 • a changed contract stops a direct build before verify",
    run: () => withFixture({ codeReview: null }, async fx => {
      const overrides = await milestone(fx, "12", "spec", [step("build"), step("verify")]);
      const spec = path.join(fx.workDir, "12_milestone_export", "SPEC.md");
      const registry = codeReviewRegistry(fx, { overrides, onContinue: async () => {
        await writeFile(spec, (await readFile(spec, "utf8")).replace("the current page", "all pages"));
      } });
      await assert.rejects(runLoop(fx, registry, { scope: "12" }), { code: "plan-changed" });
      assert.equal(registry.of("work:drive-build").length, 1);
    }),
  },
  // ---- task 00 · the loop takes its steps from the plan -------------------------------------
  {
    name: `${T00} E1 — an item with no plan runs exactly today's loop`,
    run: () => withFixture({ codeReview: null }, async (fx) => {
      const state = await probe(fx, "03");
      assert.deepEqual(state.act, { act: "drive", ref: STORY, phase: "build" }, "today's act for a ready story with tasks");
      assert.equal("codeReview" in state, false, "no code review is declared where none was configured");
      assert.deepEqual(Object.keys(state), ["scope", "level", "cap", "loopRunId", "state", "next", "act", "stops", "resumable", "driven", "refine", "sessions"], "the probe's keys are today's");
    }),
  },
  {
    name: `${T00} E2 — a plan's code-review step turns code review on`,
    run: () => withFixture({ codeReview: null }, async (fx) => {
      await storyPlan(fx, [step("refine"), step("build"), signal("code-review"), step("verify")]);
      const registry = codeReviewRegistry(fx, { reviews: [[]] });
      const { state } = await runLoop(fx, registry);
      const review = registry.of("work:drive-review");
      assert.equal(review.length, 1, "an independent code-review session ran");
      assert.equal(review[0].status, "in-progress", "before the story reached in-review");
      assert.deepEqual(state.codeReview, { on: true, source: "plan" }, "the declaration records code review on, with the plan as its source");
    }),
  },
  {
    name: `${T00} E3 — --no-code-review takes the step out for this run`,
    run: () => withFixture({ codeReview: null }, async (fx) => {
      await storyPlan(fx, [step("refine"), step("build"), signal("code-review"), step("verify")]);
      const registry = codeReviewRegistry(fx);
      const { state } = await runLoop(fx, registry, { noCodeReview: true });
      assert.equal(registry.of("work:drive-review").length, 0, "no code-review session starts");
      assert.deepEqual(state.codeReview, { on: false, source: "flag" }, "the declaration records code review off by --no-code-review");
    }),
  },
  {
    // Review close (229/02): the step goes WITH its own choices — a plan's review model is not a flag the
    // operator gave, so it neither conflicts with --no-code-review nor survives it.
    name: `${T00} E3 — --no-code-review takes the step out even when the step carries a model`,
    run: () => withFixture({ codeReview: null }, async (fx) => {
      await storyPlan(fx, [step("refine"), step("build"), signal("code-review", { model: "opus" }), step("verify")]);
      const registry = codeReviewRegistry(fx);
      const { state } = await runLoop(fx, registry, { noCodeReview: true });
      assert.equal(registry.of("work:drive-review").length, 0, "no code-review session starts");
      assert.deepEqual(state.codeReview, { on: false, source: "flag" }, "the declaration records code review off by --no-code-review");
    }),
  },
  {
    // Review close (229/02): code review is per item. A plan's step reviews its own story and never the
    // story beside it, which has no plan.
    name: `${T00} E2 — a plan's code-review step reviews its own story only`,
    run: () => withFixture({ codeReview: null }, async (fx) => {
      const other = await addStory(fx);
      await storyPlan(fx, [step("refine"), step("build"), signal("code-review"), step("verify")]);
      const registry = codeReviewRegistry(fx, { reviews: [[]] });
      await runLoop(fx, registry);
      assert.ok(registry.of("work:drive-build").some((call) => call.ref === other.ref), `the other story was built: ${JSON.stringify(registry.calls.map((call) => [call.id, call.ref]))}`);
      assert.deepEqual(registry.of("work:drive-review").map((call) => call.ref), [STORY], "only the story whose plan holds the step is reviewed");
    }),
  },
  {
    name: `${T00} E4 — a chore runs its build and verify steps`,
    run: () => withFixture({ codeReview: null }, async (fx) => {
      const dir = await addDriver(fx, { number: "04", type: "chore" });
      await writePlan(dir, "04", "chore", [step("build"), step("verify")]);
      const driven = [];
      const registry = codeReviewRegistry(fx, {
        overrides: {
          "work:drive-build": async (input) => { driven.push(["build", input.ref]); return { outcome: "done", sessionId: "maker" }; },
          "work:drive-verify": async (input, seam) => {
            driven.push(["verify", input.ref]);
            await aof.invoke("work:status", { ref: input.ref, status: "done" }, fx.ctx);
            return { outcome: "done", sessionId: "verifier" };
          },
        },
      });
      const { state } = await runLoop(fx, registry, { scope: "04" });
      assert.deepEqual(driven, [["build", "04"], ["verify", "04"]], `build on the chore, then verify on the chore: ${JSON.stringify(state.act)}`);
      assert.notEqual(state.act?.stop, "unmapped-item-type");
    }),
  },
  {
    // Review close (229/02): code review belongs to a story; a setting that reviews every story never
    // reviews a chore the plan builds on the item itself.
    name: `${T00} E4 — a chore is never code-reviewed, even with work.agents.codeReview set`,
    run: () => withFixture({ codeReview: {} }, async (fx) => {
      const dir = await addDriver(fx, { number: "04", type: "chore" });
      await writePlan(dir, "04", "chore", [step("build"), step("verify")]);
      const registry = codeReviewRegistry(fx, {
        overrides: {
          "work:drive-build": async () => ({ outcome: "done", sessionId: "maker" }),
          "work:drive-verify": async (input) => {
            await aof.invoke("work:status", { ref: input.ref, status: "done" }, fx.ctx);
            return { outcome: "done", sessionId: "verifier" };
          },
        },
      });
      await runLoop(fx, registry, { scope: "04" });
      assert.equal(registry.of("work:drive-review").length, 0, "no code-review session on a chore");
    }),
  },
  ...[
    ["milestone with no stories", "refine", async (fx) => { await mkdir(path.join(fx.workDir, "05_milestone_empty"), { recursive: true }); await writeFile(path.join(fx.workDir, "05_milestone_empty", "SPEC.md"), "---\ntype: milestone\nnumber: 05\nslug: empty\ntitle: empty\nstatus: in-progress\nschema: 1\n---\n# 05\n", "utf8"); return "05"; }],
    ["story with no tasks", "refine", async () => "03", { tasks: false }],
    ["story with tasks, not started", "build", async () => "03"],
    ["spike, not started", "build", async (fx) => { await addDriver(fx, { number: "07", type: "spike" }); return "07"; }],
    ["chore, built and in-progress", "verify", async (fx) => { const dir = await addDriver(fx, { number: "08", type: "chore", status: "in-progress" }); await plantBuildRun(dir, "08"); return "08"; }],
  ].map(([type, first, plant, options = {}]) => ({
    name: `${T00} outline — the default plan of each type, with no plan.json: ${type}`,
    run: () => withFixture({ codeReview: null, ...options }, async (fx) => {
      const scope = await plant(fx);
      assert.equal(nextStep(await probe(fx, scope)), first);
    }),
  })),
  {
    name: `${T00} — a plan without refine does not refine a story that has tasks`,
    run: () => withFixture({ codeReview: null }, async (fx) => {
      await storyPlan(fx, [step("build"), step("verify")]);
      assert.equal(nextStep(await probe(fx, "03")), "build");
    }),
  },
  {
    // Review close (229/02): a hand-broken plan is controls check's to name; the loop runs the default plan
    // rather than half of a broken one.
    name: `${T00} — a plan that is not a valid plan runs the default plan`,
    run: () => withFixture({ codeReview: null, tasks: false }, async (fx) => {
      await storyPlan(fx, [step("build"), step("verify")]);
      assert.equal(nextStep(await probe(fx, "03")), "build", "a valid plan without refine builds");
      await storyPlan(fx, [step("bild"), step("verify")]);
      assert.equal(nextStep(await probe(fx, "03")), "refine", "an unknown step: the default plan refines");
    }),
  },
  {
    name: `${T00} — a uat session still halts at its human gate`,
    run: () => withFixture({ codeReview: null }, async (fx) => {
      const dir = await addDriver(fx, { number: "09", type: "uat", status: "in-progress" });
      await writePlan(dir, "09", "uat", [step("verify")]);
      const { state } = await runLoop(fx, codeReviewRegistry(fx), { scope: "09" });
      assert.equal(state.act?.stop, "uat-gate");
    }),
  },

  // ---- task 01 · a step runs on its own model and budget --------------------------------------
  {
    name: `${T01} E5 — a step's model beats --model for that step only`,
    run: () => withFixture({ codeReview: null }, async (fx) => {
      await storyPlan(fx, [step("refine"), step("build"), signal("code-review", { model: "opus" }), step("verify")]);
      const built = [];
      const registry = codeReviewRegistry(fx, { reviews: [[]], onContinue: (ctx) => { built.push(ctx.loopDrive.model ?? null); } });
      await runLoop(fx, registry, { model: ["sonnet"] });
      assert.deepEqual(built, ["sonnet"], "the build session ran on sonnet");
      assert.equal(registry.of("work:drive-review")[0]?.model, "opus", "the code-review session ran on opus");
    }),
  },
  {
    // Review close (229/02): a plan's choice is the plan's, so a review it turns on is recorded as the plan's.
    name: `${T01} E5 — a step that carries a model records code review on from the plan, not a flag`,
    run: () => withFixture({ codeReview: null }, async (fx) => {
      await storyPlan(fx, [step("refine"), step("build"), signal("code-review", { model: "opus" }), step("verify")]);
      const state = await probe(fx, "03");
      assert.deepEqual(state.codeReview, { on: true, source: "plan" });
    }),
  },
  {
    name: `${T01} E6 — a step's budget is its drive ceiling`,
    run: () => withFixture({ codeReview: null }, async (fx) => {
      await storyPlan(fx, [step("refine"), step("build", { budget: { attempts: 1 } }), step("verify")]);
      const registry = codeReviewRegistry(fx, { continues: [{ outcome: "failed", failureReason: "timeout" }] });
      const { state } = await runLoop(fx, registry);
      assert.equal(registry.of("work:drive-build").length, 1, "one drive");
      assert.equal(state.act?.stop, "cap-exhausted");
      assert.deepEqual(registry.calls.map((call) => call.id), ["work:drive-build"], `halted for build, with nothing else driven: ${JSON.stringify(state.act)}`);
    }),
  },
  {
    // voice-vox-web 406 (2026-12-16) — the halt names `--cap`, so `--cap` must move the ceiling.
    name: `${T01} E6 — an explicit --cap lifts a step's budget, as it lifts the run's attempts`,
    run: () => withFixture({ codeReview: null }, async (fx) => {
      await storyPlan(fx, [step("refine"), step("build", { budget: { attempts: 1 } }), step("verify")]);
      const registry = codeReviewRegistry(fx, { continues: [{ outcome: "failed", failureReason: "timeout" }] });
      await runLoop(fx, registry, { cap: 3 });
      assert.ok(registry.of("work:drive-build").length >= 2, `the build is driven past its budget of 1: ${registry.of("work:drive-build").length}`);
    }),
  },
  {
    name: `${T01} E7 — a resumed loop keeps the overrides it started with`,
    run: () => withFixture({ codeReview: null }, async (fx) => {
      await storyPlan(fx, [step("refine"), step("build"), signal("code-review", { model: "opus" }), step("verify")]);
      const dying = codeReviewRegistry(fx, { onInvoke: (id) => { if (id === "work:drive-review") throw Object.assign(new Error("the process died after build"), { code: "test-death" }); } });
      await assert.rejects(runLoop(fx, dying), (error) => error.code === "test-death");
      const plan = path.join(fx.storyDir, "execution", "plan.json");
      await writeFile(plan, (await readFile(plan, "utf8")).replace('"model": "opus"', '"model": "haiku"'), "utf8");
      const resumed = codeReviewRegistry(fx, { reviews: [[]] });
      const { state } = await runLoop(fx, resumed, { resume: true, reclaim: true });
      assert.equal(resumed.of("work:drive-review")[0]?.model, "opus", `the code-review session runs on opus: ${JSON.stringify({ act: state.act, calls: resumed.calls.map((call) => [call.id, call.model ?? null]) })}`);
    }),
  },
  ...[
    ["the step carries opus", "opus", ["code-review=sonnet"], "opus"],
    ["the step carries no model, the flag says sonnet", undefined, ["code-review=sonnet"], "sonnet"],
    ["the step carries no model and no flag is given", undefined, undefined, "haiku"],
  ].map(([row, planModel, flag, expected]) => ({
    name: `${T01} outline — precedence for one step's model: ${row}`,
    run: () => withFixture({ codeReview: { model: "haiku" } }, async (fx) => {
      await storyPlan(fx, [step("refine"), step("build"), signal("code-review", planModel === undefined ? {} : { model: planModel }), step("verify")]);
      const registry = codeReviewRegistry(fx, { reviews: [[]] });
      await runLoop(fx, registry, flag === undefined ? {} : { model: flag });
      assert.equal(registry.of("work:drive-review")[0]?.model, expected);
    }),
  })),
  {
    name: `${T01} — a step's model that its runtime cannot launch is refused before the run starts`,
    run: () => withFixture({ codeReview: null }, async (fx) => {
      await storyPlan(fx, [step("refine"), step("build"), signal("code-review", { model: "gpt-5", runtime: "claude" }), step("verify")]);
      const registry = codeReviewRegistry(fx);
      await assert.rejects(runLoop(fx, registry), (error) => error.code === "plan-step-runtime-mismatch"
        && /code-review/u.test(error.message) && /gpt-5/u.test(error.message) && /claude/u.test(error.message));
      assert.equal(registry.calls.length, 0, "no session starts");
    }),
  },
  {
    // Review close (229/02): across a scope, the first plan in stream order that gives a step a choice wins
    // that step whole; a later plan's choices never blend into it.
    name: `${T01} — the first plan that gives a step a choice wins it whole, and two plans never blend`,
    run: async () => {
      const plans = {
        a: { schema: 1, item: "03/01", type: "story", assessed: null, range: null, steps: [step("build"), signal("code-review", { model: "opus" }), step("verify")] },
        b: { schema: 1, item: "03/02", type: "story", assessed: null, range: null, steps: [step("build", { model: "haiku" }), signal("code-review", { effort: "low" }), step("verify")] },
      };
      const facts = createPlanFacts({ readPlan: async (dir) => ({ plan: plans[dir] }) });
      const run = await facts.forRun([{ dir: "a" }, { dir: "b" }], {});
      assert.deepEqual(run.steps.map((entry) => [entry.step, entry.item, entry.model ?? null, entry.effort ?? null]), [["code-review", "03/01", "opus", null], ["build", "03/02", "haiku", null]]);
      assert.equal(run.codeReview, true);
      const off = await facts.forRun([{ dir: "a" }, { dir: "b" }], { noCodeReview: true });
      assert.deepEqual(off.steps.map((entry) => entry.step), ["build"], "--no-code-review takes the step out, choices and all");
      assert.equal(off.codeReview, false);
    },
  },
  {
    name: `${T01} — code review for one item: a plan reviews its own story, a flag or setting every story, never a chore`,
    run: () => {
      const byPlan = { codeReview: { on: true, source: "plan" } };
      const bySettings = { codeReview: { on: true, source: "settings" } };
      assert.equal(codeReviewFor(byPlan, { type: "story", steps: ["build", "code-review", "verify"] }), true);
      assert.equal(codeReviewFor(byPlan, { type: "story" }), false, "a story with no plan is not reviewed for its neighbour's");
      assert.equal(codeReviewFor(bySettings, { type: "story", steps: ["build", "verify"] }), true, "a setting adds the step for the run");
      assert.equal(codeReviewFor(bySettings, { type: "chore", steps: ["build", "verify"] }), false);
      assert.equal(codeReviewFor({ codeReview: { on: false, source: "flag" } }, { type: "story", steps: ["code-review"] }), false);
    },
  },
  {
    name: `${T01} — --dry-run shows each step with its model`,
    run: () => withFixture({ codeReview: null }, async (fx) => {
      await storyPlan(fx, [step("refine"), step("build"), signal("code-review", { model: "opus" }), step("verify")]);
      const state = await probe(fx, "03");
      assert.equal(state.sessions?.review?.model, "opus", "the probe lists code-review with opus beside it");
      assert.match(loopCommand.cli.render(state), /opus/u);
    }),
  },
];
