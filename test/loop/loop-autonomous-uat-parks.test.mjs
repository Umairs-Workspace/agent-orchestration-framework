import assert from "node:assert/strict";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { defaultApplication as app } from "aof/default-application";
import { resolveWorkspaceId } from "@aof/mesh/workspace-identity";
import { collector, emits, fakeLaneChild, fakeSignals, fakeTimers, laneCtx, passingTap, replaceStatus, statusOf, stubRubric, withLaneRepo } from "../support/loop/lane-fixture.mjs";

const { runLoopBody } = app.loop.commandTools.loop;
const { answerAsk, loopAsksDir, readAsk } = app.loop.askRequest;
const story = ref => ({ ref, itemType: "story", uat: 2 });
const needsInput = { outcome: "document", document: { outcome: "needs-input", sessionId: "waiting" } };
const features = "@uat\nFeature: Approval\n  Scenario: Approve copy\n    Then the operator approves\n  Scenario: Approve layout\n    Then the operator approves\n";

async function withWalk(concurrency, run, { uat = ["01"], ask = null, askPhase = "build", stories = ["01", "02", "03"], answerDuring = null, stalled = null } = {}) {
  await withLaneRepo(async fx => {
    const report = collector();
    const calls = [];
    const env = { AOF_GLOBAL_HOME: path.join(fx.root, ".aof", "mesh", "test-home") };
    const dir = loopAsksDir(env);
    for (const n of uat) await writeFile(path.join(fx.storyDir("07/" + n), "tasks/01_signoff.feature"), features);
    const file = ref => path.join(fx.storyDir(ref) ?? fx.milestoneDir, fx.storyDir(ref) ? "STORY.md" : "SPEC.md");
    const child = fakeLaneChild(fx, { answers: ask == null ? {} : { [ask]: input => input.answerFile ? undefined : needsInput } });
    let end;
    const ctx = laneCtx(fx, {
      report, child, rubric: stubRubric(emits(passingTap())), timers: fakeTimers(), signals: fakeSignals(),
      extra: {
        onLoopEnd(value) { end = value; },
        globalWorkStoreOptions: { env },
        // A timer tick here would block a genuinely unattended invocation.
        askWait: { next: () => assert.fail("waited in place"), now: () => new Date(), read: id => readAsk(dir, id), expired: () => false },
        async spawnPhaseDrive(input) {
          calls.push(input);
          assert.ok(calls.length <= 25, "a parked item was offered repeatedly");
          if (answerDuring && input.ref === answerDuring && input.phase === "build") {
            await answerAsk(dir, { workspaceId: resolveWorkspaceId(fx.workspace), ref: ask, text: "Approved access" });
          }
          if (input.ref === ask && input.phase === askPhase && !input.answerFile) return needsInput;
          if (input.phase === "build" && input.ref !== stalled) await replaceStatus(file(input.ref), "in-review");
          if (input.phase === "verify" && input.ref !== stalled && !uat.includes(input.ref.split("/")[1])) await replaceStatus(file(input.ref), "done");
          return { outcome: "document", document: { outcome: "done", sessionId: "completed" } };
        },
      },
    });
    async function walk(input) {
      const start = report.lines.length;
      const state = await runLoopBody({ scope: "07", ...input }, ctx);
      const lines = report.lines.slice(start);
      assert.equal(lines.filter(line => line.includes("— halted on")).length, 1, lines.join("\n"));
      return { state, details: end.halt.details, lines };
    }
    await run({ fx, ctx, walk, calls, child, file, dir });
  }, { stories, config: { loop: { concurrency } } });
}

export async function sequentialParkAndResume() {
  await withWalk("sequential", async ({ fx, walk, calls, file, dir }) => {
    const first = await walk({ autonomous: true });
    assert.equal(first.state.act.stop, "session-needs-input");
    const question = first.details.parked.find(entry => entry.ref === "07/02");
    assert.ok(question?.runId);
    assert.deepEqual(first.details.parked.find(entry => entry.ref === "07/01"), story("07/01"));
    assert.equal(first.details.humanSignoff, "required");
    assert.equal(first.lines.filter(line => line.includes("waits for a human sign-off of 2")).length, 1);
    assert.equal(first.lines.filter(line => line.includes("answer:")).length, 1);
    assert.equal(await statusOf(file("07/01")), "in-review");
    assert.equal(await statusOf(file("07/03")), "done");
    const record = (await app.execution.runs.readRuns({ dir: fx.storyDir("07/02") })).find(run => run.runId === question.runId);
    assert.equal(record.state, "running");
    assert.ok(record.asks.at(-1).parkedAt);
    assert.equal((await readAsk(dir, question.runId)).answer, "Approved access");

    const resumed = await walk({ resume: true });
    assert.equal(resumed.state.act.stop, "uat-gate");
    assert.deepEqual(resumed.details.parked, [story("07/01")]);
    const redrive = calls.find(call => call.answerFile);
    assert.equal(redrive.runId, question.runId);
    assert.equal(await statusOf(file("07/02")), "done");
  }, { ask: "07/02", answerDuring: "07/03" });
}

export const loopAutonomousUatParkTests = [
  {
    name: "406 autonomous repair asks once and continues independent stories",
    async run() {
      await withWalk("sequential", async ({ ctx, calls, file, fx, dir }) => {
        const state = await app.loop.commandTools.loop.runLoopLaunch({ scope: "07", autonomous: true, cap: 1 }, ctx);
        assert.equal(state.act.stop, "session-needs-input");
        assert.deepEqual(calls.filter(call => call.phase === "repair").map(call => call.ref), ["07/01"]);
        assert.equal(await statusOf(file("07/02")), "done");
        const first = calls.find(call => call.phase === "repair");
        const handover = await readFile(first.haltFile, "utf8");
        await answerAsk(dir, { workspaceId: resolveWorkspaceId(fx.workspace), ref: first.ref, text: "Use the local fixture" });
        await app.loop.commandTools.loop.runLoopLaunch({ scope: "07", resume: true }, ctx);
        const resumed = calls.find(call => call.phase === "repair" && call.answerFile);
        assert.equal(resumed.runId, first.runId);
        assert.equal(resumed.haltFile, first.haltFile);
        assert.equal(await readFile(resumed.haltFile, "utf8"), handover);
      }, { stories: ["01", "02"], uat: [], stalled: "07/01", ask: "07/01", askPhase: "repair" });
    },
  },
  {
    name: "213/06 sequential verify parks two UAT stories in one stop; resume re-offers both",
    async run() {
      await withWalk("sequential", async ({ walk, file }) => {
        for (const input of [{ autonomous: true }, { resume: true }]) {
          const { state, details } = await walk(input);
          assert.equal(state.act.stop, "uat-gate");
          assert.deepEqual(details.parked, [story("07/01"), story("07/03")]);
          assert.equal(await statusOf(file("07/02")), "done");
        }
      }, { uat: ["01", "03"] });
    },
  },
  {
    name: "213/06 the ordinary loop halts at the first verified UAT story",
    async run() {
      await withWalk("sequential", async ({ walk, calls }) => {
        const { state, details } = await walk({});
        assert.equal(state.act.stop, "uat-gate");
        assert.equal(state.act.ref, "07/01");
        assert.equal(details.parked, undefined);
        assert.ok(calls.every(call => call.ref === "07/01"));
      });
    },
  },
  {
    name: "213/06 refine_first verifies merged siblings after a lane has parked an ask",
    async run() {
      await withWalk("refine_first", async ({ fx, walk, file, child, dir }) => {
        const { state, details, lines } = await walk({ autonomous: true });
        assert.equal(state.act.stop, "session-needs-input", lines.join("\n"));
        assert.deepEqual(details.parked.find(entry => entry.ref === "07/01"), story("07/01"));
        assert.ok(details.parked.some(entry => entry.ref === "07/02" && entry.runId));
        assert.equal(await statusOf(file("07/03")), "done");
        assert.equal(await statusOf(file("07/01")), "in-review");
        assert.ok(child.calls.some(call => call.ref === "07/03"));

        const ask = details.parked.find(entry => entry.ref === "07/02");
        await answerAsk(dir, { workspaceId: resolveWorkspaceId(fx.workspace), ref: ask.ref, text: "Use the fixture" });
        const resumed = await walk({ resume: true });
        assert.equal(resumed.state.act.stop, "uat-gate", resumed.lines.join("\n"));
        assert.deepEqual(resumed.details.parked, [story("07/01")]);
        assert.equal(child.calls.find(call => call.answerFile)?.runId, ask.runId);
        assert.equal(await statusOf(file("07/02")), "done");
      }, { ask: "07/02" });
    },
  },
  {
    name: "213/06 an answered verify resumes its own run once and parks its outstanding UAT",
    async run() {
      await withWalk("sequential", async ({ fx, walk, dir, calls }) => {
        const first = await walk({ autonomous: true });
        assert.equal(first.state.act.stop, "session-needs-input");
        const question = first.details.parked[0];
        await answerAsk(dir, { workspaceId: resolveWorkspaceId(fx.workspace), ref: question.ref, text: "Use the fixture" });
        const before = calls.length;
        const resumed = await walk({ resume: true });
        assert.equal(resumed.state.act.stop, "uat-gate");
        assert.deepEqual(resumed.details.parked, [story("07/01")]);
        assert.deepEqual(calls.slice(before).map(call => [call.phase, call.runId]), [["verify", question.runId]]);
      }, { ask: "07/01", askPhase: "verify", stories: ["01"] });
    },
  },
  {
    name: "213/06 cap-exhausted keeps its ref and findings beside a parked sign-off",
    async run() {
      await withWalk("sequential", async ({ walk }) => {
        const { state, details } = await walk({ autonomous: true, cap: 1 });
        assert.equal(state.act.stop, "cap-exhausted");
        assert.equal(state.act.ref, "07/02");
        assert.equal(details.cap, 1);
        assert.ok(Array.isArray(details.findings));
        assert.deepEqual(details.parked, [story("07/01")]);
      }, { stories: ["01", "02"], stalled: "07/02" });
    },
  },
  ...["sequential", "refine_first"].flatMap(concurrency => [false, true].map(dependent => ({
    name: `213/06 ${concurrency}: a UAT session creates no record and ${dependent ? "names its waiting dependent" : "allows the independent milestone to finish"}`,
    async run() {
      await withWalk(concurrency, async ({ fx, walk }) => {
        const uatDir = path.join(fx.workDir, "06_uat_signoff");
        await mkdir(uatDir);
        const contents = "---\ntype: uat\nnumber: 06\nslug: signoff\nstatus: in-progress\n---\n# Sign off\n";
        await writeFile(path.join(uatDir, "SESSION.md"), contents);
        if (dependent) {
          const spec = path.join(fx.milestoneDir, "SPEC.md");
          await writeFile(spec, (await readFile(spec, "utf8")).replace("status: in-progress", "status: in-progress\ndepends: [6]"));
        }
        const { state, details } = await walk({ scope: "06-07", autonomous: true });
        assert.equal(state.act.stop, "uat-gate");
        assert.deepEqual(details.parked, [{ ref: "06", itemType: "uat", uat: 0 }]);
        if (dependent) assert.deepEqual(details.waiting, [{ ref: "07", waitingOn: ["6"] }]);
        else assert.equal(await statusOf(path.join(fx.milestoneDir, "SPEC.md")), "done");
        assert.deepEqual(await readdir(uatDir), ["SESSION.md"]);
        assert.equal(await readFile(path.join(uatDir, "SESSION.md"), "utf8"), contents);
      }, { uat: [], stories: ["01"] });
    },
  }))),
];
