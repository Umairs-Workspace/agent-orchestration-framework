import { defaultApplication as aof } from "aof/default-application";
// Traceability wiring for milestone 229 / story 05 — wiki/work/229_milestone_work-execute-front-door/
// stories/05_story_one-way-to-stop-and-resume/tasks/:
//   00_aof-work-stop-drains-then-cancels.feature              (R1, E1-E4, the range, the help)
//   01_aof-work-resume-picks-up-whatever-was-started.feature  (R2, E5-E9, resume-running, resume-not-started)
//   02_the-loop-keeps-only-what-runs-one-item.feature         (R3, E10, the switches, the loop's help)
//   03_run-retry-is-the-one-run-lineage-command.feature       (R4, E12, E13, the flags)
// The supervisor's argv (task 02 E11 and its two siblings) and E14's hand-off text are traced in the declarations
// and questions suites; the prompts' re-entry outline in the prompt suites.
//
// Work has one lifecycle family (229/ADR-006): `aof work stop` and `aof work resume` stop and resume whatever was
// started, and `aof work run-retry` re-creates a run's lineage. Driven through the real verbs, the real loop body
// and the real run store; the sessions are 222/02's scripted registry.
import assert from "node:assert/strict";
import { archiveGuidance, archiveProject } from "../../support/archive-guidance.mjs";
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnCliSync } from "../../support/cli-spawn.mjs";
import { codeReviewFixture, codeReviewRegistry, runLoop } from "../../support/loop/code-review-fixture.mjs";

const stop = aof.getCommand("work:stop");
const resume = aof.getCommand("work:resume");
const runRetry = aof.getCommand("work:run-retry");
const runs = aof.execution.runs;
const CLI = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "packages", "core", "bin", "aof.mjs");
const cli = (...args) => spawnCliSync(process.execPath, [CLI, ...args], { encoding: "utf8" });
const T00 = "229/05 task00";
const T01 = "229/05 task01";
const T02 = "229/05 task02";
const T03 = "229/05 task03";

async function withFixture(body) {
  const fx = await codeReviewFixture({ codeReview: null });
  fx.workspace.config.name = "fixture";
  try {
    return await body(fx);
  } finally {
    await fx.cleanup();
  }
}

async function addDriver(fx, { number, type = "milestone", status = "in-progress" }) {
  const dir = path.join(fx.workDir, `${number}_${type}_d${number}`);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, type === "chore" ? "CHORE.md" : "SPEC.md"), `---\ntype: ${type}\nnumber: ${number}\nslug: d${number}\ntitle: "${type} ${number}"\nstatus: ${status}\nschema: 1\ndepends: []\n---\n# ${number}\n`, "utf8");
  return { ref: number, type, dir };
}

const withCtx = (fx, registry) => ({ ...fx.ctx, invokeRegistered: registry, report: () => {} });

// The fixture's milestone `03` started by a real loop and stopped during its first build session: a declared start,
// halted as stopped, with work left to do.
async function haltedStart(fx, input = {}) {
  const registry = codeReviewRegistry(fx, { onContinue: async (ctx, calls) => { if (calls.length === 1) await stop.run({ ref: "03" }, { ...ctx, invokeRegistered: undefined }); } });
  const { state } = await runLoop(fx, registry, input);
  assert.equal(state.act.act, "halt", `the start halted: ${JSON.stringify(state.act)}`);
  return state;
}

// A second declared start, live, on `ref`: a running run carrying a copy of `03`'s declaration with its own scope.
async function liveStartOn(fx, item, from = "03") {
  const story = (await runs.readRuns({ ref: "03/01", type: "story", dir: fx.storyDir })).find((run) => run?.brief?.loop?.scope === from);
  const loop = { ...story.brief.loop, scope: item.ref, loopRunId: `00000000-0000-4000-8000-0000000000${item.ref}` };
  return await runs.startRun(item, { brief: { loop } });
}

export const workStopResumeTests = [
  {
    name: "232/02 E3 · A stopped start previews the current evidence on its story and keeps the claim on resume",
    run: () => withFixture(async fx => {
      await haltedStart(fx);
      const story = path.join(fx.storyDir, "STORY.md");
      await writeFile(story, (await readFile(story, "utf8")).replace("title: Ready",
        "title: Replace archive connector\nareas: [src/archive]"));
      const ctx = withCtx(fx, codeReviewRegistry(fx, {}));
      await archiveProject(async archive => {
        const revision = await archive.approve();
        await cp(archive.file(".aof/guardrails"), path.join(fx.projectRoot, ".aof/guardrails"), { recursive: true });
        await cp(archive.file("work/01_milestone_archive"), path.join(fx.workDir, "01_milestone_archive"), { recursive: true });
        const preview = () => resume.run({ ref: "03", dryRun: true }, ctx);
        const before = await preview();
        assert.equal(before.guidanceEvidence[0].item, "03/01");
        assert.match(resume.cli.render(before), /Missing independent evidence/);
        await writeFile(path.join(fx.projectRoot, "peer.json"), JSON.stringify({
          lesson: "01/R1", revision, claim: archiveGuidance.claim, kind: "observed-interaction", source: "peer exchange 92",
        }));
        await aof.invoke("guardrail", { action: "evidence", source: "03/01", phase: "build", input: "peer.json" }, fx.ctx);
        assert.match(resume.cli.render(await preview()), /review required.*peer exchange 92/);
        const result = await resume.run({ ref: "03" }, ctx);
        assert.equal(result.guidanceEvidence[0].claim, archiveGuidance.claim);
        assert.match(resume.cli.render(result), /peer exchange 92/);
      });
    }),
  },
  {
    name: "236/03 E4 E6 · resume previews policy, refines the same stopped owner and refuses an active downgrade",
    run: () => withFixture(async fx => {
      const { dir } = await addDriver(fx, { number: "12" });
      const spec = path.join(dir, "SPEC.md");
      const text = (await readFile(spec, "utf8")).replace("schema: 1", "schema: 1\ndelivery: spec");
      await writeFile(spec, text + "\n## Acceptance\n- [page] agent | Export the page.\n");
      const registry = codeReviewRegistry(fx, {
        onContinue: async ctx => { await stop.run({ ref: "12" }, { ...ctx, invokeRegistered: undefined }); },
      });
      const ctx = withCtx(fx, registry);
      await aof.invoke("work:start", { ref: "12", autonomous: true }, ctx);
      assert.equal(registry.calls[0].id, "work:drive-build");
      fx.workspace.config.work.deliveryRequirement = "scenarios";
      const preview = await resume.run({ ref: "12", dryRun: true }, ctx);
      assert.match(resume.cli.render(preview), /acceptance-criteria.*Scenario.*refine/);
      assert.match(await readFile(spec, "utf8"), /delivery: spec/);
      assert.equal(registry.calls.length, 1);
      await resume.run({ ref: "12" }, ctx);
      assert.equal(registry.calls[1]?.id, "work:drive-refine");
      assert.equal(registry.calls[1]?.ref, "12");
      await writeFile(spec, text);
      await assert.rejects(resume.run({ ref: "12" }, ctx), { code: "delivery-conflict" });
    }),
  },
  // ---- task 00 · aof work stop drains, then cancels -----------------------------------------------------
  {
    name: `${T00} E1 · a first stop drains: the session in flight runs to its end and the start halts as stopped`,
    run: () => withFixture(async (fx) => {
      let answer = null;
      const registry = codeReviewRegistry(fx, { onContinue: async (ctx) => { answer = await stop.run({ ref: "03" }, { ...ctx, invokeRegistered: undefined }); } });
      const { state } = await runLoop(fx, registry);
      assert.equal(answer.request, "drain");
      assert.equal(registry.of("work:drive-build").length, 1, "the build session in flight ran to its end");
      assert.equal(registry.of("work:drive-verify").length, 0, "and no further session started");
      assert.equal(state.act.stop, "operator-interrupt", "the start halted as stopped");
    }),
  },
  {
    name: `${T00} E2 · a second stop cancels the session in flight`,
    run: () => withFixture(async (fx) => {
      const answers = [];
      const registry = codeReviewRegistry(fx, { onContinue: async (ctx) => {
        answers.push(await stop.run({ ref: "03" }, { ...ctx, invokeRegistered: undefined }));
        answers.push(await stop.run({ ref: "03" }, { ...ctx, invokeRegistered: undefined }));
      } });
      await runLoop(fx, registry);
      assert.deepEqual(answers.map((answer) => answer.request), ["drain", "cancel"], "the second request is the cancel the existing stop settles");
    }),
  },
  {
    name: `${T00} · a stop on a range drains every lane: the members in flight end, and no new member starts`,
    run: () => withFixture(async (fx) => {
      const members = [await addDriver(fx, { number: "04", status: "not-started" }), await addDriver(fx, { number: "05", status: "not-started" }), await addDriver(fx, { number: "06", status: "not-started" })];
      const { writeRangePlan } = await import("@aof/work/plan-store");
      const item = (ref) => ({ id: ref, kind: "item", ref, after: [], source: "assessment", reason: null });
      await writeRangePlan({ workDir: fx.workDir, range: "04-06" }, { schema: 1, item: "04-06", type: "range", assessed: { at: "2026-12-12T00:00:00.000Z", stage: "intake" }, members: ["04", "05", "06"],
        nodes: [item("04"), item("05"), item("06"), { id: "join", kind: "join", after: ["04", "05", "06"], source: "assessment", reason: "the range ends when every branch has" }] });
      const ran = [];
      const runner = async (ref) => {
        if (ran.length === 0) await stop.run({ ref: "04-06" }, fx.ctx);
        ran.push(ref);
        const member = members.find((entry) => entry.ref === ref);
        const file = path.join(member.dir, "SPEC.md");
        const { readFile } = await import("node:fs/promises");
        await writeFile(file, (await readFile(file, "utf8")).replace(/^status:\s*\S+/mu, "status: done"), "utf8");
        return { status: "done" };
      };
      const registry = codeReviewRegistry(fx, { overrides: { "work:dispatch": async () => ({ action: "list", bound: 2, lanes: [] }) } });
      const state = await aof.getCommand("work:start").run({ ref: "04-06" }, { ...withCtx(fx, registry), rangeItemRunner: runner });
      assert.deepEqual([...ran].sort(), ["04", "05"], "both sessions in flight ran to their ends");
      assert.equal(state.act.stop, "operator-interrupt", "and no new item started");
    }),
  },
  ...[
    ["one start, on 03", async (fx) => {
      let answer = null;
      const registry = codeReviewRegistry(fx, { onContinue: async (ctx) => { answer = await stop.run({}, { ...ctx, invokeRegistered: undefined }); } });
      await runLoop(fx, registry);
      assert.equal(answer.scope, "03", "the start on 03 is asked to drain");
      assert.equal(answer.request, "drain");
    }],
    ["E3 · two starts, on 03 and on 04", async (fx) => {
      let error = null;
      const other = await addDriver(fx, { number: "04" });
      const registry = codeReviewRegistry(fx, { onContinue: async (ctx) => {
        await liveStartOn(fx, other);
        error = await stop.run({}, { ...ctx, invokeRegistered: undefined }).then(() => null, (refused) => refused);
      } });
      await runLoop(fx, registry);
      assert.equal(error?.code, "stop-ambiguous");
      assert.match(error.message, /03 and 04/u, "naming both");
    }],
    ["E4 · no start", async (fx) => {
      const answer = await stop.run({}, fx.ctx);
      assert.equal(answer.nothing, true);
      assert.match(stop.cli.render(answer), /nothing to stop/iu);
    }],
  ].map(([label, check]) => ({ name: `${T00} outline · stopping with no ref: ${label}`, run: () => withFixture(check) })),
  {
    name: `${T00} · stop is listed in aof work's help`,
    async run() {
      const result = cli("work", "no-such-verb");
      assert.match(`${result.stdout}${result.stderr}`, /aof work stop \[<ref>\]/u);
    },
  },

  // ---- task 01 · aof work resume picks up whatever was started ------------------------------------------------
  {
    name: `${T01} E5 · a range resumes without re-running a finished member`,
    run: () => withFixture(async (fx) => {
      const members = [await addDriver(fx, { number: "04", status: "not-started" }), await addDriver(fx, { number: "05", status: "not-started" })];
      const { writeRangePlan } = await import("@aof/work/plan-store");
      await writeRangePlan({ workDir: fx.workDir, range: "04-05" }, { schema: 1, item: "04-05", type: "range", assessed: { at: "2026-12-12T00:00:00.000Z", stage: "intake" }, members: ["04", "05"],
        nodes: [{ id: "04", kind: "item", ref: "04", after: [], source: "assessment", reason: null }, { id: "05", kind: "item", ref: "05", after: ["04"], source: "assessment", reason: "05 depends on 04" }] });
      const calls = [];
      let building = true;
      const runner = async (ref, options) => {
        calls.push({ ref, resume: options.resume === true });
        if (ref === "05" && building) return { status: "in-progress", halt: { stop: "operator-interrupt" } };
        const member = members.find((entry) => entry.ref === ref);
        const { readFile } = await import("node:fs/promises");
        const file = path.join(member.dir, "SPEC.md");
        await writeFile(file, (await readFile(file, "utf8")).replace(/^status:\s*\S+/mu, "status: done"), "utf8");
        return { status: "done" };
      };
      const registry = codeReviewRegistry(fx);
      const ctx = { ...withCtx(fx, registry), rangeItemRunner: runner };
      const halted = await aof.getCommand("work:start").run({ ref: "04-05" }, ctx);
      assert.equal(halted.act.stop, "item-not-finished", "halted after 04 was done, while 05 was building");
      building = false;
      const resumed = await resume.run({ ref: "04-05" }, ctx);
      assert.equal(resumed.range.state, "done", "the range's declaration is resumed");
      assert.deepEqual(calls, [{ ref: "04", resume: false }, { ref: "05", resume: false }, { ref: "05", resume: true }], "05 resumes its loop, and 04 is not driven again");
    }),
  },
  {
    name: `${T01} E6 · a stopped item resumes: the stop request is cleared and its loop resumes from its last declaration`,
    run: () => withFixture(async (fx) => {
      const registry = codeReviewRegistry(fx, { onContinue: async (ctx, calls) => { if (calls.length === 1) await stop.run({ ref: "03" }, { ...ctx, invokeRegistered: undefined }); } });
      const { state: stopped } = await runLoop(fx, registry);
      assert.equal(stopped.act.stop, "operator-interrupt");
      const resumed = await resume.run({ ref: "03" }, withCtx(fx, registry));
      assert.notEqual(resumed.act?.stop, "operator-interrupt", `the stop request no longer halts it: ${JSON.stringify(resumed.act)}`);
      assert.equal(resumed.loopRunId, stopped.loopRunId, "the same declaration is resumed");
      assert.ok(registry.of("work:drive-verify").length > 0 || registry.of("work:drive-build").length > 1, "its loop went on");
    }),
  },
  {
    name: `${T01} E7 · --reclaim settles a dead start's runs at once, and the start resumes`,
    run: () => withFixture(async (fx) => {
      const died = codeReviewRegistry(fx, { onContinue: async () => { throw Object.assign(new Error("the loop process died"), { code: "fixture-death" }); } });
      await runLoop(fx, died).catch(() => null);
      const story = { ref: "03/01", type: "story", dir: fx.storyDir };
      const milestone = { ref: "03", type: "milestone", dir: fx.milestoneDir };
      const declared = (await runs.readRuns(story)).find((run) => run.state === "running");
      assert.ok(declared, "the dead loop left its build run running");
      await runs.startRun(milestone, { brief: { loop: declared.brief.loop } });
      const registry = codeReviewRegistry(fx);
      await resume.run({ ref: "03", reclaim: true }, withCtx(fx, registry));
      const left = [...await runs.readRuns(story), ...await runs.readRuns(milestone)].filter((run) => run.runId === declared.runId || run.brief?.loop?.loopRunId === declared.brief.loop.loopRunId && run.state !== "done");
      assert.ok(left.filter((run) => run.reclaimedAt != null).length >= 2, `both runs are settled at once: ${JSON.stringify(left.map((run) => [run.runId, run.state, run.reclaimedAt]))}`);
      assert.ok(registry.calls.length > 0, "and the start resumes");
    }),
  },
  {
    name: `${T01} E8 · --hand-off asks the supervisor and starts nothing here`,
    run: () => withFixture(async (fx) => {
      await haltedStart(fx, { supervised: true });
      const registry = codeReviewRegistry(fx);
      const answer = await resume.run({ ref: "03", handOff: true }, withCtx(fx, registry));
      assert.equal(answer.handOff, true);
      assert.equal(answer.ok, true, JSON.stringify(answer));
      assert.ok(typeof answer.path === "string", "a resume request for 03 is written for the supervisor");
      assert.equal(registry.calls.length, 0, "no session starts in this process");
    }),
  },
  ...[
    ["E9 · one stopped start, on 03", async (fx) => {
      await haltedStart(fx);
      const registry = codeReviewRegistry(fx);
      const resumed = await resume.run({}, withCtx(fx, registry));
      assert.equal(resumed.scope, "03", "the start on 03 resumes");
      assert.ok(registry.calls.length > 0);
    }],
    ["two stopped starts, on 03 and 04", async (fx) => {
      await haltedStart(fx);
      const other = await addDriver(fx, { number: "04" });
      const run = await liveStartOn(fx, other);
      await runs.completeRun(other, { runId: run.runId, outcome: "failed", failureReason: "agent_error" });
      await assert.rejects(resume.run({}, fx.ctx), (error) => error.code === "resume-ambiguous" && /03 and 04/u.test(error.message));
    }],
    ["no stopped start", async (fx) => {
      const answer = await resume.run({}, fx.ctx);
      assert.equal(answer.nothing, true);
      assert.match(resume.cli.render(answer), /nothing to resume/iu);
    }],
  ].map(([label, check]) => ({ name: `${T01} outline · resuming with no ref: ${label}`, run: () => withFixture(check) })),
  {
    name: `${T01} · a start that is still running is not resumed`,
    run: () => withFixture(async (fx) => {
      let error = null;
      const registry = codeReviewRegistry(fx, { onContinue: async (ctx) => { error = await resume.run({ ref: "03" }, { ...ctx, invokeRegistered: undefined }).then(() => null, (refused) => refused); } });
      await runLoop(fx, registry);
      assert.equal(error?.code, "resume-running");
    }),
  },
  {
    name: `${T01} · resume on an item with no start points at run-retry`,
    run: () => withFixture(async (fx) => {
      const item = await addDriver(fx, { number: "19", type: "chore" });
      const run = await runs.startRun(item, { brief: {} });
      await runs.completeRun(item, { runId: run.runId, outcome: "failed", failureReason: "timeout" });
      await assert.rejects(resume.run({ ref: "19" }, fx.ctx), (error) => error.code === "resume-not-started" && /aof work run-retry 19/u.test(error.message));
    }),
  },

  {
    // 237 task02 E12 — a halt recorded before the loop recorded its start left no declaration on the item.
    name: "237 task02 E12 · a halt recorded before this change still names the start line",
    run: () => withFixture(async (fx) => {
      const milestone = { ref: "03", type: "milestone", dir: fx.milestoneDir };
      const run = await runs.startRun(milestone, { brief: { phase: "decision-checkpoint" } });
      await runs.completeRun(milestone, { runId: run.runId, outcome: "done" });
      await assert.rejects(resume.run({ ref: "03" }, fx.ctx), (error) => error.code === "resume-not-started" && /`aof work start 03`/u.test(error.message));
    }),
  },
  {
    // 237 D7 — a run parked on the operator is no live start; once a resumed loop beats on it again, it is.
    name: "237 D7 · a start parked on the operator is not live, and a beat after the park makes it live again",
    run: () => withFixture(async (fx) => {
      await haltedStart(fx);
      const other = await addDriver(fx, { number: "04" });
      const run = await liveStartOn(fx, other);
      const parkedAt = new Date(Date.now() - 1000).toISOString();
      await runs.openRunAsk(other, run.runId, { question: "Approve build for 04?", now: parkedAt });
      await runs.parkRunAsk(other, run.runId, { now: parkedAt });
      await runs.heartbeat(other, run.runId, { now: parkedAt });
      assert.equal((await stop.run({}, fx.ctx)).nothing, true, "nothing is running while 04 waits on the operator");
      await runs.answerRunAsk(other, run.runId, { answer: "Approve", by: "operator", now: new Date().toISOString() });
      await runs.heartbeat(other, run.runId, { now: new Date().toISOString() });
      const live = await stop.run({}, fx.ctx);
      assert.equal(live.scope, "04", `a resumed loop driving 04 again is live: ${JSON.stringify(live)}`);
    }),
  },
  {
    // 237 — a loop is in its decision review: the coordinator's run carries the loop's id, so the start is live.
    name: "237 · a start whose decision review is running is live: stop names it and a second resume is refused",
    run: () => withFixture(async (fx) => {
      const halted = await haltedStart(fx);
      const milestone = { ref: "03", type: "milestone", dir: fx.milestoneDir };
      await runs.startRun(milestone, { brief: { phase: "decision-review", coordinated: true, loopRunId: halted.loopRunId } });
      await assert.rejects(resume.run({ ref: "03", dryRun: true }, fx.ctx), (error) => error.code === "resume-running");
      const stopped = await stop.run({}, fx.ctx);
      assert.equal(stopped.scope, "03");
      assert.equal(stopped.live, true, JSON.stringify(stopped));
    }),
  },
  {
    // 237 — `aof work resume` runs the loop in the foreground, so the account (and any question it halts on) is printed.
    name: "237 · aof work resume launches in the foreground",
    run: async () => {
      assert.equal(typeof resume.cli.launch({}), "function");
      assert.equal(resume.cli.launch({ dryRun: true }), null);
    },
  },
  {
    // 237 task02 E11 — the start record names the loop before its first phase run, so the approval's resume keeps it.
    name: "237 task02 E11 · a halt on a parked plan approval before the first phase run resumes under its loop run id",
    run: () => withFixture(async (fx) => {
      const plan = { schema: 1, item: "03/01", type: "story", assessed: { at: "2026-12-12T00:00:00.000Z", stage: "refined", judgement: "done" }, range: null,
        steps: ["refine", "approve", "build", "verify"].map((step) => ({ step, required: true, source: step === "approve" ? "model" : "default", reason: step === "approve" ? "the build rewrites the shared schema" : null, budget: { attempts: 3 }, ...(step === "approve" ? { before: "build" } : {}) })) };
      await mkdir(path.join(fx.storyDir, "execution"), { recursive: true });
      await writeFile(path.join(fx.storyDir, "execution", "plan.json"), `${JSON.stringify(plan, null, 2)}\n`, "utf8");
      const home = await mkdtemp(path.join(tmpdir(), "aof-237-approve-"));
      fx.ctx.globalWorkStoreOptions = { env: { AOF_GLOBAL_HOME: home } };
      const { loopAsksDir, readAsk } = aof.loop.askRequest;
      fx.ctx.askWait = { read: (runId) => readAsk(loopAsksDir({ AOF_GLOBAL_HOME: home }), runId), now: () => new Date(), expired: () => true, next: async () => {} };
      try {
        const registry = codeReviewRegistry(fx);
        const { state: halted } = await runLoop(fx, registry);
        assert.equal(halted.act.stop, "session-needs-input", JSON.stringify(halted.act));
        assert.deepEqual(registry.of("work:drive-build"), [], "no phase session ran before the halt");
        const story = { ref: "03/01", type: "story", dir: fx.storyDir };
        const approval = (await runs.readRuns(story)).find((run) => run.brief?.loop?.phase === "approve");
        await aof.getCommand("work:answer").run({ ref: "03/01", text: "Approve" }, fx.ctx);
        const resumed = await resume.run({ ref: "03" }, withCtx(fx, registry));
        assert.equal(resumed.loopRunId, halted.loopRunId, JSON.stringify(resumed.act));
        assert.equal(approval.brief.loop.loopRunId, halted.loopRunId);
        assert.equal(registry.of("work:drive-build").length, 1, "the loop continued to the build");
        const milestone = { ref: "03", type: "milestone", dir: fx.milestoneDir };
        const [start] = (await runs.readRuns(milestone)).filter((run) => run.brief?.phase === "loop-start");
        assert.equal(start?.brief.loop.loopRunId, halted.loopRunId, "the start recorded the loop before its first phase run");
      } finally {
        await rm(home, { recursive: true, force: true });
      }
    }),
  },

  // ---- task 02 · the loop keeps only what runs one item --------------------------------------------------------
  ...["--resume", "--stop", "--reclaim", "--hand-off", "--hand-off-start"].map((flag) => ({
    name: `${T02} ${flag === "--resume" ? "E10" : "outline"} · ${flag} is gone from the loop: the CLI's unknown-flag answer, exit 1`,
    async run() {
      const result = cli("work", "loop", "229", flag);
      assert.equal(result.status, 1);
      assert.match(`${result.stdout}${result.stderr}`, new RegExp(`(?:unknown|unrecognised|unrecognized)[^\\n]*${flag}|${flag}[^\\n]*(?:unknown|not a flag)`, "iu"));
    },
  })),
  {
    name: `${T02} · the loop's help lists only the flags that run one item`,
    async run() {
      const result = cli("work", "loop", "--help");
      const text = `${result.stdout}${result.stderr}`;
      for (const gone of ["--stop", "--resume", "--reclaim", "--hand-off", "--hand-off-start"]) assert.doesNotMatch(text, new RegExp(`${gone}(?![\\w-])`, "u"), `${gone} is not listed`);
      for (const kept of ["--dry-run", "--supervised", "--autonomous", "--model", "--no-code-review"]) assert.match(text, new RegExp(kept, "u"), `${kept} is listed`);
    },
  },

  // ---- task 03 · run-retry is the one run-lineage command -------------------------------------------------------
  {
    name: `${T03} E12 · run-retry with no ref is the sweep, and mints no run`,
    run: () => withFixture(async (fx) => {
      const ready = await addDriver(fx, { number: "18", type: "chore" });
      const parked = await addDriver(fx, { number: "19", type: "chore" });
      const first = await runs.startRun(ready, { brief: {} });
      await runs.completeRun(ready, { runId: first.runId, outcome: "failed", failureReason: "timeout" });
      const second = await runs.startRun(parked, { brief: {} });
      await runs.completeRun(parked, { runId: second.runId, outcome: "failed", failureReason: "session_limit", resumeAfter: "2099-01-01T00:00:00.000Z" });
      const before = (await runs.readRuns(ready)).length + (await runs.readRuns(parked)).length;
      const answer = await runRetry.run({}, fx.ctx);
      const rows = Object.fromEntries(answer.pending.map((row) => [row.ref, row]));
      assert.equal(rows["18"].ready, true);
      assert.equal(rows["19"].ready, false, "the parked one is listed, not ready");
      assert.match(runRetry.cli.render(answer), /aof work run-retry 18/u, "the ready one's line");
      assert.equal((await runs.readRuns(ready)).length + (await runs.readRuns(parked)).length, before, "it mints no run");
    }),
  },
  {
    name: `${T03} E13 · run-retry with a ref re-creates the lineage`,
    run: () => withFixture(async (fx) => {
      const item = await addDriver(fx, { number: "19", type: "chore" });
      const failed = await runs.startRun(item, { brief: {} });
      await runs.completeRun(item, { runId: failed.runId, outcome: "failed", failureReason: "timeout" });
      const answer = await runRetry.run({ ref: "19" }, fx.ctx);
      assert.equal(answer.retryOf, failed.runId, "retryOf names the failed run");
      assert.equal(answer.state, "running");
    }),
  },
  ...[
    ["parked on a session limit until a later reset", { force: true }, async (fx, item, answer) => assert.equal(answer.state, "running", "a new run is minted before the reset")],
    ["failed on its third attempt", { maxAttempts: 4 }, async (fx, item, answer) => assert.equal(answer.attempt, 4, "a new run is minted as attempt 4")],
    ["failed on its third attempt", {}, null],
  ].map(([state, flags, check]) => ({
    name: `${T03} outline · run-retry keeps the flags the two faces carried: ${state} ${JSON.stringify(flags)}`,
    run: () => withFixture(async (fx) => {
      fx.workspace.config.work.loop = { ...(fx.workspace.config.work.loop ?? {}), maxAttempts: 3 };
      const item = await addDriver(fx, { number: "19", type: "chore" });
      if (state.startsWith("parked")) {
        const run = await runs.startRun(item, { brief: {} });
        await runs.completeRun(item, { runId: run.runId, outcome: "failed", failureReason: "session_limit", resumeAfter: "2099-01-01T00:00:00.000Z" });
      } else {
        let prior = await runs.startRun(item, { brief: {} });
        await runs.completeRun(item, { runId: prior.runId, outcome: "failed", failureReason: "timeout" });
        for (let attempt = 2; attempt <= 3; attempt += 1) {
          prior = await runs.retryRun(item, { maxAttempts: 3 });
          await runs.completeRun(item, { runId: prior.runId, outcome: "failed", failureReason: "timeout" });
        }
      }
      if (check == null) {
        await assert.rejects(runRetry.run({ ref: "19" }, fx.ctx), (error) => error.code === "attempts-exhausted" && /3/u.test(error.message), "it refuses, naming the attempt ceiling");
        return;
      }
      await check(fx, item, await runRetry.run({ ref: "19", ...flags }, fx.ctx));
    }),
  })),
];
