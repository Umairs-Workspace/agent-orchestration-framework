import { defaultApplication as _aofApplication } from "aof/default-application";
// Traceability wiring for milestone 228 / story 02, task 02 — wiki/work/228_milestone_work-execute-
// controls-run-in-the-loop/stories/02_story_a-parked-run-does-not-outlive-its-item/tasks/
// 02_doctor-names-a-run-left-on-an-accepted-item.feature (ADR-003 Consequences).
//
// A `done` item that still holds a `running` run is a warning, one per run, named by run id. It is
// read only for `done` items, so an open item's doctor I/O is unchanged, and it never gates. An
// unreadable run store is reported as its own warning rather than read as clean (an instrument that
// can see nothing must not report health).
import assert from "node:assert/strict";
import { chmod, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { withItemLockFixture } from "../support/item-lock-fixture.mjs";
import { RUN_OPEN_FINDING_CODES } from "../../packages/work/src/doctor/run-open.mjs";

const doctor = _aofApplication.getCommand("work:doctor");
const RUN = "20261207T135637180Z-0005";
const CODE = "run-open-on-done-item";
const NOW = "2026-12-10T11:00:00.000Z";

const withStream = (status, body) =>
  withItemLockFixture(body, { stream: [{ number: "222", status }], mesh: false });
const itemDir = (fx) => path.join(fx.workDir, "222_milestone_m222");

async function plantRun(fx, { runId = RUN, state = "running", node = null } = {}) {
  const beat = "2026-12-07T13:59:31.000Z";
  const record = { runId, itemRef: "222", state, attempt: 1, outcome: state === "done" ? "done" : null, sessionId: null, brief: {}, createdAt: beat, updatedAt: beat, failureReason: null, heartbeatAt: beat, retryOf: null, reclaimedAt: null, node, resumeAfter: null, spend: null, asks: [] };
  const dir = node == null ? path.join(itemDir(fx), "runs") : path.join(itemDir(fx), "runs", node);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, `${runId}.json`), JSON.stringify(record, null, 2), "utf8");
}

const inspect = async (fx) => {
  const result = await doctor.run({ scope: "222", now: NOW }, fx.ctx);
  return { result, json: doctor.cli.json(result, {}) };
};
const named = (json, code = CODE) => json.findings.filter((finding) => finding.code === code);

export const doctorRunOpenOnDoneItemTests = [
  {
    name: "228/02 task02 E7 — a running run on an accepted item is reported, naming the run, and doctor stays healthy",
    run: () => withStream("done", async (fx) => {
      await plantRun(fx);
      const { json } = await inspect(fx);
      const found = named(json);
      assert.equal(found.length, 1, "one finding for the one run");
      assert.equal(found[0].severity, "warn", "a warning, never an error");
      assert.match(found[0].message, new RegExp(RUN), "the message names the run");
      assert.equal(json.errors, 0, "no error from this finding");
      assert.equal(json.healthy, true, "doctor stays healthy: a warning does not fail it");
    }),
  },
  {
    name: "228/02 task02 E7 — a peer's run on an accepted item is reported too, with its node",
    run: () => withStream("done", async (fx) => {
      await plantRun(fx, { node: "node-7297" });
      const found = named((await inspect(fx)).json);
      assert.equal(found.length, 1);
      assert.match(found[0].message, /node-7297/);
    }),
  },
  {
    name: "228/02 task02 E8 — a reclaimed run is no longer reported",
    run: () => withStream("done", async (fx) => {
      await plantRun(fx);
      assert.equal(named((await inspect(fx)).json).length, 1, "reported before the reclaim");
      const item = { ref: "222", dir: itemDir(fx), status: "done" };
      const reclaimed = await _aofApplication.execution.runs.reclaimStaleRuns([item], { now: NOW, stalenessThreshold: 30 * 60 * 1000 });
      assert.equal(reclaimed.length, 1, "the ordinary reclaim settled it");
      assert.equal(named((await inspect(fx)).json).length, 0, "reported no more once reclaimed");
    }),
  },
  ...[
    ["done", "done", 0],
    ["in-progress", "running", 0],
    ["in-review", "running", 0],
    ["done", "running", 1],
  ].map(([status, state, count]) => ({
    name: `228/02 task02 outline — only a running run on a done item is reported: ${status} / ${state} → ${count}`,
    run: () => withStream(status, async (fx) => {
      await plantRun(fx, { state });
      assert.equal(named((await inspect(fx)).json).length, count);
    }),
  })),
  {
    name: "228/02 task02 — a done item with no runs/ folder reports nothing and reads nothing further",
    run: () => withStream("done", async (fx) => {
      const { json } = await inspect(fx);
      assert.equal(named(json).length, 0);
      assert.equal(named(json, "run-store-unreadable").length, 0);
    }),
  },
  {
    name: "228/02 task02 — a run store the doctor cannot read is reported as unreadable, never as clean",
    run: () => withStream("done", async (fx) => {
      if (process.platform === "win32" || process.getuid?.() === 0) return; // permissions are not enforced here
      await plantRun(fx);
      const runsDir = path.join(itemDir(fx), "runs");
      await chmod(runsDir, 0o000);
      try {
        const { json } = await inspect(fx);
        assert.equal(named(json).length, 0, "no running-run claim is made about a store it could not see");
        const unreadable = named(json, "run-store-unreadable");
        assert.equal(unreadable.length, 1, "it says it could not read the store");
        assert.equal(unreadable[0].severity, "warn");
      } finally {
        await chmod(runsDir, 0o755);
      }
    }),
  },
  {
    name: "228/02 task02 — a node partition the store drops without a word is reported as unreadable, never as clean",
    run: () => withStream("done", async (fx) => {
      if (process.platform === "win32" || process.getuid?.() === 0) return; // permissions are not enforced here
      await plantRun(fx, { node: "node-7297" });
      const partition = path.join(itemDir(fx), "runs", "node-7297");
      await chmod(partition, 0o000);
      try {
        const { json } = await inspect(fx);
        assert.equal(named(json).length, 0, "the run in the partition it could not open is not claimed absent, nor present");
        const unreadable = named(json, "run-store-unreadable");
        assert.equal(unreadable.length, 1);
        assert.match(unreadable[0].message, /node-7297/, "it names the partition");
      } finally {
        await chmod(partition, 0o755);
      }
    }),
  },
  {
    name: "228/02 task02 — a torn run record the store skips is reported as unreadable, with the run it could still read named",
    run: () => withStream("done", async (fx) => {
      await plantRun(fx);
      await writeFile(path.join(itemDir(fx), "runs", "20261207T150000000Z-0007.json"), "{ \"runId\": \"torn", "utf8");
      const { json } = await inspect(fx);
      const unreadable = named(json, "run-store-unreadable");
      assert.equal(unreadable.length, 1, "the short read is reported");
      assert.match(unreadable[0].message, /1 of 2/, "and says how short");
      assert.equal(named(json).length, 0, "an incomplete read makes no claim about which runs are open");
    }),
  },
  {
    name: "228/02 task02 — the lane's codes are its own frozen pair, every finding a warning, and a call whose registry lacks the lane never reads the run stores",
    run: () => withStream("done", async (fx) => {
      assert.deepEqual([...RUN_OPEN_FINDING_CODES], ["run-open-on-done-item", "run-store-unreadable"]);
      assert.ok(Object.isFrozen(RUN_OPEN_FINDING_CODES));
      await plantRun(fx);
      // The acceptance preflight names one group; a snapshot built for it carries no run-open fact.
      const budgetOnly = await _aofApplication.work.doctor.doctorWork(fx.workDir, fx.workspace.config, "222", { groups: [_aofApplication.work.doctor.CHECK_GROUPS[0]], workspace: fx.workspace });
      assert.equal(budgetOnly.filter((finding) => RUN_OPEN_FINDING_CODES.includes(finding.code)).length, 0);
      const snapshot = await _aofApplication.work.doctor.buildSnapshot(fx.workDir, { workspace: fx.workspace, readOpenRuns: false });
      assert.ok(snapshot.items.every((item) => item.openRunsOnDone == null), "not read when the lane is not requested");
      const full = await _aofApplication.work.doctor.buildSnapshot(fx.workDir, { workspace: fx.workspace });
      assert.equal(full.items.find((item) => item.ref === "222").openRunsOnDone.runs.length, 1, "read by default");
    }),
  },
];
