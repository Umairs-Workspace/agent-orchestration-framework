import assert from "node:assert/strict";
import { mkdir, mkdtemp, rename, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { createNodeStatusReader, createRunRecordMemory } from "@aof/mesh/node-status";

// 167/ADR-011 — the status the `mesh ui` daemon answers for the desktop app.

// A tree whose watch the test speaks for.
function fakeObservation() {
  const listeners = new Set();
  const state = { watched: true, settled: true, disposed: 0 };
  return {
    state,
    fire: (event, name) => { for (const listener of listeners) listener(event, name); },
    observe: () => ({
      watched: () => state.watched,
      settled: () => state.settled,
      subscribe: (listener) => { listeners.add(listener); return () => listeners.delete(listener); },
      dispose: () => { state.disposed += 1; },
    }),
  };
}
const ROOT = path.resolve(os.tmpdir(), "aof-node-status", "wiki", "work");
const item = (...parts) => ({ dir: path.join(ROOT, ...parts) });
const A = item("01_milestone_a");
const B = item("01_milestone_a", "stories", "00_story_b");
const C = item("02_milestone_c");

function memory(extra = {}) {
  const fake = fakeObservation();
  const reads = [];
  const runMemory = createRunRecordMemory({ observe: fake.observe, readRuns: async (asked) => { reads.push(path.relative(ROOT, asked.dir)); return [{ read: reads.length }]; }, ...extra });
  runMemory.retain([ROOT]);
  const readAll = async () => { reads.length = 0; for (const each of [A, B, C]) await runMemory.readRuns(ROOT, each); return [...reads]; };
  return { fake, reads, runMemory, readAll };
}
const rel = (...items) => items.map((each) => path.relative(ROOT, each.dir));

test("167/ADR-011 an item's run records are read once while nothing under it moves", async () => {
  const { readAll } = memory();
  assert.deepEqual(await readAll(), rel(A, B, C));
  assert.deepEqual(await readAll(), []);
});

for (const [what, event, name, again] of [
  ["a run record rewritten in place", "change", path.join("01_milestone_a", "stories", "00_story_b", "runs", "node-1", "r.json"), [B]],
  ["a milestone's own run", "change", path.join("01_milestone_a", "runs", "r.json"), [A]],
  ["a runs folder made", "rename", path.join("02_milestone_c", "runs"), [C]],
  ["a milestone folder renamed", "rename", "01_milestone_a", [A, B]],
  ["an edited record doc", "change", path.join("01_milestone_a", "SPEC.md"), []],
  ["an event with no name", "change", null, [A, B, C]],
  ["a Windows short name", "change", path.join("01_MIL~1", "runs", "r.json"), [A, B, C]],
]) {
  test(`167/ADR-011 ${what} re-reads ${again.length} of three items`, async () => {
    const { fake, readAll } = memory();
    await readAll();
    fake.fire(event, name);
    assert.deepEqual(await readAll(), rel(...again));
  });
}

test("167/ADR-011 a record that moves while it is being read is not remembered", async () => {
  const fake = fakeObservation();
  let release;
  let reads = 0;
  const runMemory = createRunRecordMemory({ observe: fake.observe, readRuns: async () => { reads += 1; if (reads === 1) await new Promise((resolve) => { release = resolve; }); return [reads]; } });
  runMemory.retain([ROOT]);
  const first = runMemory.readRuns(ROOT, C);
  fake.fire("change", path.join("02_milestone_c", "runs", "r.json"));
  release();
  assert.deepEqual(await first, [1]);
  assert.deepEqual(await runMemory.readRuns(ROOT, C), [2]);
  assert.deepEqual(await runMemory.readRuns(ROOT, C), [2]);
});

test("167/ADR-011 a tree that is not watched, or is no longer, is read every time; and no record is believed past an hour", async () => {
  let ms = 0;
  const { fake, readAll, runMemory } = memory({ now: () => ms });
  await readAll();
  ms = 60 * 60 * 1000 - 1;
  assert.deepEqual(await readAll(), []);
  ms += 1;
  assert.deepEqual(await readAll(), rel(A, B, C), "an hour on");
  fake.state.watched = false;
  assert.deepEqual(await readAll(), rel(A, B, C));
  assert.deepEqual(await readAll(), rel(A, B, C));
  fake.state.watched = true;
  runMemory.retain([]);
  assert.equal(fake.state.disposed, 1, "a workspace that leaves loses its watch");
  assert.deepEqual(await readAll(), rel(A, B, C));
  runMemory.close();
  runMemory.retain([ROOT]);
  assert.deepEqual(await readAll(), rel(A, B, C), "a closed memory arms nothing");
});

test("167/ADR-011 a tree is listed again once it moves, and a board's items are never taken from its files", async () => {
  const { fake, runMemory } = memory();
  let lists = 0;
  const list = (config) => runMemory.list({ workDir: ROOT, config }, async () => { lists += 1; return [A, B, C]; });
  await list();
  await list();
  assert.equal(lists, 1);
  fake.state.settled = false;
  fake.fire("change", path.join("01_milestone_a", "SPEC.md"));
  await list();
  fake.state.settled = true;
  await list();
  assert.equal(lists, 3, "unsettled during the second read, so it was not kept");
  await list();
  assert.equal(lists, 3);
  await list({ work: { store: { manifest: "board.json" } } });
  await list({ work: { store: { manifest: "board.json" } } });
  assert.equal(lists, 5);
});

test("167/ADR-011 over a real tree, another process's write is seen", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "aof-node-status-"));
  const dir = path.join(root, "01_milestone_a");
  await mkdir(path.join(dir, "runs"), { recursive: true });
  let reads = 0;
  const runMemory = createRunRecordMemory({ readRuns: async () => { reads += 1; return []; } });
  try {
    runMemory.retain([root]);
    await runMemory.readRuns(root, { dir });
    await runMemory.readRuns(root, { dir });
    assert.equal(reads, 1);
    // Written whole beside its name and moved over it, as the run store writes one.
    await writeFile(path.join(dir, "runs", "r.tmp"), "{}");
    await rename(path.join(dir, "runs", "r.tmp"), path.join(dir, "runs", "r.json"));
    for (let waited = 0; reads < 2 && waited < 5000; waited += 25) {
      await new Promise((resolve) => setTimeout(resolve, 25));
      await runMemory.readRuns(root, { dir });
    }
    assert.ok(reads >= 2);
  } finally {
    runMemory.close();
    await rm(root, { recursive: true, force: true, maxRetries: 20, retryDelay: 50 });
  }
});

function reader({ declarations, waitMs = 20 } = {}) {
  const log = { peers: 0, declarations: 0, degraded: [] };
  let ms = 0;
  const { openNodeStatus } = createNodeStatusReader({
    loadWorkspace: async () => ({ config: { mesh: { nodeId: "node-1" } } }),
    meshStatusCommand: { run: async (input, ctx) => { assert.deepEqual(input, {}); return { nodes: await ctx.resolvePeers({}, {}) }; } },
    loadDeclarations: async () => ({ supervisedDeclarations: async (workspace, nodeId, nowIso, ctx) => { log.declarations += 1; assert.equal(nodeId, "node-1"); assert.ok(ctx.runMemory); return declarations(); } }),
    readRuns: async () => [],
    reportDegrade: (code) => log.degraded.push(code),
  });
  const status = openNodeStatus({ projectDir: ROOT, resolvePeers: async () => { log.peers += 1; return ["peer"]; }, now: () => ms, declarationsWaitMs: waitMs });
  return { log, status, at: (next) => { ms = next; } };
}

test("167/ADR-011 the peer map is asked for once in 15 s, and declarations only when asked", async () => {
  const { log, status, at } = reader({ declarations: async () => ({ ok: true, rows: [] }) });
  assert.deepEqual(await status.read(), { nodes: ["peer"] });
  at(14_999);
  await status.read();
  assert.deepEqual({ peers: log.peers, declarations: log.declarations }, { peers: 1, declarations: 0 });
  at(15_000);
  assert.deepEqual(await status.read({ declarations: true }), { nodes: ["peer"], declarations: { ok: true, rows: [] } });
  assert.equal(log.peers, 2);
});

test("167/ADR-011 a slow declarations read leaves the key out, runs once, and is handed over once, while fresh", async () => {
  let release;
  const { log, status, at } = reader({ declarations: () => new Promise((resolve) => { release = () => resolve({ ok: true, rows: [log.declarations] }); }) });
  assert.equal("declarations" in await status.read({ declarations: true }), false);
  assert.equal("declarations" in await status.read({ declarations: true }), false);
  assert.equal(log.declarations, 1, "the second ask joined the first read");
  release();
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual((await status.read({ declarations: true })).declarations, { ok: true, rows: [1] });
  assert.equal("declarations" in await status.read({ declarations: true }), false, "the next ask reads again");
  release();
  await new Promise((resolve) => setImmediate(resolve));
  at(10_000);
  assert.equal("declarations" in await status.read({ declarations: true }), false, "an answer 10 s old is not handed over");
  assert.equal(log.declarations, 3);
  release();
});

test("167/ADR-011 a declarations read that fails leaves the key out, and the next ask tries again", async () => {
  let failing = true;
  const { log, status } = reader({ declarations: async () => { if (failing) throw new Error("store locked"); return { ok: true, rows: [] }; } });
  assert.deepEqual(await status.read({ declarations: true }), { nodes: ["peer"] });
  assert.deepEqual(log.degraded, ["node-status-declarations"]);
  failing = false;
  assert.deepEqual((await status.read({ declarations: true })).declarations, { ok: true, rows: [] });
});
