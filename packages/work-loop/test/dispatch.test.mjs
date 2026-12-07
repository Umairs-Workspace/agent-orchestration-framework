import assert from "node:assert/strict";
import test from "node:test";
import { createDispatchLanes } from "@aof/work-loop/dispatch";
import { createDispatchCommand } from "@aof/work-loop/commands/dispatch";
import { createDispatchContribution } from "@aof/work-loop/commands";
import { createCommandRegistry } from "@aof/contracts/commands";
import { resolveExecution, validateExecutionEnvelope } from "@aof/execution/runtime-selection";
import { mkdtemp, rm, mkdir, writeFile, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

test("156 mixed dispatch preserves Claude settings and prepares Codex assets on a reused lane", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "mixed-dispatch-"));
  const lane = path.join(root, "lane"), calls = [];
  try {
    await mkdir(path.join(root, ".claude")); await mkdir(lane);
    await writeFile(path.join(root, ".claude/settings.local.json"), "{}");
    const api = createDispatchLanes({ validateExecutionEnvelope, meshItemBranchName: () => "item", meshDispatchWorktreePath: () => lane,
      findItemWorktree: async () => lane,
      resolveExec: () => async () => { throw Error("unexpected Git lookup"); }, reportDegrade: (_scope, error) => { throw error; },
      prepareRuntimeAssets: async () => { assert.equal(await readFile(path.join(lane, ".claude/settings.local.json"), "utf8"), "{}"); calls.push("codex-assets"); },
      advanceBranchToBase: async () => { calls.push("advance"); return { outcome: "already-current" }; },
    });
    const execution = resolveExecution({}, { runtime: ["claude", "refine=codex"], capabilities: { codex: { models: [{ id: "astra", model: "astra", isDefault: true, supportedReasoningEfforts: ["high"] }] } } });
    const result = await api.resolveDispatchLane(root, "156", { advanceTo: "a".repeat(40), execution });
    assert.equal(result.reused, true);
    assert.deepEqual(calls, ["advance", "codex-assets"]);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("Codex dispatch validates its envelope and prepares reused lanes after advancement without Claude consent", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "native-dispatch-"));
  const calls = [];
  const api = createDispatchLanes({ validateExecutionEnvelope, meshItemBranchName: () => "item", meshDispatchWorktreePath: () => root,
    findItemWorktree: async () => root, prepareRuntimeAssets: async () => { calls.push("native-assets"); },
    advanceBranchToBase: async () => { calls.push("advance"); return { outcome: "already-current" }; },
    resolveExec: () => { throw Error("Claude ignored-file/consent lookup reached"); },
  });
  try {
    const execution = resolveExecution({}, { runtime: "codex", capabilities: { codex: { models: [{ id: "native", model: "native", isDefault: true, supportedReasoningEfforts: ["high"] }] } } });
    const lane = await api.resolveDispatchLane(root, "154/07", { advanceTo: "a".repeat(40), execution });
    assert.equal(lane.reused, true); assert.deepEqual(calls, ["advance", "native-assets"]);
    await assert.rejects(api.resolveDispatchLane(root, "154/07", { execution: { ...execution, runtime: "future" } }), { code: "invalid-record" });
    assert.equal(calls.length, 2);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("dispatch admission releases its supplied repository lock after an operation throws", async () => {
  const calls = [];
  const api = createDispatchLanes({
    resolveExec: () => async (argv, options) => { calls.push({ argv, options }); return { status: 0, stdout: ".git" }; },
    acquireMeshLauncherLock: async options => { calls.push(options); return { acquired: true, release: async () => calls.push("released") }; },
  });
  const failure = new Error("operation failed");
  await assert.rejects(api.withDispatchLaneAdmissionLock(process.cwd(), async () => { calls.push("operation"); throw failure; }), error => error === failure);
  assert.deepEqual(calls[0].argv, ["rev-parse", "--git-common-dir"]);
  assert.equal(calls[1].lockName, "aof-dispatch-admission.lock");
  assert.deepEqual(calls.slice(-2), ["operation", "released"]);
});

test("dispatch uses its configured admission and worktree services before opening only admitted lanes", async () => {
  const calls = [];
  const lanes = createDispatchLanes({});
  const { dispatchCommand } = createDispatchCommand({
    ...lanes,
    withDispatchLaneAdmissionLock: async (root, operation) => { calls.push("lock"); const answer = await operation(); calls.push("unlock"); return answer; },
    inspectDispatchLaneAdmission: async () => { calls.push("inspect"); return { occupied: 1, holders: [], lanes: [] }; },
    resolveDispatchLane: async (root, ref) => { calls.push(ref); return { ref, created: true }; },
  });
  const result = await dispatchCommand.run({ refs: ["63/01", "63/02"] }, {
    workspace: { projectRoot: process.cwd(), config: { work: { dispatch: { concurrency: 2 } } } },
  });
  assert.deepEqual(calls, ["lock", "inspect", "63/01", "unlock"]);
  assert.equal(result.dispatched[1].code, "dispatch-capacity-full");
  assert.equal(result.occupancy.afterAdmission, 2);
  const registry = createCommandRegistry([createDispatchContribution(dispatchCommand)]);
  assert.equal(registry.ownerOf("work:dispatch"), "@aof/work-loop");
  assert.equal(registry.getCommand("work:dispatch"), dispatchCommand);
});

// 2026-11-29 (a downstream loop, milestone 38, `lane-open-failed` / `lane-ref-unresolved`) — a lane is handed out only
// once git has finished checking it out, and a killed add is never read as the losing side of a race.
async function laneFixture(t) {
  const root = await mkdtemp(path.join(os.tmpdir(), "lane-checkout-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const lane = path.join(root, "lane");
  const admin = path.join(root, "admin", "worktrees", "lane");
  await mkdir(lane, { recursive: true });
  await mkdir(admin, { recursive: true });
  await writeFile(path.join(lane, ".git"), `gitdir: ${admin}\n`);
  return { root, lane, lock: path.join(admin, "locked") };
}

function laneApi(lane, overrides = {}) {
  const degraded = [];
  const api = createDispatchLanes({
    meshItemBranchName: () => "aof/mesh/38-01",
    meshDispatchWorktreePath: () => lane,
    findItemWorktree: async () => null,
    resolveExec: () => async () => ({ status: 0, stdout: "", stderr: "" }),
    reportDegrade: (_scope, error) => degraded.push(error),
    ...overrides,
  });
  return { api, degraded };
}

test("a killed worktree add is refused, never reused, though its directory exists", async (t) => {
  const { root, lane } = await laneFixture(t);
  const interrupted = Object.assign(new Error("stopped"), { code: "worktree-add-interrupted" });
  const { api, degraded } = laneApi(lane, {
    meshDispatchWorktreePath: () => path.join(root, "absent-until-add"),
    addDispatchWorktree: async () => { await mkdir(path.join(root, "absent-until-add")); throw interrupted; },
  });
  await assert.rejects(api.resolveDispatchLane(root, "38/01"), (error) => error === interrupted);
  assert.deepEqual(degraded, [], "not reported as a lost race");
});

test("an add git refused because a racing add won still reads the winner's tree", async (t) => {
  const { root } = await laneFixture(t);
  const lane = path.join(root, "raced");
  const { api, degraded } = laneApi(lane, {
    // The winner made the tree between door 2's look and this add, so git refuses this one.
    addDispatchWorktree: async () => {
      await mkdir(lane);
      await writeFile(path.join(lane, ".git"), `gitdir: ${path.join(root, "admin", "worktrees", "raced")}\n`);
      throw Object.assign(new Error("already exists"), { code: "worktree-add-failed" });
    },
  });
  const opened = await api.resolveDispatchLane(root, "38/01");
  assert.equal(opened.reused, true);
  assert.equal(degraded.length, 1);
});

test("a lane git is still checking out is waited for, then handed out", async (t) => {
  const { root, lane, lock } = await laneFixture(t);
  await writeFile(lock, "initializing\n");
  const { api } = laneApi(lane, { findItemWorktree: async () => lane });
  setTimeout(() => { rm(lock, { force: true }); }, 60);
  const started = Date.now();
  const opened = await api.resolveDispatchLane(root, "38/01", { checkoutPollMs: 10, checkoutWaitMs: 5000 });
  assert.equal(opened.reused, true);
  assert.ok(Date.now() - started >= 50, "it waited for the lock to clear");
});

test("a checkout that never finishes refuses dispatch-lane-checkout-incomplete", async (t) => {
  const { root, lane, lock } = await laneFixture(t);
  await writeFile(lock, "initializing");
  const { api } = laneApi(lane);
  await assert.rejects(api.resolveDispatchLane(root, "38/01", { checkoutPollMs: 5, checkoutWaitMs: 30 }), (error) => {
    assert.equal(error.code, "dispatch-lane-checkout-incomplete");
    assert.equal(error.worktree, lane);
    return true;
  });
});

test("an operator's worktree lock does not hold a lane, and a lane with no lock is not waited on", async (t) => {
  const { root, lane, lock } = await laneFixture(t);
  const { api } = laneApi(lane);
  assert.equal((await api.resolveDispatchLane(root, "38/01", { checkoutWaitMs: 0 })).reused, true);
  await writeFile(lock, "kept for inspection");
  assert.equal((await api.resolveDispatchLane(root, "38/01", { checkoutWaitMs: 0 })).reused, true);
});

test("dispatch's bounded pool keeps processing after a lane fails", async () => {
  const { dispatchReadySet } = createDispatchLanes({});
  let active = 0, peak = 0;
  const failure = new Error("one lane failed");
  const result = await dispatchReadySet([1, 2, 3, 4].map(ref => ({ ref })), async ({ ref }) => {
    active++; peak = Math.max(peak, active);
    await new Promise(resolve => setImmediate(resolve));
    active--;
    if (ref === 2) throw failure;
    return ref;
  }, { bound: 2 });
  assert.equal(peak, 2);
  assert.equal(result.peak, 2);
  assert.deepEqual(result.dispatched.map(row => row.ref), [1, 2, 3, 4]);
  assert.equal(result.dispatched[1].error, failure);
  assert.equal(result.dispatched[3].value, 4);
});

test('208 lane resolution uses the lane selection and a scoped view without deriving a path from the ref', async () => {
  const store = {}, calls = [];
  // The lane's work dir is composed with `path`, so it carries the platform's separator (`\lane\custom` on Windows).
  const laneWorkDir = path.join('/lane', 'custom');
  const api = createDispatchLanes({
    loadWorkspace: async root => { calls.push(root); return { projectRoot: root, workItemStore: store, workDir: '/wrong' }; },
    readWorkItemView: async workspace => { assert.equal(workspace.workItemStore, store); assert.equal(workspace.workDir, laneWorkDir); return { items: [{ ref: 'ticket:pear', dir: '/lane/custom/pear' }] }; },
    findWork: async (root, ref, { view }) => { assert.equal(root, laneWorkDir); return view.items.filter(item => item.ref === ref); },
  });
  assert.equal((await api.resolveRefInWorktree('/primary', '/primary/custom', '/lane', 'ticket:pear')).dir, '/lane/custom/pear');
  assert.equal(await api.resolveRefInWorktree('/primary', '/primary/custom', '/lane', '../../escape'), null);
  assert.deepEqual(calls, ['/lane', '/lane']);
});

test("209/03 a board conflict under the item's top-level ref refuses the lane before any tree is cut", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "board-dispatch-"));
  const calls = [];
  const conflicts = [{ ref: "17/02", id: 412, revision: 9, deleted: false }];
  // The store answers only the conflicts under the asked ref's top-level ref.
  const workspace = { workItemStore: { boardConflicts: async ({ within } = {}) => conflicts.filter(row => within == null || row.ref.split("/")[0] === String(within).split("/")[0]) } };
  const api = createDispatchLanes({ validateExecutionEnvelope, meshItemBranchName: () => "item", meshDispatchWorktreePath: () => root,
    findItemWorktree: async () => { calls.push("open"); return root; }, prepareRuntimeAssets: async () => {},
    advanceBranchToBase: async () => ({ outcome: "already-current" }),
    resolveExec: () => { throw Error("Claude ignored-file/consent lookup reached"); },
  });
  try {
    const execution = resolveExecution({}, { runtime: "codex", capabilities: { codex: { models: [{ id: "native", model: "native", isDefault: true, supportedReasoningEfforts: ["high"] }] } } });
    await assert.rejects(api.resolveDispatchLane(root, "17/03", { workspace, execution }), error =>
      error.code === "work-board-conflict" && error.message.includes("17/02") && error.message.includes("aof work board resync 17/02"));
    assert.deepEqual(calls, [], "no lane door was opened");
    const lane = await api.resolveDispatchLane(root, "18/00", { workspace, execution, advanceTo: "a".repeat(40) });
    assert.equal(lane.reused, true);
    const files = { workItemStore: {} };
    assert.equal((await api.resolveDispatchLane(root, "17/03", { workspace: files, execution, advanceTo: "a".repeat(40) })).reused, true, "a store with no board answers no conflict");
  } finally { await rm(root, { recursive: true, force: true }); }
});
