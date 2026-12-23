// Traceability wiring for story 248, task 01 — the loop builds a standalone item, and its done is true.
//
// Driven over a REAL git repo (`lane-fixture.mjs`), because the defect lived in what a lane cut from
// HEAD holds: the wave's own running record, which for a standalone item sits on that same item.
// Only the sessions and the rubric runner are doubles.
import { defaultApplication as aof } from "aof/default-application";
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { decideLoop, decideLoopPhase } from "../../../packages/work-loop/src/engine.mjs";
import {
  collector, emits, fakeLaneChild, fakeSignals, fakeTimers, git, laneCtx, laneStoryFile, passingTap, primaryDriver, replaceStatus,
  scriptedRegistry, statusOf, stubRubric, withLaneRepo,
} from "../../support/loop/lane-fixture.mjs";

const runLoopBody = aof.loop.commandTools.loop.runLoopBody;
const DOC = Object.freeze({ story: "STORY.md", chore: "CHORE.md", spike: "SPIKE.md" });
const FEATURE = "@executable\nFeature: Ready\n  Scenario: ready\n    Given a fixture\n    When it runs\n    Then it passes\n";
const T01 = "248 task01";

async function addStandalone(fx, { number = "09", type = "story", status = "not-started", depends = [] } = {}) {
  const dir = path.join(fx.workDir, `${number}_${type}_alone`);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, DOC[type]), `---\ntype: ${type}\nnumber: ${number}\nslug: alone\ntitle: "Alone"\nstatus: ${status}\ncreated: 2026-09-01\nupdated: 2026-09-01\nschema: 1\ndepends: [${depends.join(", ")}]\n---\n# Alone\n`);
  if (type === "story") {
    await mkdir(path.join(dir, "tasks"));
    await writeFile(path.join(dir, "tasks", "00_ready.feature"), FEATURE);
  }
  await git(["add", "-A"], fx.root);
  await git(["commit", "-qm", `fixture: standalone ${type}`], fx.root);
  return path.join(dir, DOC[type]);
}

// The sessions the shell drives in the main checkout: a build leaves its item in review, a verify accepts it.
async function runLoop(fx, scope, files, { registry, input = {}, child = fakeLaneChild(fx) } = {}) {
  const report = collector();
  const driver = primaryDriver(fx, {
    onCommand: async (command) => {
      const [, phase, ref] = /^\/aof:(build|verify) (\S+)/u.exec(command) ?? [];
      if (files[ref] != null) await replaceStatus(files[ref], phase === "build" ? "in-review" : "done");
    },
  });
  const ctx = laneCtx(fx, { child, registry, rubric: stubRubric(emits(passingTap())), report, driver, timers: fakeTimers(), signals: fakeSignals(), now: "2026-09-14T12:00:00.000Z" });
  const state = await runLoopBody({ scope, ...input }, ctx);
  return { state, child, report, inPrimary: driver.directives().map((line) => line.split(" ").slice(0, 2).join(" ")) };
}

export const loopStandaloneItemTests = [
  ...[["story", "sequential"], ["story", "refine_first"], ["chore", "refine_first"], ["spike", "refine_first"]].map(([type, concurrency]) => ({
    name: `${T01} R1 E1 — a standalone ${type} is built and verified in the main checkout under ${concurrency}`,
    run: () => withLaneRepo(async (fx) => {
      const file = await addStandalone(fx, { type });
      const { state, child, report, inPrimary } = await runLoop(fx, "09", { "09": file });
      assert.equal(state.state, "done", report.lines.join("\n"));
      assert.deepEqual(inPrimary, ["/aof:build 09", "/aof:verify 09"]);
      assert.equal(child.calls.length, 0, "no lane");
      assert.equal(await statusOf(file), "done");
    }, { config: { loop: { concurrency } } }),
  })),
  {
    name: `${T01} R1 E2 — a range builds the milestone's stories in lanes and the standalone story in the main checkout`,
    run: () => withLaneRepo(async (fx) => {
      const file = await addStandalone(fx);
      const files = { "09": file, "07": path.join(fx.milestoneDir, "SPEC.md"), "07/01": path.join(fx.storyDir("07/01"), "STORY.md"), "07/03": path.join(fx.storyDir("07/03"), "STORY.md") };
      const { state, child, report, inPrimary } = await runLoop(fx, "07-09", files);
      assert.equal(state.state, "done", report.lines.join("\n"));
      assert.deepEqual(child.calls.map((call) => call.ref).sort(), ["07/01", "07/03"], "the two stories ran in lanes");
      assert.deepEqual(inPrimary.filter((line) => line.startsWith("/aof:build")), ["/aof:build 09"]);
      for (const [ref, doc] of Object.entries(files)) assert.equal(await statusOf(doc), "done", ref);
    }),
  },
  {
    // The standalone story comes first and names no files, so it alone fills the ready wave.
    name: `${T01} R1 E2 — a standalone story ahead of a milestone does not hold the milestone's stories out of their lanes`,
    run: () => withLaneRepo(async (fx) => {
      const file = await addStandalone(fx, { number: "05" });
      const files = { "05": file, "07": path.join(fx.milestoneDir, "SPEC.md"), "07/01": path.join(fx.storyDir("07/01"), "STORY.md"), "07/03": path.join(fx.storyDir("07/03"), "STORY.md") };
      const { state, child, report, inPrimary } = await runLoop(fx, "05-07", files);
      assert.equal(state.state, "done", report.lines.join("\n"));
      assert.deepEqual(child.calls.map((call) => call.ref).sort(), ["07/01", "07/03"]);
      assert.deepEqual(inPrimary.filter((line) => line.startsWith("/aof:build")), ["/aof:build 05"]);
    }),
  },
  {
    name: `${T01} R1 E6 — a standalone story that depends on the milestone is built once the milestone is accepted`,
    run: () => withLaneRepo(async (fx) => {
      const file = await addStandalone(fx, { depends: ["07"] });
      const files = { "09": file, "07": path.join(fx.milestoneDir, "SPEC.md"), "07/01": path.join(fx.storyDir("07/01"), "STORY.md") };
      const { state, child, report, inPrimary } = await runLoop(fx, "07-09", files);
      assert.equal(state.state, "done", report.lines.join("\n"));
      assert.deepEqual(child.calls.map((call) => call.ref), ["07/01"]);
      assert.deepEqual(inPrimary, ["/aof:verify 07/01", "/aof:verify 07", "/aof:build 09", "/aof:verify 09"]);
      for (const [ref, doc] of Object.entries(files)) assert.equal(await statusOf(doc), "done", ref);
    }, { stories: ["01"] }),
  },
  {
    name: `${T01} R1 E6 — a milestone that depends on a standalone story in review waits for its verify, not for ever`,
    run: () => withLaneRepo(async (fx) => {
      const file = await addStandalone(fx, { number: "05", status: "in-review" });
      const spec = path.join(fx.milestoneDir, "SPEC.md");
      await writeFile(spec, (await readFile(spec, "utf8")).replace("schema: 1", "schema: 1\ndepends: [05]"));
      await git(["commit", "-qam", "fixture: 07 depends on 05"], fx.root);
      const files = { "05": file, "07": spec, "07/01": path.join(fx.storyDir("07/01"), "STORY.md") };
      const { state, report, inPrimary } = await runLoop(fx, "05-07", files);
      assert.equal(state.state, "done", report.lines.join("\n"));
      assert.equal(inPrimary[0], "/aof:verify 05");
      for (const [ref, doc] of Object.entries(files)) assert.equal(await statusOf(doc), "done", ref);
    }, { stories: ["01"] }),
  },
  {
    name: `${T01} R1 E7 — a milestone story handed back to its plan does not stop the standalone story`,
    run: () => withLaneRepo(async (fx) => {
      const file = await addStandalone(fx);
      // Every build passes and none of them moves 07/01 to review, so its attempts run out.
      const built = fakeLaneChild(fx);
      const child = async (input) => {
        const answer = await built(input);
        await replaceStatus(await laneStoryFile(fx, input.lane, input.ref), "in-progress");
        return answer;
      };
      const { state, report, inPrimary } = await runLoop(fx, "07-09", { "09": file }, { child });
      assert.equal(await statusOf(file), "done", report.lines.join("\n"));
      assert.ok(inPrimary.includes("/aof:build 09"));
      assert.deepEqual([state.state, state.act.stop], ["halted", "cap-exhausted"], "and the loop still says what it could not finish");
    }, { stories: ["01"], config: { loop: { maxAttempts: 1 } } }),
  },
  ...["sequential", "refine_first"].map((concurrency) => ({
    name: `${T01} R2 E3 — next answers done over an unfinished item: the loop halts on scope-unfinished under ${concurrency}`,
    run: () => withLaneRepo(async (fx) => {
      const file = await addStandalone(fx, { status: "in-progress" });
      const registry = scriptedRegistry({ next: () => ({ state: "done", readySet: [], skipped: [], wave: [], heldSet: [] }) });
      const { state, report, inPrimary } = await runLoop(fx, "09", { "09": file }, { registry });
      assert.deepEqual([state.state, state.act.stop, state.act.ref], ["halted", "scope-unfinished", "09"], report.lines.join("\n"));
      assert.match(report.lines.at(-1), /halted on scope-unfinished at 09.*09 \(in-progress\)/su);
      assert.deepEqual(inPrimary, [], "nothing was driven, a repair included");
    }, { config: { loop: { concurrency } } }),
  })),
  {
    name: `${T01} R2 E3 — the engine: done over nothing unfinished, or a caller that did not ask, is still done`,
    run: () => {
      assert.deepEqual(decideLoopPhase({ next: { state: "done" }, cap: 3 }), { act: "done" });
      assert.deepEqual(decideLoopPhase({ next: { state: "done" }, cap: 3, unfinished: [] }), { act: "done" });
      const unfinished = [{ ref: "09", status: "in-progress" }];
      assert.deepEqual(decideLoop({ scope: "09", next: { state: "done" }, cap: 3, unfinished }).act, { act: "halt", stop: "scope-unfinished", producer: "work:next:state=done", ref: "09", unfinished });
    },
  },
  {
    name: `${T01} R2 E4 — a story held at review for a joint sign-off is reported held, never unfinished`,
    run: () => withLaneRepo(async (fx) => {
      const file = await addStandalone(fx);
      const { state, report, inPrimary } = await runLoop(fx, "09", { "09": file }, { input: { holdVerify: true } });
      assert.equal(state.state, "done", report.lines.join("\n"));
      assert.deepEqual(inPrimary, ["/aof:build 09"], "built, and its verify held");
      assert.equal(await statusOf(file), "in-review");
    }),
  },
];
