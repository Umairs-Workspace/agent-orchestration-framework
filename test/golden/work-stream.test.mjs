import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { assertWorkStream, captureWorkStream } from "../support/golden/work-stream.mjs";
import { compareCapture, captureScenario, compareScenario } from "../support/golden/harness.mjs";
import { DEFAULT_BASELINE_ROOT, materialise } from "../support/golden/baseline-store.mjs";
import { workStreamLanes as lanes } from "./work-stream.lane.mjs";

import { boardAccess, bindWorkItemStore, resolveWorkItemStore } from "@aof/work/store/work-item-store";
import { defaultApplication } from "aof/default-application";
import { azureItem, azureRecording, azureDefinition } from "./fixtures/work-stream/azure-adapter.test-support.mjs";
import { exportStream, publishSeed, seedProject, selectBoard } from "./fixtures/work-stream/file-adapter.mjs";
import { boardState, exportBoard } from "./fixtures/work-stream/board-adapter.mjs";
import { FIXTURE_SECRET, linearDefinition, linearRecording, linearRecordings, writeLinearCredentials } from "./fixtures/work-stream/linear-adapter.test-support.mjs";
import { exportLinearBoard, linearBoardState, scriptLinearBoard } from "./fixtures/work-stream/linear-board.mjs";
import { spawnCliSync } from "../support/cli-spawn.mjs";
import { completingDriver, loopFixture, runCollected } from "../loop/loop-command-probe.test.mjs";

// A board-held file of a driver this archive moved (219/ADR-007): an item's own Markdown documents, a
// task's .feature and an ADR diagram's SVG, in the driver's folder or one of its stories'. A folder
// archived before the case began is not this archive's, and keeps its files.
const BOARD_HELD = /^project\/stream\/files\/archive\/([^/]+)\/((?:stories\/[^/]+\/)?(?:[^/]+\.md|tasks\/[^/]+\.feature|diagrams\/[^/]+\.svg))$/u;
const boardHeld = (tree, key) => {
  const match = BOARD_HELD.exec(key);
  return match != null && tree.has(`project/before/files/${match[1]}/${match[2]}`);
};

// The file baseline's archive, less what the board holds: every other file, each observation and
// the steps answer as they do in file mode, and every board-held file of the moved folder is gone.
async function assertArchiveClearsBoardHeld(lane, scenario, store) {
  const expected = materialise({ lanes, laneId: lane.id, scenarioId: scenario.id });
  const actual = await captureWorkStream(lane, scenario, { store, driver: matrixDriver });
  const cleared = [...expected.tree.keys()].filter(key => boardHeld(expected.tree, key));
  assert.ok(cleared.length > 0, "the baseline archives a folder holding board-held files");
  for (const key of cleared) assert.equal(actual.tree.has(key), false, `${key} is cleared`);
  for (const [key, body] of expected.tree) {
    if (cleared.includes(key) || key === "project/stream/inventory.json") continue;
    assert.equal(actual.tree.get(key), body, `${key} is as file mode leaves it`);
  }
  assert.deepEqual([...actual.tree.keys()].filter(key => !expected.tree.has(key)), [], "nothing beyond file mode's files");
  assert.equal(actual.steps, expected.steps);
}

const matrixDriver = process.env.AOF_TEST_WORK_STREAM_DRIVER;
const laneId = "work-stream-fixture";
const fixture = lanes.find(lane => lane.id === laneId);
const options = scenarioId => ({ lanes, laneId, scenarioId });
const expectation = scenarioId => materialise(options(scenarioId));
const capture = id => captureScenario(fixture, fixture.scenarios.find(scenario => scenario.id === id));
const rows = id => JSON.parse(expectation(id).tree.get("project/stdout"));
const directories = dir => readdirSync(dir, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name).sort();

// Every case seeds its own scratch project and receives its own store, so the sharded run may split
// this file across workers: as one unit, its three replays of the 150 captures ran past the gate's 45-minute
// unit limit (209/F-04). Remove this export the moment a case starts relying on an earlier one's state.
export const independentCases = true;

function scratch(run) {
  const root = mkdtempSync(path.join(tmpdir(), "work-stream-drift-"));
  try {
    cpSync(path.join(DEFAULT_BASELINE_ROOT, laneId), path.join(root, laneId), { recursive: true });
    run(root);
  } finally { rmSync(root, { recursive: true, force: true }); }
}

export const workStreamTests = [
  ...lanes.flatMap(lane => lane.scenarios.map(scenario => ({
    name: `208/05 explicit files [${lane.id}/${scenario.id}]`,
    run: () => assertWorkStream(lanes, lane, scenario, "files", matrixDriver),
  }))),
  ...lanes.flatMap(lane => lane.scenarios.map(scenario => ({
    name: `205 ${scenario.entry.title} [${lane.id}/${scenario.id}]`,
    async run() {
      const selected = { lanes, laneId: lane.id, scenarioId: scenario.id };
      await assertWorkStream(lanes, lane, scenario, undefined, matrixDriver);
      if (scenario.entry.observe) {
        const { tree } = materialise(selected);
        for (const [index, query] of scenario.entry.observe.entries()) {
          const rows = JSON.parse(tree.get(`project/observation-${index + 1}/stdout`));
          assert.ok(Array.isArray(rows) && rows.length > 0, `${scenario.id}: ${query} must preserve its JSON output`);
        }
      }
    },
  }))),
  // 209/05 — the same accepted captures over a selected board: the shipped Azure definition over
  // the recorded board, and a project's own second board. Every case but archive matches its
  // file baseline byte for byte; archive is refused as local-only and leaves the stream unchanged.
  // 219/03 adds the Linear example over a recorded Linear workspace as a third board.
  ...["azure", "alternate", "linear"].flatMap(store => lanes.flatMap(lane => lane.scenarios.map(scenario => ({
    name: `209/05 ${store} board [${lane.id}/${scenario.id}]`,
    async run() {
      if (scenario.entry.argv[0] !== "archive") return assertWorkStream(lanes, lane, scenario, store, matrixDriver);
      // Linear archives clear board-held files. The other boards refuse a local archive.
      if (store === "linear") {
        if (scenario.entry.mode !== "write") return assertWorkStream(lanes, lane, scenario, store, matrixDriver);
        return assertArchiveClearsBoardHeld(lane, scenario, store);
      }
      const { tree } = await captureWorkStream(lane, scenario, { store, driver: matrixDriver });
      const answer = scenario.format === "json" ? tree.get("project/stdout") : tree.get("project/stderr");
      assert.match(answer, scenario.format === "json" ? /work-board-archive-local-only/ : /only in local file mode/);
      assert.deepEqual(tree.get("project/stream/inventory.json"), tree.get("project/before/inventory.json"));
    },
  })))),
  { name: "205/00 · family and case registration agrees with the baseline inventory", run() {
    assert.deepEqual(directories(DEFAULT_BASELINE_ROOT).filter(id => id.startsWith("work-stream-")), lanes.map(lane => lane.id).sort());
    for (const lane of lanes) assert.deepEqual(directories(path.join(DEFAULT_BASELINE_ROOT, lane.id)), lane.scenarios.map(s => s.id).sort());
  } },
  { name: "205/00 E2 · The fixture distinguishes both lifecycle vocabularies", run() {
    const items = rows("inventory");
    assert.deepEqual(new Set(items.map(item => item.type)), new Set(["milestone", "story", "task", "chore", "spike", "uat", "prototype"]));
    assert.deepEqual(items.filter(i => i.type === "prototype").map(i => [i.ref,i.status]), [["15","active"],["16","paused"],["17","done"],["18","abandoned"]]);
    assert.deepEqual(new Set(items.filter(i => i.type !== "prototype" && i.status).map(i => i.status)), new Set(["not-started","in-progress","blocked","in-review","done"]));
    assert.deepEqual(rows("ready").wave.map(i => i.ref), ["10/00"]);
    assert.deepEqual(rows("blocked").waitingOn, ["10/00"]);
    assert.equal(items.find(i => i.ref === "30").archived, true);
    assert.match(expectation("seed").tree.get("project/stream/files/11_chore_labels/CHORE.md"), /depends: \[30\]/);
  } },
  { name: "205/00 Copies expose each numbered or unnumbered identity in two fresh copies", run() {
    for (const [id,slug] of [["identity-child","pack"], ["identity-backlog","queued"], ["identity-archive","ledger"]]) {
      const a = capture(id), b = capture(id);
      assert.deepEqual(a.tree,b.tree);
      assert.equal(JSON.parse(a.tree.get("project/stdout"))[0].slug,slug);
    }
  } },
  { name: "205/00 E4 · An unchanged capture reproduces the same baseline twice", run() {
    const expected = expectation("text-list");
    for (let i = 0; i < 2; i++) {
      const actual = capture("text-list");
      assert.deepEqual(actual.tree, expected.tree);
      assert.equal(actual.steps, expected.steps);
      assert.ok(actual.tree.get("project/stdout").endsWith("\n"));
    }
  } },
  { name: "205/00 E6 · Replaying a mutation under a different work root preserves its delta", run() {
    const normal = capture("tail"), relocated = capture("relocated");
    assert.deepEqual(normal.tree, relocated.tree);
    assert.ok(normal.tree.has("project/stream/files/31_chore_queued/CHORE.md"));
    assert.ok(normal.tree.has("project/before/files/backlog/chore_queued/CHORE.md"));
  } },
  ...[
    ["E5 · A single changed byte identifies the affected artifact", "seed", "stream/files/19_chore_receipt/evidence/note.txt", text => text.replace(" \n", "\n")],
    ["E5 · A single changed byte identifies the affected artifact", "seed", "stream/files/19_chore_receipt/evidence/sample.bin", () => "Af8BgA==\n"],
    ["A normal comparison exposes drift without updating", "text-list", "stdout", text => text + "\n"],
    ["A normal comparison exposes drift without updating", "seed", "stream/inventory.json", text => text.replace("19_chore_receipt/evidence/empty", "lost")],
  ].map(([title, scenarioId, artifact, change]) => ({
    name: `205/00 ${title} [${artifact}]`,
    run() { scratch(root => {
      const file = path.join(root, laneId, scenarioId, "project", artifact + ".golden");
      const old = readFileSync(file, "utf8"), edited = change(old);
      assert.notEqual(edited, old);
      writeFileSync(file, edited);
      const result = compareScenario({ ...options(scenarioId), root });
      assert.equal(result.passed, false);
      assert.ok(result.report.includes(artifact));
      assert.ok(result.report.includes(scenarioId));
      assert.equal(readFileSync(file, "utf8"), edited);
    }); },
  })),
  { name: "205/00 A normal comparison exposes drift without updating [missing baseline]", run() { scratch(root => {
    rmSync(path.join(root, laneId, "text-list", "steps.golden"));
    const result = compareScenario({ ...options("text-list"), root });
    assert.equal(result.passed, false);
    assert.match(result.report, /text-list.*has no baseline/);
  }); } },
];

async function selectedAzureFixture(itemCount, run) {
  const root = mkdtempSync(path.join(tmpdir(), "aof-selected-azure-"));
  try {
    const dir = path.join(root, ".aof", "boards");
    mkdirSync(dir, { recursive: true });
    const items = Array.from({ length: itemCount }, (_, i) => azureItem(i + 1));
    items.push(azureItem(itemCount + 1));
    items.at(-1).fields["System.AreaPath"] += "\\Neighbour";
    const last = items.at(-2);
    last.fields["System.WorkItemType"] = "User Story";
    last.fields[azureDefinition().mappings.fields.ref] = "410/00";
    last.relations = [];
    const manifest = structuredClone(azureDefinition());
    manifest.adapter = "./fixture.mjs";
    writeFileSync(path.join(dir, "board.yaml"), JSON.stringify(manifest));
    const config = { work: { store: { manifest: ".aof/boards/board.yaml" } } };
    writeFileSync(path.join(root, ".aof/aof.config.json"), JSON.stringify(config));
    const support = new URL("./fixtures/work-stream/azure-adapter.test-support.mjs", import.meta.url).href;
    const edges = [
      { source: { id: 410 }, target: { id: itemCount }, rel: "System.LinkTypes.Hierarchy-Forward" },
      { source: { id: 1 }, target: { id: itemCount }, rel: "System.LinkTypes.Dependency-Forward" },
    ];
    writeFileSync(path.join(dir, "fixture.mjs"), `
      import { azureRecording } from ${JSON.stringify(support)};
      const { adapter } = await azureRecording({ items: ${JSON.stringify(items)}, edges: ${JSON.stringify(edges)} });
      export const { readItems, readChanges, applyChanges, accessProbe, copyAttachment } = adapter;
      export { setup } from ${JSON.stringify(new URL("../../packages/work/assets/boards/azure-devops/setup.mjs", import.meta.url).href)};
    `);
    const env = { ...process.env, AOF_GLOBAL_HOME: path.join(root, "home") };
    const workspace = await defaultApplication.loadWorkspace(root, undefined, { env });
    await run(workspace, { workspace, globalWorkStoreOptions: { env } });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

workStreamTests.push(
  { name: "209/01 task00 E1 and task01 E3 · Selected Azure board reports the whole area, ranks and cross-batch relations", async run() {
    await selectedAzureFixture(2505, async (workspace, ctx) => {
      const { rows } = await defaultApplication.invoke("work:find", { query: "410" }, ctx);
      assert.equal(rows[0].type, "milestone");
      assert.equal(rows[0].status, "in-progress");
      const store = resolveWorkItemStore(workspace);
      const full = await store.readItems({});
      assert.equal(full.items.length, 2505);
      assert.equal(new Set(full.items.map(item => item.id)).size, 2505);
      assert.deepEqual(full.items.slice(-2).map(item => [item.id, item.rank]), [[2504, 2504], [2505, 2505]]);
      assert.equal(full.items.at(-1).parent, "410");
      assert.deepEqual(full.items.at(-1).depends, ["1"]);
      const snapshot = await store.snapshot();
      const feature = await snapshot.read("410");
      assert.equal(feature.boardId, 410);
      assert.equal(feature.revision, 8);
    });
  } },
  { name: "209/01 task00 E2 · Missing Blocked state prevents a board mutation", async run() {
    const { adapter, requests } = await azureRecording({ missingState: "Blocked" });
    await assert.rejects(adapter.applyChanges({ changes: [{ id: 410, expectedRevision: 8 }] }), /User Story.*Blocked/);
    assert.ok(requests.every(request => ["GET"].includes(request.method)));
  } },
  { name: "209/01 task00 E9 · Personal account header and token expiry reach the recorded HTTP boundary", async run() {
    const fixture = await azureRecording();
    const { adapter } = fixture;
    await adapter.readItems({ ids: [410] });
    fixture.advance(5);
    await adapter.readItems({ ids: [410] });
    assert.equal(fixture.mints(), 1);
    fixture.advance(26);
    const fresh = await adapter.readItems({ ids: [410] });
    assert.equal(fixture.mints(), 2);
    assert.doesNotMatch(JSON.stringify(fresh), /fixture-access/);
    fixture.advance(31);
    fixture.signOut();
    const before = fixture.requests.length;
    await assert.rejects(adapter.readItems({ ids: [410] }), error => error.code === "azure-board-auth" && !error.message.includes("fixture-access"));
    assert.equal(fixture.requests.length, before);
  } },
  { name: "209/01 task01 E4 · A targeted read accounts for every missing ID without a whole-area query", async run() {
    const { adapter, requests } = await azureRecording({ items: [azureItem(410)] });
    const reply = await adapter.readItems({ ids: [410, 411] });
    assert.deepEqual(reply.items.map(({ id, revision }) => [id, revision]), [[410, 8]]);
    assert.deepEqual(reply.missingIds, [411]);
    assert.equal(requests.filter(request => request.endpoint === "wit/wiql").length, 0);
    assert.deepEqual(requests.find(request => request.endpoint === "wit/workitemsbatch").body.ids, [410, 411]);
  } },
  ...["milestone", "story", "task", "chore", "spike", "uat", "prototype"].map(type => ({
    name: `209/01 task01 · ${type} round-trips each mapped state and membership`, async run() {
      const values = Object.keys(azureDefinition().mappings.states[type]).flatMap(status =>
        ["active", "backlog", "archived"].map(membership => ({ type, status, membership })));
      const { adapter } = await azureRecording({ items: [] });
      const changes = values.map((value, i) => ({ ...value, key: `k${i}`, ref: String(i + 1), title: `Case ${i}` }));
      const { results } = await adapter.applyChanges({ changes });
      assert.ok(results.every(result => result.outcome === "applied"));
      const { items } = await adapter.readItems({ ids: results.map(result => result.id) });
      assert.deepEqual(items.map(({ type, status, membership }) => ({ type, status, membership })), values);
      assert.ok(items.every(item => item.fault == null));
    },
  })),
  { name: "209/01 task01 · An unmapped board status identifies the affected item", async run() {
    const { adapter } = await azureRecording({ items: [azureItem(410, { type: "story", status: "Foreign" })] });
    const { items: [item] } = await adapter.readItems({ ids: [410] });
    assert.equal(item.status, undefined);
    assert.match(item.fault.message, /410.*Foreign/);
  } },
  { name: "209/01 task02 E5 and E6 · Each guarded update reports its own outcome", async run() {
    const fixture = await azureRecording({ items: [azureItem(410), azureItem(411, { revision: 4 })] });
    const { adapter } = fixture;
    const result = await adapter.applyChanges({ changes: [
      { key: "k1", id: 410, expectedRevision: 8, type: "milestone", status: "in-review", parentId: 411, rank: 40 },
      { key: "k2", id: 411, expectedRevision: 3, type: "milestone", status: "done" },
    ] });
    assert.deepEqual(result.results, [
      { key: "k1", id: 410, revision: 9, outcome: "applied" },
      { key: "k2", id: 411, outcome: "refused", code: "azure-board-stale" },
    ]);
    const stale = await adapter.applyChanges({ changes: [{ key: "k3", id: 410, expectedRevision: 8, type: "milestone", status: "done" }] });
    assert.equal(stale.results[0].code, "azure-board-stale");
    const { items } = await adapter.readItems({ ids: [410, 411] });
    assert.deepEqual(items.map(({ id, revision, status, parentId }) => [id, revision, status, parentId]),
      [[410, 9, "in-review", 411], [411, 4, "in-progress", null]]);
    assert.deepEqual(fixture.requests.filter(request => request.method === "PATCH").map(request => request.body[0].value), [8, 3, 8]);
  } },
  { name: "209/01 task02 · A lost create acknowledgement retains the caller's correlation key", async run() {
    const { adapter, requests } = await azureRecording({ loseCreate: true });
    const { results } = await adapter.applyChanges({ changes: [{ key: "draft-17", type: "milestone", ref: "17", title: "Created", status: "not-started", membership: "active" }] });
    assert.deepEqual(results, [{ key: "draft-17", id: null, outcome: "unknown", code: "azure-board-transport" }]);
    const create = requests.find(request => request.endpoint.startsWith("wit/workitems/$"));
    assert.ok(create.body.some(entry => entry.path === "/fields/Custom.AofKey" && entry.value === "draft-17"));
    const { items } = await adapter.readItems({ keys: ["draft-17"] });
    assert.deepEqual(items.map(({ id, ref }) => [id, ref]), [[700, "17"]]);
  } },
  ...[false, true].map(hideAttachment => ({
    name: `209/01 task02 E12 · Upload is acknowledged only with item relation [relation=${!hideAttachment}]`, async run() {
      const { adapter, requests } = await azureRecording({ hideAttachment });
      const bytes = Buffer.from("flow");
      const result = await adapter.copyAttachment({ id: 410, name: "flow.png", bytes, contentKey: "hash", expectedRevision: 8 });
      assert.equal(bytes.toString(), "flow");
      assert.equal(result.outcome, hideAttachment ? "unknown" : "applied");
      assert.equal(requests.filter(request => request.endpoint === "wit/workitems/410" && request.method === "GET").length, 2);
      if (!hideAttachment) {
        assert.match(result.url, /attachments\/flow$/);
        const recovered = await adapter.copyAttachment({ id: 410, name: "flow.png", bytes, contentKey: "hash", expectedRevision: 8 });
        assert.equal(recovered.url, result.url);
        assert.equal(requests.filter(request => request.endpoint === "wit/attachments").length, 1);
      }
    },
  })),
  { name: "209/01 task03 E7 · Feed pagination preserves two revisions for one item and resumes", async run() {
    const fixture = await azureRecording();
    const reply = await fixture.adapter.readChanges({ cursor: "c17" });
    assert.equal(reply.cursor, "c18");
    assert.deepEqual(reply.changes.map(({ id, revision }) => [id, revision]), [[410, 9], [410, 10]]);
    await fixture.adapter.readChanges({ cursor: reply.cursor });
    const pages = fixture.requests.filter(request => request.endpoint === "wit/reporting/workitemrevisions");
    assert.deepEqual(pages.map(page => page.query.continuationToken), ["c17", "p2", "c18"]);
    assert.deepEqual(fixture.waits, [5_000]);
  } },
  { name: "209/01 task03 E8 · Expired cursors fail coverage and keep the operator's position", async run() {
    const { adapter } = await azureRecording({ oldCursor: true });
    assert.deepEqual(await adapter.readChanges({ cursor: "c17" }), { changes: [], cursor: "c17", coverage: false });
  } },
  ...[
    ["quiet", [], []],
    ["deletion", [{ id: 410, rev: 11, isDeleted: true }], [[410, 11, true]]],
    ["edit", [{ id: 410, rev: 12, fields: { "System.Title": "Edited" } }], [[410, 12, false]]],
  ].map(([state, feed, wanted]) => ({
    name: `209/01 task03 · The next five-second poll observes ${state}`, async run() {
      const fixture = await azureRecording();
      await fixture.adapter.readChanges({ cursor: "c17" });
      fixture.setFeed(feed.map(item => item.fields ? {
        ...item, fields: { ...item.fields, "System.AreaPath": azureDefinition().board.area },
      } : item));
      const reply = await fixture.adapter.readChanges({ cursor: "c18" });
      assert.deepEqual(fixture.waits, [5_000]);
      assert.equal(reply.cursor, "c19");
      assert.deepEqual(reply.changes.map(({ id, revision, deleted }) => [id, revision, deleted]), wanted);
    },
  })),
);

// milestone 209 / story 05 — the board conformance outside the replay: the recorded board observed
// beside the repository, the second adapter's boundary, and the loop driven end to end over a
// board, through a conflict and its resync. These cases run this lane's verbs, so they live in its
// suite rather than a sibling (209/F-02).
const repo = fileURLToPath(new URL("../../", import.meta.url));
const cli = path.join(repo, "packages/core/bin/aof.mjs");
const recordedBoard = project => path.join(project, ".aof/boards/recorded-board.json");
const boardDefinition = project => JSON.parse(readFileSync(path.join(project, ".aof/boards/board.yaml"), "utf8"));

async function project(store, run) {
  const root = mkdtempSync(path.join(tmpdir(), "aof-board-workflow-"));
  try {
    const home = path.join(root, "home");
    const work = seedProject(root, { store });
    return await run({ root, home, work, aof: (...argv) => spawnCliSync(process.execPath, [cli, "work", ...argv], {
      cwd: root, encoding: "utf8", windowsHide: true, env: { ...process.env, AOF_GLOBAL_HOME: home, NODE_NO_WARNINGS: "1" },
    }) });
  } finally { rmSync(root, { recursive: true, force: true }); }
}

function filesUnder(dir) {
  const files = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules") continue;
    const target = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...filesUnder(target));
    else files.push([target, statSync(target).mtimeMs]);
  }
  return files;
}

workStreamTests.push(
  { name: "209/05 task00 E2 · A status change is observed on the recorded board and in the repository", async run() {
    await project("azure", async ({ root, home, work, aof }) => {
      const published = await publishSeed(root, home);
      assert.ok(published.includes("16"), "the seed's prototypes are linked");
      const before = exportStream(work);
      const moved = aof("status", "16", "active", "--json");
      assert.equal(moved.status, 0, moved.stderr);
      const items = exportBoard(recordedBoard(root), boardDefinition(root)).filter(item => item.ref === "16");
      assert.equal(items.length, 1, "one board item for 16");
      assert.equal(items[0].status, "active");
      const after = exportStream(work);
      const record = [...after.files].find(([name, text]) => name.startsWith("16_") && /^status:/m.test(text));
      assert.match(record[1], /status: active/, "the local record moved with the board");
      assert.notDeepEqual(after, before);
    });
  } },
  { name: "219/00 task03 E11 · An Azure status change sends one guarded write and no read before it", async run() {
    await project("azure", async ({ root, home, aof }) => {
      await publishSeed(root, home);
      const { id } = exportBoard(recordedBoard(root), boardDefinition(root)).find(item => item.ref === "16");
      const before = boardState(recordedBoard(root));
      const revision = before.items[id].rev;
      const moved = aof("status", "16", "active", "--json");
      assert.equal(moved.status, 0, moved.stderr);
      const after = boardState(recordedBoard(root));
      const requests = after.requests.slice(before.requests.length);
      const writes = requests.filter(request => request.method !== "GET" && request.endpoint.startsWith("wit/workitems/"));
      assert.deepEqual(writes, [{ method: "PATCH", endpoint: `wit/workitems/${id}`, state: boardDefinition(root).mappings.states.prototype.active, expectedRevision: revision }]);
      // Shared execution reads one linked item by ID (`readItems({ ids: [id] })`, a batch of one);
      // the whole-board snapshot and the adapter's own relation lookup inside the write are 209's.
      const preceding = requests.slice(0, requests.indexOf(writes[0]));
      assert.deepEqual(preceding.filter(request => request.endpoint === "wit/workitemsbatch" && request.ids.length === 1 && request.ids[0] === id), [],
        `no read of ${id} precedes the guarded write`);
      assert.deepEqual(requests.slice(requests.indexOf(writes[0]) + 1).filter(request => request.endpoint === "wit/workitemsbatch").map(request => request.ids), [[id]],
        "the readback after it is the one read of the item by ID");
      assert.equal(after.items[id].rev, revision + 1);
      const [journal] = readdirSync(path.join(root, ".aof/board-state")).filter(name => name.endsWith(".json"));
      const entry = Object.values(JSON.parse(readFileSync(path.join(root, ".aof/board-state", journal), "utf8")).links).find(link => link.ref === "16");
      assert.equal(entry.revision, revision + 1, "the readback is acknowledged");
    });
  } },
  { name: "209/05 task00 · The file-mode lanes still run beside the board lanes", run() {
    const count = prefix => workStreamTests.filter(test => test.name.startsWith(prefix)).length;
    assert.equal(count("205 "), 150, "the 150 accepted 205 captures still run over files");
    assert.equal(count("208/05 explicit files "), 150);
    assert.equal(count("209/05 azure board "), 150);
    assert.equal(count("209/05 alternate board "), 150);
    assert.equal(count("209/05 linear board "), 150, "219/03: the Linear board lane holds one case per accepted capture");
  } },
  { name: "209/05 task00 · The recordings carry no credentials", async run() {
    await project("azure", async ({ root, home, aof }) => {
      await publishSeed(root, home);
      assert.equal(aof("list", "--json").status, 0);
      const texts = [readFileSync(new URL("./fixtures/work-stream/azure-recordings.json", import.meta.url), "utf8"), readFileSync(recordedBoard(root), "utf8")];
      for (const text of texts) {
        assert.doesNotMatch(text, /authorization|bearer|accessToken|recorded-access/i);
      }
      assert.ok(boardState(recordedBoard(root)).requests.length > 0, "the board answered recorded requests");
    });
  } },
  { name: "209/05 task01 · The alternate adapter needs no provider code in AOF and changes nothing under packages/", async run() {
    const before = filesUnder(path.join(repo, "packages"));
    await project("alternate", async ({ root, home, aof }) => {
      const shim = readFileSync(path.join(root, ".aof/boards/adapter.mjs"), "utf8");
      const adapter = readFileSync(new URL("./fixtures/work-stream/alternate-board.mjs", import.meta.url), "utf8");
      const specifiers = [...(shim + adapter).matchAll(/\bfrom\s+("[^"]+"|'[^']+')/g)].map(match => match[1]);
      assert.ok(specifiers.length > 0);
      assert.ok(specifiers.every(specifier => !/azure/i.test(specifier)), `nothing from the Azure example is imported: ${specifiers.join(", ")}`);
      const exported = Object.keys(await import(path.join(root, ".aof/boards/adapter.mjs"))).sort();
      assert.deepEqual(exported, ["applyChanges", "readChanges", "readItems"]);
      await publishSeed(root, home);
      const listed = aof("list", "--json");
      assert.equal(listed.status, 0, listed.stderr);
      assert.ok(JSON.parse(readFileSync(path.join(root, ".aof/boards/alternate-board.json"), "utf8")).cards.length > 0, "the second board holds the published cards");
    });
    assert.deepEqual(filesUnder(path.join(repo, "packages")), before, "no file under packages/ was written or rebuilt");
  } },
  { name: "209/05 task02 E4 and E5 · The loop drives a story over the board, halts on a competing edit and resumes after resync", async run() {
    const fx = await loopFixture({ storyStatus: "not-started" });
    try {
      const selection = selectBoard(fx.projectRoot, "azure");
      fx.workspace.config.work.store = selection;
      writeFileSync(fx.workspace.configPath, JSON.stringify(fx.workspace.config));
      const workspace = bindWorkItemStore(fx.workspace);
      const ctx = { ...fx.ctx, workspace };
      const published = await defaultApplication.invoke("work:publish-board", { ref: "03", refinementComplete: true, descendants: true }, ctx);
      assert.equal(published.published, true);
      const env = { ...process.env, AOF_GLOBAL_HOME: process.env.AOF_GLOBAL_HOME, NODE_NO_WARNINGS: "1" };
      const session = (status) => spawnCliSync(process.execPath, [cli, "work", "status", "03/01", status], { cwd: fx.projectRoot, encoding: "utf8", env });
      const storyId = () => exportBoard(recordedBoard(fx.projectRoot), boardDefinition(fx.projectRoot)).find(item => item.ref === "03/01").id;
      const states = () => boardState(recordedBoard(fx.projectRoot)).requests
        .filter(request => request.method === "PATCH" && request.endpoint === `wit/workitems/${storyId()}` && request.state).map(request => request.state);

      // E5 first half: a teammate's edit lands before the build writes, so the build's guarded
      // status write is stale, the conflict is recorded, and the loop halts before its next phase.
      const state = boardState(recordedBoard(fx.projectRoot));
      state.edits = [{ id: storyId(), fields: { "System.Title": "Renamed upstream" } }];
      writeFileSync(recordedBoard(fx.projectRoot), JSON.stringify(state));
      const halted = await runCollected({ scope: "03" }, { ...ctx, agentSessionDriverOptions: completingDriver(fx).options });
      assert.equal(halted.state.act.stop, "board-conflict", halted.lines.join("\n"));
      assert.equal(halted.state.act.producer, "work-store:work-board-conflict");
      const stale = session("in-review");
      assert.notEqual(stale.status, 0);
      assert.match(stale.stdout + stale.stderr, /changed on the board at revision \d+\. Run "aof work board resync 03\/01"/);

      const resynced = await defaultApplication.invoke("work:resync-board", { ref: "03/01" }, ctx);
      assert.equal(resynced.resynced, true);
      assert.equal(exportBoard(recordedBoard(fx.projectRoot), boardDefinition(fx.projectRoot)).find(item => item.ref === "03/01").title, "Ready");

      // E4 and E5's second half: resumed, the loop drives the story through build and review, and
      // each status change the run and its sessions make reaches the board in that order.
      const driver = completingDriver(fx, { onCommand: (command) => {
        if (command.startsWith("/aof:build")) session("in-review");
        if (command.startsWith("/aof:verify")) session("done");
      } });
      const resumed = await runCollected({ scope: "03" }, { ...ctx, agentSessionDriverOptions: driver.options });
      assert.notEqual(resumed.state.act.stop, "board-conflict", resumed.lines.join("\n"));
      assert.ok(driver.typed.some(command => command.startsWith("/aof:build")), "the loop drove the next phase");
      const mapped = boardDefinition(fx.projectRoot).mappings.states.story;
      const sequence = states();
      assert.deepEqual(sequence.slice(-2), [mapped["in-review"], mapped.done], `the board saw ${sequence.join(" → ")}`);
      assert.ok(sequence.includes(mapped["in-progress"]), "the build's start reached the board");
      assert.match(readFileSync(path.join(fx.storyDir, "STORY.md"), "utf8"), /status: done/, "the local record moved with it");
    } finally {
      await fx.cleanup();
    }
  } },
);

// milestone 219 / story 01 — the Linear example: the definition, module and GraphQL transport under
// fixtures/work-stream/linear/, driven over a recorded Linear workspace. `linear` runs a case over
// the adapter itself; `linearProject` selects the example in a scratch project whose adapter shim
// wraps the same recording, so the public verbs and the store reach it as they would a real board.
const L = {
  p16: "16a6b7c8-0d6f-4f7e-9a51-2c0e1b7d9f16", p17: "4b2c6a3e-0d6f-4f7e-9a51-2c0e1b7d9f10", p18: "18b2c3d4-0d6f-4f7e-9a51-2c0e1b7d9f18",
  i1700: "a1700000-7b4d-4c1a-9e2f-5a6b7c8d9e00", i1701: "a1701000-7b4d-4c1a-9e2f-5a6b7c8d9e01", i1702: "3f1c9a2e-7b4d-4c1a-9e2f-5a6b7c8d9e01",
  i1703: "a1703000-7b4d-4c1a-9e2f-5a6b7c8d9e03", i1603: "a1603000-7b4d-4c1a-9e2f-5a6b7c8d9e03",
};

async function linear(run, options = {}) {
  const home = mkdtempSync(path.join(tmpdir(), "aof-linear-"));
  try {
    return await run(await linearRecording({ home, ...options }), home);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
}

const linearChange = ({ key, ref, type = "story", title = "item", status = "not-started", rank, membership = "active", parentId = null, dependsIds = [], id }) => ({
  key, ...(id == null ? { correlationKey: key } : { id }), type, ref, title, status,
  rank: rank === undefined ? (membership === "backlog" ? null : Number(String(ref).split("/").at(-1))) : rank, membership, parentId, dependsIds,
});
const mutationsOf = recording => recording.mutations().map(entry => entry.operation);

const workDoc = (type, number, slug, title, status, parent) => [
  "---", `type: ${type}`, `number: ${number}`, `slug: ${slug}`, ...(parent ? [`parent: ${parent}`] : []),
  `status: ${status}`, `title: "${title}"`, "depends: []", "schema: 1", "created: 2026-12-04", "updated: 2026-12-04", "---", "",
].join("\n");

async function linearProject(run, { options = {}, storyStatus = "not-started", storyKey } = {}) {
  const root = realpathSync(mkdtempSync(path.join(tmpdir(), "aof-linear-project-")));
  try {
    const home = path.join(root, "home");
    const env = { ...process.env, AOF_GLOBAL_HOME: path.join(root, "global") };
    const boards = path.join(root, ".aof", "boards");
    mkdirSync(boards, { recursive: true });
    writeFileSync(path.join(boards, "board.yaml"), JSON.stringify({ ...await linearDefinition(), adapter: "./shim.mjs" }));
    const support = new URL("./fixtures/work-stream/linear-adapter.test-support.mjs", import.meta.url).href;
    writeFileSync(path.join(boards, "shim.mjs"), `
      import { linearRecording } from ${JSON.stringify(support)};
      export const recording = await linearRecording(${JSON.stringify({ home, ...options })});
      recording.calls = [];
      const call = (op, input) => { recording.calls.push({ op, input: structuredClone(input) }); return recording.adapter[op](input); };
      export const readItems = input => call("readItems", input);
      export const readChanges = input => call("readChanges", input);
      export const applyChanges = input => call("applyChanges", input);
      export const previewChanges = input => call("dryRun", input);
      export const accessProbe = input => call("accessProbe", input);
      export const setup = input => recording.setup(input);
      export const readDocuments = input => call("readDocuments", input);
      export const writeDocuments = input => call("writeDocuments", input);
    `);
    writeFileSync(path.join(root, ".aof", "aof.config.json"), JSON.stringify({ work: { dir: "./wiki/work", store: { manifest: ".aof/boards/board.yaml" } } }));
    cpSync(fileURLToPath(new URL("../../.aof/templates/work/milestone", import.meta.url)), path.join(root, ".aof/templates/work/milestone"), { recursive: true });
    const milestone = path.join(root, "wiki/work/17_milestone_checkout");
    const story = path.join(milestone, "stories/02_story_pay-by-card");
    mkdirSync(story, { recursive: true });
    writeFileSync(path.join(milestone, "SPEC.md"), workDoc("milestone", "17", "checkout", "Checkout", "in-progress"));
    writeFileSync(path.join(story, "STORY.md"), workDoc("story", "02", "pay-by-card", "Pay by card", storyStatus, "17"));
    if (storyKey) writeFileSync(path.join(story, ".aof-board-key"), storyKey + "\n");
    const workspace = await defaultApplication.loadWorkspace(root, undefined, { env });
    const ctx = { workspace, globalWorkStoreOptions: { env }, effectsJournalOptions: { env } };
    const invoke = (id, input) => defaultApplication.invoke(id, input, ctx);
    // The store imports the shim first, so the recording it holds is the one this case reads.
    await boardAccess(workspace);
    await resolveWorkItemStore(workspace).boardCapabilities();
    const { recording } = await import(pathToFileURL(path.join(boards, "shim.mjs")).href);
    return await run({ root, home, workspace, ctx, invoke, recording });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

workStreamTests.push(
  // task 00 — sign-in
  { name: "219/01 task00 E1 · The app token is minted once and reused until it expires", run: () => linear(async recording => {
    await recording.adapter.readItems({});
    await recording.adapter.readItems({});
    const grants = recording.requests.filter(entry => entry.endpoint === "oauth/token");
    assert.deepEqual(grants, [{ endpoint: "oauth/token", grant: "client_credentials", scope: "read,write,initiative:read,initiative:write" }]);
    const reads = recording.requests.filter(entry => entry.endpoint === "graphql");
    assert.ok(reads.length > 1 && reads.every(entry => entry.token === 1), "every read carries the one app token");
  }) },
  { name: "219/01 task00 E2 · Missing credentials are named before any request", run: () => linearProject(async ({ invoke, recording, home }) => {
    const answer = await invoke("work:board-access", {});
    assert.deepEqual([answer.ok, answer.stage, answer.code], [false, "sign-in", "linear-board-auth-missing"]);
    assert.ok(answer.message.includes(path.join(home, ".aof", "credentials", "linear.json")), answer.message);
    assert.deepEqual(recording.requests, [], "no request reaches Linear");
  }, { options: { credentials: false } }) },
  { name: "219/01 task00 E3 · A rotated secret is re-minted once and then named as refused", run: () => linearProject(async ({ invoke, recording }) => {
    assert.equal((await invoke("work:board-access", {})).ok, true);
    recording.rotateSecret();
    const answer = await invoke("work:board-access", {});
    assert.deepEqual([answer.ok, answer.stage, answer.code], [false, "sign-in", "linear-board-auth-refused"]);
    assert.equal(recording.requests.filter(entry => entry.endpoint === "oauth/token").length, 2, "one re-mint after the 401");
    const text = JSON.stringify(answer);
    for (const secret of [FIXTURE_SECRET, ...recording.tokenValues()]) assert.ok(!text.includes(secret), "no secret or token in the answer");
  }) },
  { name: "219/01 task00 E4 · A team the app cannot see is a board-access failure, not a sign-in failure", run: () => linearProject(async ({ invoke }) => {
    const answer = await invoke("work:board-access", {});
    assert.deepEqual([answer.ok, answer.stage, answer.code], [false, "board", "linear-board-access"]);
    assert.match(answer.message, /\bENG\b/);
  }, { options: { hideTeam: true } }) },
  { name: "219/01 task00 E15 · The example keeps Linear-board items on control nodes", run: () => linearProject(async ({ workspace }) => {
    assert.equal(await boardAccess(workspace), "control");
  }) },
  ...[
    ["holds clientId and clientSecret, mode 0600", {}, "grant"],
    ["is missing", { remove: true }, /linear\.json/],
    ["is not valid JSON", { body: "{ not json" }, /linear\.json/],
    ["has no clientSecret", { body: JSON.stringify({ clientId: "fixture-linear-client-id" }) }, /clientSecret/],
    ["is readable by group or others on macOS or Linux", { mode: 0o644 }, /chmod 600/],
    ["is readable by others on Windows", { mode: 0o644, platform: "win32" }, "grant"],
  ].map(([state, file, answer]) => ({
    name: `219/01 task00 [outline] a credentials file that ${state} ${answer === "grant" ? "requests one grant" : "fails with linear-board-auth-missing"}`,
    run: () => linear(async (recording, home) => {
      if (file.remove) rmSync(path.join(home, ".aof", "credentials", "linear.json"));
      else if (file.body || file.mode) await writeLinearCredentials(home, file);
      const reading = recording.adapter.readItems({});
      if (answer === "grant") {
        await reading;
        assert.equal(recording.requests.filter(entry => entry.endpoint === "oauth/token").length, 1);
        return;
      }
      await assert.rejects(reading, error => error.code === "linear-board-auth-missing" && answer.test(error.message) && !error.message.includes(FIXTURE_SECRET));
      assert.deepEqual(recording.requests, [], "no grant is requested");
    }, { platform: file.platform ?? "darwin" }),
  })),
  ...[
    ["succeeds and the retried request succeeds", recording => recording.force401(1), "answers"],
    ["succeeds and the retried request is also 401", recording => recording.force401(2), "refused"],
    ["is refused", recording => { recording.force401(1); recording.refuseGrants(); }, "refused"],
  ].map(([grant, arrange, answer]) => ({
    name: `219/01 task00 [outline] a 401 whose new grant ${grant}: the adapter ${answer === "answers" ? "answers with the new token" : "fails with linear-board-auth-refused"}`,
    run: () => linear(async recording => {
      await recording.adapter.readItems({});
      arrange(recording);
      const reading = recording.adapter.readItems({});
      if (answer === "answers") {
        await reading;
        assert.equal(recording.requests.at(-1).token, 2, "the retried request carries the new token");
      } else {
        await assert.rejects(reading, { code: "linear-board-auth-refused" });
      }
      assert.equal(recording.requests.filter(entry => entry.endpoint === "oauth/token").length, 2, "at most one re-mint, never a third");
    }),
  })),
  { name: "219/01 task00 · No secret or token reaches a recording or a log", run: () => linear(async (recording, home) => {
    const captured = [];
    const capture = promise => promise.then(value => captured.push(JSON.stringify(value)), error => captured.push(`${error.code} ${error.message}`));
    await capture(recording.adapter.readItems({}));
    recording.force401(2);
    await capture(recording.adapter.readItems({}));
    recording.rotateSecret();
    await capture(recording.adapter.readItems({}));
    rmSync(path.join(home, ".aof", "credentials", "linear.json"));
    await capture(recording.adapter.readItems({}));
    const texts = [readFileSync(new URL("./fixtures/work-stream/linear-recordings.json", import.meta.url), "utf8"), JSON.stringify(recording.requests), ...captured];
    for (const secret of [FIXTURE_SECRET, ...recording.tokenValues()]) {
      for (const text of texts) assert.ok(!text.includes(secret), "no client secret or access token is found");
    }
    for (const text of texts) assert.doesNotMatch(text, /Bearer\s+\S|Authorization/i);
    assert.ok(recording.tokenValues().length >= 2, "the scan saw real tokens to look for");
  }) },

  // task 01 — team mapping
  { name: "219/01 task01 E5 · A milestone becomes a project and its story an issue in that project", run: () => linear(async recording => {
    const { results } = await recording.adapter.applyChanges({ changes: [linearChange({ key: L.p17, ref: "17", type: "milestone", title: "Checkout", status: "in-progress", rank: 17 })] });
    assert.equal(results[0].outcome, "applied");
    await recording.adapter.applyChanges({ changes: [linearChange({ key: L.i1702, ref: "17/02", title: "Pay by card", parentId: L.p17 })] });
    const project = recording.projects.get(L.p17);
    assert.deepEqual([project.name, project.teamIds, project.statusId, project.labelIds], ["17 · Checkout", ["team-eng"], recording.statusId("In Progress"), [recording.labelId("project", "milestone"), recording.repoLabelId("project")]]);
    const issue = recording.issues.get(L.i1702);
    assert.deepEqual([issue.title, issue.projectId, issue.parentId, issue.stateId, issue.labelIds], ["17/02 · Pay by card", L.p17, null, recording.stateId("Todo"), [recording.labelId("issue", "story"), recording.repoLabelId("issue")]]);
  }) },
  { name: "219/01 task01 E6 · A missing workflow state is named before anything is written", run: () => linear(async recording => {
    const { results } = await recording.adapter.applyChanges({ changes: [linearChange({ key: L.p17, ref: "17", type: "milestone", rank: 17 })] });
    assert.deepEqual([results[0].outcome, results[0].code], ["refused", "linear-board-mapping"]);
    assert.match(results[0].message, /no workflow state "Blocked" for issues/);
    assert.deepEqual(mutationsOf(recording), [], "no create or update reaches Linear");
  }, { missing: ["state:Blocked"] }) },
  { name: "219/01 task01 E7 · A backlog item is a backlog project with no order", run: () => linear(async recording => {
    const key = "d4e5f6a7-0d6f-4f7e-9a51-2c0e1b7d9f99";
    await recording.adapter.applyChanges({ changes: [linearChange({ key, ref: "dark-mode", type: "chore", title: "Dark mode", membership: "backlog" })] });
    const project = recording.projects.get(key);
    assert.deepEqual([project.statusId, project.sortOrder], [recording.statusId("Backlog"), null]);
    const [item] = (await recording.adapter.readItems({ ids: [key] })).items;
    assert.deepEqual([item.membership, item.backlog, item.number, item.rank, item.status], ["backlog", "", null, null, "not-started"]);
  }) },
  { name: "219/01 task01 E8 · A title without its ref prefix is reported as faulted", run: () => linear(async recording => {
    recording.add.project({ id: L.p17, ref: "17", title: "Checkout" });
    recording.add.issue({ id: L.i1702, ref: "17/02", title: "Pay by card", projectId: L.p17 });
    recording.teammate(L.i1702, { title: "Pay by card" });
    const item = (await recording.adapter.readItems({})).items.find(row => row.id === L.i1702);
    assert.equal(item.fault.code, "linear-board-record");
    assert.match(item.fault.message, new RegExp(`issue ${L.i1702} has a missing ref`));
  }) },
  ...[
    ["milestone", "17", "project", null], ["chore", "21", "project", null], ["spike", "22", "project", null], ["uat", "23", "project", null],
    ["prototype", "24", "project", null], ["story", "25", "project", null], ["story", "17/02", "issue", "17"],
  ].map(([type, ref, entity, parent]) => ({
    name: `219/01 task01 [outline] a ${type} ${ref} is a Linear ${entity} labelled with its Work type${parent ? `, in project ${parent}` : type === "story" ? ", as a standalone story" : ""}`,
    run: () => linear(async recording => {
      if (parent) recording.add.project({ id: L.p17, ref: "17", title: "Checkout" });
      const key = "e0000000-0d6f-4f7e-9a51-2c0e1b7d9f" + String(ref).replace("/", "").padStart(2, "0").slice(-2);
      const status = type === "prototype" ? "active" : "not-started";
      const { results } = await recording.adapter.applyChanges({ changes: [linearChange({ key, ref, type, status, parentId: parent ? L.p17 : null })] });
      assert.equal(results[0].outcome, "applied", JSON.stringify(results[0]));
      const raw = (entity === "issue" ? recording.issues : recording.projects).get(key);
      assert.deepEqual(raw.labelIds, [recording.labelId(entity, type), recording.repoLabelId(entity)]);
      if (parent) assert.equal(raw.projectId, L.p17);
      const [item] = (await recording.adapter.readItems({ ids: [key] })).items;
      assert.deepEqual([item.entity, item.type, item.ref, item.parent], [entity, type, ref, parent]);
    }),
  })),
  ...[
    ["the Blocked workflow state", "state:Blocked", /no workflow state "Blocked"/],
    ["the In Review workflow state", "state:In Review", /no workflow state "In Review"/],
    ["the In Review project status", "status:In Review", /no project status "In Review"/],
    ["the label group Work type", "label:Work type", /no label group "Work type"/],
    ["the label Work type/Research", "label:Work type/Research", /no label "Work type\/Research"/],
  ].map(([missing, key, named]) => ({
    name: `219/01 task01 [outline] a team lacking ${missing} refuses the first change with linear-board-mapping, writing nothing`,
    run: () => linear(async recording => {
      const { results } = await recording.adapter.applyChanges({ changes: [linearChange({ key: L.p17, ref: "17", type: "milestone", rank: 17 })] });
      assert.deepEqual([results[0].outcome, results[0].code], ["refused", "linear-board-mapping"]);
      assert.match(results[0].message, named);
      assert.deepEqual(mutationsOf(recording), []);
    }, { missing: [key] }),
  })),
  ...[
    ["milestone", "not-started", "status", "Planned"], ["milestone", "blocked", "status", "Blocked"], ["milestone", "done", "status", "Completed"],
    ["prototype", "paused", "status", "Paused"], ["prototype", "abandoned", "status", "Canceled"],
    ["story", "in-review", "state", "In Review"], ["story", "done", "state", "Done"],
  ].map(([type, status, place, linearName]) => ({
    name: `219/01 task01 [outline] a ${type} in status ${status} shows ${place === "state" ? "workflow state" : "project status"} ${linearName} and reads back ${status}`,
    run: () => linear(async recording => {
      if (type === "story") recording.add.project({ id: L.p17, ref: "17", title: "Checkout" });
      const key = type === "story" ? L.i1702 : L.p18;
      await recording.adapter.applyChanges({ changes: [linearChange({ key, ref: type === "story" ? "17/02" : "18", type, status, parentId: type === "story" ? L.p17 : null })] });
      const raw = type === "story" ? recording.issues.get(key) : recording.projects.get(key);
      assert.equal(place === "state" ? raw.stateId : raw.statusId, place === "state" ? recording.stateId(linearName) : recording.statusId(linearName));
      assert.equal((await recording.adapter.readItems({ ids: [key] })).items[0].status, status);
    }),
  })),

  // task 02 — reads and writes
  { name: "219/01 task02 E9 · A create whose reply was lost is found by its ID and never duplicated", run: () => linearProject(async ({ invoke, recording, home }) => {
    await writeLinearCredentials(home);
    assert.equal((await invoke("work:publish-board", { ref: "17", refinementComplete: true })).published, true);
    recording.loseReply("AofIssueCreate");
    await invoke("work:publish-board", { ref: "17", refinementComplete: true, descendants: true });
    const retried = await invoke("work:publish-board", { ref: "17", refinementComplete: true, descendants: true });
    assert.equal(retried.published, true);
    assert.deepEqual(recording.requests.filter(entry => entry.operation === "AofIssueCreate").map(entry => entry.variables.input.id), [L.i1702], "one create, carrying the board key");
    assert.ok(recording.requests.some(entry => entry.operation === "AofIssues" && entry.variables.filter?.id?.in?.includes(L.i1702)), "the retry read the issue by its ID");
    assert.deepEqual([...recording.issues.keys()], [L.i1702]);
  }, { storyKey: L.i1702 }) },
  { name: "219/01 task02 E10 · A relation change advances the revision even when updatedAt does not", run: () => linear(async recording => {
    recording.add.project({ id: L.p17, ref: "17", title: "Checkout" });
    recording.add.issue({ id: L.i1700, ref: "17/00", title: "Basket", projectId: L.p17, updatedAt: "2026-12-04T09:00:00Z" });
    recording.add.issue({ id: L.i1702, ref: "17/02", title: "Pay by card", projectId: L.p17, updatedAt: "2026-12-04T10:00:00Z" });
    recording.add.blocks({ blocker: L.i1700, blocked: L.i1702, at: "2026-12-04T10:05:00Z" });
    const [item] = (await recording.adapter.readItems({ ids: [L.i1702] })).items;
    assert.equal(item.revision, 1796378700000);
    assert.deepEqual(item.dependsIds, [L.i1700]);
  }) },
  { name: "219/01 task02 E11 · A story depending on a milestone is refused and previewed as not representable", run: () => linear(async recording => {
    recording.add.project({ id: L.p17, ref: "17", title: "Checkout" });
    recording.add.project({ id: L.p18, ref: "18", title: "Refunds" });
    recording.add.issue({ id: L.i1702, ref: "17/02", title: "Pay by card", projectId: L.p17 });
    const preview = await recording.adapter.dryRun({ changes: [
      { ...linearChange({ key: "17/02", ref: "17/02", parentId: "17", dependsIds: ["18"] }) },
      { ...linearChange({ key: "17", ref: "17", type: "milestone", rank: 17 }) },
      { ...linearChange({ key: "18", ref: "18", type: "milestone", rank: 18 }) },
    ] });
    const [refused] = preview.results[0].refused;
    assert.deepEqual([refused.relation, refused.key], ["depends", "18"]);
    assert.match(refused.reason, /17\/02 is an issue and 18 is a project/);
    assert.deepEqual(mutationsOf(recording), [], "nothing is written");
    const { results } = await recording.adapter.applyChanges({ changes: [linearChange({ key: L.i1702, id: L.i1702, ref: "17/02", parentId: L.p17, dependsIds: [L.p18] })] });
    assert.deepEqual([results[0].outcome, results[0].code], ["refused", "linear-board-relation-unsupported"]);
    assert.match(results[0].message, /17\/02.*\b18\b/);
  }) },
  { name: "219/01 task02 E12 · Linear's own rebalancing is not a teammate's edit", run: () => linear(async recording => {
    recording.add.project({ id: L.p17, ref: "17", title: "Checkout" });
    for (const [id, ref, order] of [[L.i1701, "17/01", 1], [L.i1702, "17/02", 2], [L.i1703, "17/03", 3]]) {
      recording.add.issue({ id, ref, title: ref, projectId: L.p17, sortOrder: order, updatedAt: "2026-12-04T08:00:00Z" });
    }
    const read = async () => (await recording.adapter.readItems({ ids: [L.i1701, L.i1702, L.i1703] })).items.map(item => [item.ref, item.rank, item.revision]);
    const before = await read();
    const { cursor } = await recording.adapter.readChanges({ cursor: "2026-12-04T09:00:00.000Z" });
    for (const [id, order] of [[L.i1701, 1], [L.i1702, 2.5], [L.i1703, 4]]) recording.issues.get(id).sortOrder = order;
    assert.deepEqual(await read(), before);
    assert.deepEqual((await recording.adapter.readChanges({ cursor })).changes, [], "the next poll sees nothing to stop on");
    recording.issues.get(L.i1703).sortOrder = 0;
    assert.notDeepEqual(await read(), before, "a real reorder still changes the ranks");
  }) },
  ...[
    ["milestone 18", "milestone 17", "projects"],
    ["story 17/01", "story 17/00", "issues"],
    ["story 17/01", "story 16/03", "issues"],
    ["story 17/01", "milestone 16", "refused"],
    ["milestone 18", "story 17/02", "refused"],
  ].map(([dependent, dependency, answer]) => ({
    name: `219/01 task02 [outline] ${dependent} depending on ${dependency} ${answer === "refused" ? "is refused with linear-board-relation-unsupported" : `becomes a relation between ${answer}`}`,
    run: () => linear(async recording => {
      recording.add.project({ id: L.p16, ref: "16", title: "Search" });
      recording.add.project({ id: L.p17, ref: "17", title: "Checkout" });
      recording.add.project({ id: L.p18, ref: "18", title: "Refunds" });
      recording.add.issue({ id: L.i1603, ref: "16/03", title: "Facets", projectId: L.p16 });
      recording.add.issue({ id: L.i1700, ref: "17/00", title: "Basket", projectId: L.p17 });
      recording.add.issue({ id: L.i1701, ref: "17/01", title: "Address", projectId: L.p17 });
      recording.add.issue({ id: L.i1702, ref: "17/02", title: "Pay by card", projectId: L.p17 });
      const ids = { "milestone 16": L.p16, "milestone 17": L.p17, "milestone 18": L.p18, "story 16/03": L.i1603, "story 17/00": L.i1700, "story 17/01": L.i1701, "story 17/02": L.i1702 };
      const [kind, ref] = dependent.split(" ");
      const change = linearChange({ key: ids[dependent], id: ids[dependent], ref, type: kind, parentId: kind === "story" ? L.p17 : null, dependsIds: [ids[dependency]] });
      const { results } = await recording.adapter.applyChanges({ changes: [change] });
      if (answer === "refused") {
        assert.deepEqual([results[0].outcome, results[0].code], ["refused", "linear-board-relation-unsupported"]);
        assert.deepEqual(mutationsOf(recording), []);
      } else if (answer === "projects") {
        assert.deepEqual(recording.projectRelations.map(relation => [relation.projectId, relation.relatedProjectId, relation.type]), [[L.p18, L.p17, "dependency"]]);
      } else {
        assert.deepEqual(recording.issueRelations.map(relation => [relation.issueId, relation.relatedIssueId, relation.type]), [[ids[dependency], ids[dependent], "blocks"]]);
      }
    }),
  })),
  ...[
    ["creates milestone 19", linearChange({ key: "19", ref: "19", type: "milestone", rank: 19 }), "representable"],
    ["moves 17/02 to in-review", linearChange({ key: "17/02", ref: "17/02", status: "in-review", parentId: "17" }), "representable"],
    ["gives 17/01 a dependency on milestone 16", linearChange({ key: "17/01", ref: "17/01", parentId: "17", dependsIds: ["16"] }), "relation"],
    ["creates a type the definition does not map", linearChange({ key: "20", ref: "20", type: "epic", rank: 20 }), "type"],
  ].map(([change, planned, answer]) => ({
    name: `219/01 task02 [outline] the dry run of a change that ${change} answers ${answer === "representable" ? "representable" : "not representable"} and Linear receives reads only`,
    run: () => linear(async recording => {
      const context = [linearChange({ key: "16", ref: "16", type: "milestone", rank: 16 }), linearChange({ key: "17", ref: "17", type: "milestone", rank: 17 })];
      const [result] = (await recording.adapter.dryRun({ changes: [planned, ...context] })).results;
      if (answer === "representable") assert.deepEqual([result.representable, result.refused], [true, []]);
      if (answer === "relation") assert.match(result.refused[0].reason, /17\/01 is an issue and 16 is a project/);
      if (answer === "type") assert.deepEqual([result.representable, /epic/.test(result.reason)], [false, true]);
      assert.deepEqual(mutationsOf(recording), []);
    }),
  })),
  { name: "219/01 task02 · A guarded update carries no revision precondition and is verified by readback", run: () => linearProject(async ({ invoke, recording, home }) => {
    await writeLinearCredentials(home);
    assert.equal((await invoke("work:publish-board", { ref: "17", refinementComplete: true, descendants: true })).published, true);
    const id = [...recording.issues.keys()][0];
    const from = recording.calls.length;
    const mutationsBefore = recording.mutations().length;
    await invoke("work:status", { ref: "17/02", status: "in-review" });
    // The status verb's whole-board snapshot (a read with no IDs) is 209's and precedes the guard;
    // what touches the linked item is the read before the write, the write and the readback.
    const calls = recording.calls.slice(from).filter(call => call.op === "applyChanges" || call.input?.ids != null).map(call => call.op === "applyChanges"
      ? [call.op, Object.hasOwn(call.input.changes[0], "expectedRevision")] : [call.op, call.input.ids]);
    assert.deepEqual(calls, [["readItems", [id]], ["applyChanges", false], ["readItems", [id]]]);
    assert.deepEqual(recording.mutations().slice(mutationsBefore).map(entry => entry.operation), ["AofIssueUpdate"]);
    assert.equal(recording.issues.get(id).stateId, recording.stateId("In Review"));
  }, { storyStatus: "in-progress" }) },
  // 219 F-12, live on VoiceVox: a write whose request never reached Linear left the item at the
  // revision AOF last acknowledged, and every retry answered work-board-values-unverified.
  { name: "219/01 task02 F-12 · An update that never reached Linear is written again on retry", run: () => linearProject(async ({ invoke, recording, home }) => {
    await writeLinearCredentials(home);
    assert.equal((await invoke("work:publish-board", { ref: "17", refinementComplete: true, descendants: true })).published, true);
    const id = [...recording.issues.keys()][0];
    recording.failBefore("AofIssueUpdate");
    await assert.rejects(invoke("work:status", { ref: "17/02", status: "in-review" }), error => error.code === "work-board-values-unverified");
    assert.equal(recording.issues.get(id).stateId, recording.stateId("In Progress"), "the first write never landed");
    await invoke("work:status", { ref: "17/02", status: "in-review" });
    assert.equal(recording.issues.get(id).stateId, recording.stateId("In Review"), "the retry wrote it");
  }, { storyStatus: "in-progress" }) },
  { name: "219/01 task02 F-12 · A teammate's change after an update that never landed stops the item for resync", run: () => linearProject(async ({ invoke, recording, home }) => {
    await writeLinearCredentials(home);
    assert.equal((await invoke("work:publish-board", { ref: "17", refinementComplete: true, descendants: true })).published, true);
    const id = [...recording.issues.keys()][0];
    recording.failBefore("AofIssueUpdate");
    await assert.rejects(invoke("work:status", { ref: "17/02", status: "in-review" }), error => error.code === "work-board-values-unverified");
    recording.advance(30);
    recording.teammate(id, { title: "17/02 · Pay by card or wallet" });
    await assert.rejects(invoke("work:status", { ref: "17/02", status: "in-review" }), error => error.code === "work-board-conflict");
    assert.equal(recording.issues.get(id).title, "17/02 · Pay by card or wallet", "the teammate's title is not overwritten");
    assert.equal((await invoke("work:resync-board", { ref: "17/02" })).resynced, true);
    await invoke("work:status", { ref: "17/02", status: "in-review" });
    assert.deepEqual([recording.issues.get(id).title, recording.issues.get(id).stateId], ["17/02 · Pay by card", recording.stateId("In Review")]);
  }, { storyStatus: "in-progress" }) },

  // task 03 — the change feed
  { name: "219/01 task03 E13 · A teammate's change is marked foreign and the overlap is never reported twice", run: () => linear(async recording => {
    recording.add.project({ id: L.p17, ref: "17", title: "Checkout" });
    recording.add.issue({ id: L.i1702, ref: "17/02", title: "Pay by card", projectId: L.p17, updatedAt: "2026-12-04T09:00:00Z" });
    recording.add.issue({ id: L.i1703, ref: "17/03", title: "Receipts", projectId: L.p17, updatedAt: "2026-12-04T09:00:00Z" });
    recording.teammate(L.i1702, { stateId: recording.stateId("In Progress") }, { at: "2026-12-04T10:00:30Z" });
    recording.teammate(L.i1703, { title: "17/03 · Emailed receipts" }, { at: "2026-12-04T10:01:00Z", actor: "app-user-aof" });
    const first = await recording.adapter.readChanges({ cursor: "2026-12-04T10:00:00Z" });
    assert.deepEqual(first.changes.map(change => [change.id, change.foreign === true]).sort(), [[L.i1702, true], [L.i1703, false]].sort());
    assert.equal(first.cursor, "2026-12-04T10:01:00.000Z");
    assert.deepEqual((await recording.adapter.readChanges({ cursor: first.cursor })).changes, []);
  }) },
  { name: "219/01 task03 E14 · A trashed issue is reported deleted", run: () => linear(async recording => {
    recording.add.project({ id: L.p17, ref: "17", title: "Checkout" });
    recording.add.issue({ id: L.i1702, ref: "17/02", title: "Pay by card", projectId: L.p17, updatedAt: "2026-12-04T09:00:00Z" });
    recording.teammate(L.i1702, { trashed: true }, { at: "2026-12-04T10:00:30Z" });
    const { changes } = await recording.adapter.readChanges({ cursor: "2026-12-04T10:00:00Z" });
    assert.deepEqual(changes.map(change => [change.id, change.deleted]), [[L.i1702, true]]);
    assert.deepEqual((await recording.adapter.readItems({ ids: [L.i1702] })).items, [], "a trashed issue is no longer read");
  }) },
  ...[
    ["a teammate retitles issue 17/02", r => r.teammate(L.i1702, { title: "17/02 · Pay by card or wallet" }, { at: "2026-12-04T10:00:30Z" }), [[L.i1702, false, true]]],
    ["the app moves issue 17/02 to In Review", r => r.teammate(L.i1702, { stateId: r.stateId("In Review") }, { at: "2026-12-04T10:00:30Z", actor: "app-user-aof" }), [[L.i1702, false, false]]],
    ["a teammate adds a blocks relation to issue 17/02", r => { r.add.blocks({ blocker: L.i1700, blocked: L.i1702, at: "2026-12-04T10:00:30Z" }); r.issues.get(L.i1702).history.push({ at: Date.parse("2026-12-04T10:00:30Z"), actor: "user-teammate" }); }, [[L.i1702, false, true]]],
    ["a teammate archives project 17", r => r.teammate(L.p17, { archivedAt: Date.parse("2026-12-04T10:00:30Z") }, { at: "2026-12-04T10:00:30Z" }), [[L.p17, true, false]]],
    ["a teammate changes project 18's status", r => r.teammate(L.p18, { statusId: r.statusId("Blocked") }, { at: "2026-12-04T10:00:30Z" }), [[L.p18, false, false]]],
    ["a teammate edits an issue in another team", r => r.teammate(L.i1603, { title: "elsewhere" }, { at: "2026-12-04T10:00:30Z" }), []],
  ].map(([change, act, report]) => ({
    name: `219/01 task03 [outline] when ${change}, the feed reports ${report.length ? `${report[0][1] ? "a deletion" : report[0][2] ? "a foreign change" : "a change not marked foreign"}` : "nothing"}`,
    run: () => linear(async recording => {
      const old = "2026-12-04T09:00:00Z";
      recording.add.project({ id: L.p17, ref: "17", title: "Checkout", updatedAt: old });
      recording.add.project({ id: L.p18, ref: "18", title: "Refunds", updatedAt: old });
      recording.add.issue({ id: L.i1700, ref: "17/00", title: "Basket", projectId: L.p17, updatedAt: old });
      recording.add.issue({ id: L.i1702, ref: "17/02", title: "Pay by card", projectId: L.p17, updatedAt: old });
      recording.add.issue({ id: L.i1603, ref: "16/03", title: "Facets", updatedAt: old, teamId: "team-ops" });
      act(recording);
      const { changes } = await recording.adapter.readChanges({ cursor: "2026-12-04T10:00:00Z" });
      // A project change carries no foreign mark until A5 shows its history names an actor (Q4).
      assert.deepEqual(changes.map(found => [found.id, found.deleted, found.foreign === true]), report);
    }),
  })),
  // F-05 (verify, 2026-12-06): a read by ID asked for pages of 50, which Linear prices at 10,000 points
  // for projects whatever they return, and software-factory's push ran out of the hourly budget.
  { name: "219/01 task02 F-05 · A read by ID asks for as many rows as it names", run: () => linear(async recording => {
    recording.add.project({ id: L.p17, ref: "17", title: "Checkout" });
    recording.add.issue({ id: L.i1702, ref: "17/02", title: "Pay by card", projectId: L.p17 });
    const before = recording.requests.length;
    await recording.adapter.readItems({ ids: [L.i1702] });
    const byId = recording.requests.slice(before).filter(entry => /^Aof(?:Issues|Projects)$/u.test(entry.operation ?? "") && entry.variables?.filter?.id?.in);
    assert.ok(byId.length >= 2, JSON.stringify(byId.map(entry => entry.operation)));
    for (const entry of byId) assert.equal(entry.variables.first, entry.variables.filter.id.in.length, `${entry.operation} asks for ${entry.variables.first} rows`);
    const documents = recording.requests.length;
    await recording.adapter.readDocuments({ items: [{ id: L.i1702, record: "STORY.md" }] });
    for (const entry of recording.requests.slice(documents).filter(row => /Documents$/u.test(row.operation ?? ""))) assert.equal(entry.variables.first, 1, entry.operation);
  }) },
  // F-04 (verify, 2026-12-06): Linear's issueRelations takes no filter, so every live poll failed
  // with HTTP 400. The feed now reads relations newest first and stops at its cursor.
  { name: "219/01 task03 F-04 · The feed reads relations newest first and pages back only to its cursor", run: () => linear(async recording => {
    const old = "2026-12-04T09:00:00Z";
    recording.add.project({ id: L.p17, ref: "17", title: "Checkout", updatedAt: old });
    recording.add.issue({ id: L.i1700, ref: "17/00", title: "Basket", projectId: L.p17, updatedAt: old });
    recording.add.issue({ id: L.i1702, ref: "17/02", title: "Pay by card", projectId: L.p17, updatedAt: old });
    for (let n = 0; n < 60; n++) recording.add.blocks({ blocker: L.i1700, blocked: L.i1702, at: `2026-12-04T08:${String(n).padStart(2, "0")}:00Z` });
    recording.add.blocks({ blocker: L.i1700, blocked: L.i1702, at: "2026-12-04T10:00:30Z" });
    recording.issues.get(L.i1702).history.push({ at: Date.parse("2026-12-04T10:00:30Z"), actor: "user-teammate" });
    const before = recording.requests.length;
    const { changes } = await recording.adapter.readChanges({ cursor: "2026-12-04T10:00:00Z" });
    assert.deepEqual(changes.map(found => [found.id, found.foreign === true]), [[L.i1702, true]]);
    const reads = recording.requests.slice(before).filter(entry => entry.operation === "AofIssueRelations");
    assert.equal(reads.length, 1, "one page reaches past the cursor, so no second page is read");
    assert.ok(!Object.hasOwn(reads[0].variables ?? {}, "filter"), "no filter is sent");
  }) },
  { name: "219/01 task03 · A cursor the adapter cannot read is reported as lost coverage", run: () => linear(async recording => {
    for (const cursor of ["c18", "12345", "2026-12-04"]) {
      assert.deepEqual(await recording.adapter.readChanges({ cursor }), { changes: [], cursor, coverage: false });
    }
  }) },

  // task 04 — the boundary and the README
  { name: "219/01 task04 · The README names the administrator's setup and performs none of it", async run() {
    const readme = readFileSync(new URL("../../packages/work/assets/boards/linear/README.md", import.meta.url), "utf8");
    const { board, mappings } = await linearDefinition();
    const states = new Set([board.backlog]);
    const statuses = new Set([board.backlog]);
    for (const [type, map] of Object.entries(mappings.states)) {
      for (const value of Object.values(map)) {
        const [issue, project = issue] = value.split(" / ");
        if (type !== "prototype") states.add(issue);
        statuses.add(project);
      }
    }
    for (const name of [...states, ...statuses, board.labelGroup, ...Object.values(mappings.types).map(label => `${board.labelGroup}/${label}`)]) {
      assert.ok(readme.includes(`"${name}"`) || readme.includes(`\`${name}\``), `the README names ${name}`);
    }
    for (const phrase of [/client credentials/i, /~\/\.aof\/credentials\/linear\.json/, /chmod 600/, /control nodes?/i]) assert.match(readme, phrase);
    await linear(async recording => {
      const { results } = await recording.adapter.applyChanges({ changes: [linearChange({ key: L.p17, ref: "17", type: "milestone", rank: 17 })] });
      for (const name of ["Blocked", "In Review", "Work type/Research"]) assert.ok(results[0].message.includes(`"${name}"`), `the validation names ${name}, as the README does`);
    }, { missing: ["state:Blocked", "status:In Review", "label:Work type/Research"] });
  } },
);

// milestone 219 / story 03 — the work verbs, the loop and migration over the recorded Linear board
// (linear-board.mjs, persisted between CLI processes), beside the recorded Azure board.
const linearState = root => path.join(root, ".aof/boards/linear-board.json");
const linearItem = (root, ref) => exportLinearBoard(linearState(root)).filter(item => item.ref === ref);
const linearState_ = name => linearRecordings.states.find(row => row.name === name).id;
const linearStatus_ = name => linearRecordings.projectStatuses.find(row => row.name === name).id;
const journalEntry = (root, ref) => {
  const dir = path.join(root, ".aof/board-state");
  const name = readdirSync(dir).find(file => file.endsWith(".json"));
  return Object.values(JSON.parse(readFileSync(path.join(dir, name), "utf8")).links).find(entry => entry.ref === ref);
};

async function linearLoop(run) {
  const fx = await loopFixture({ storyStatus: "not-started" });
  try {
    const selection = selectBoard(fx.projectRoot, "linear");
    fx.workspace.config.work.store = selection;
    writeFileSync(fx.workspace.configPath, JSON.stringify(fx.workspace.config));
    const workspace = bindWorkItemStore(fx.workspace);
    const ctx = { ...fx.ctx, workspace };
    const published = await defaultApplication.invoke("work:publish-board", { ref: "03", refinementComplete: true, descendants: true }, ctx);
    assert.equal(published.published, true, JSON.stringify(published));
    const env = { ...process.env, AOF_GLOBAL_HOME: process.env.AOF_GLOBAL_HOME, NODE_NO_WARNINGS: "1" };
    const aof = (...argv) => spawnCliSync(process.execPath, [cli, "work", ...argv], { cwd: fx.projectRoot, encoding: "utf8", env });
    // The daemon is already polling when work starts, so the feed has a saved position (as 209/03's
    // conflict fixture primes it).
    await resolveWorkItemStore(workspace).pollChanges();
    const story = () => linearItem(fx.projectRoot, "03/01")[0];
    const edit = entry => scriptLinearBoard(linearState(fx.projectRoot), state => { (state.edits ??= []).push({ ref: "03/01", ...entry }); });
    return await run({ fx, ctx, workspace, aof, story, edit });
  } finally {
    await fx.cleanup();
  }
}

workStreamTests.push(
  { name: "219/03 task00 E2 · A status change is observed on the recorded Linear board and in the repository", async run() {
    await project("linear", async ({ root, home, work, aof }) => {
      assert.ok((await publishSeed(root, home)).includes("16"));
      const moved = aof("status", "16", "active", "--json");
      assert.equal(moved.status, 0, moved.stderr);
      const items = linearItem(root, "16");
      assert.equal(items.length, 1, "exactly one project for 16");
      assert.deepEqual([items[0].entity, items[0].statusId], ["project", linearStatus_("In Progress")], "the status the definition maps active to");
      const record = [...exportStream(work).files].find(([name, text]) => name.startsWith("16_") && /^status:/m.test(text));
      assert.match(record[1], /status: active/);
    });
  } },
  { name: "219/03 task00 · The recorded Linear workspace carries no credential", async run() {
    await project("linear", async ({ root, home, aof }) => {
      await publishSeed(root, home);
      assert.equal(aof("status", "16", "active", "--json").status, 0);
      const texts = [readFileSync(new URL("./fixtures/work-stream/linear-recordings.json", import.meta.url), "utf8"), readFileSync(linearState(root), "utf8")];
      for (const text of texts) {
        assert.ok(!text.includes(FIXTURE_SECRET), "no client secret");
        assert.doesNotMatch(text, /fixture-token-|Bearer\s+\S|"Authorization"/, "no access token or Authorization header value");
      }
      assert.ok(linearBoardState(linearState(root)).tokens.length > 0, "the state did record minted tokens, by digest only");
    });
  } },

  { name: "219/03 task01 E3 · An edit seen before the write is refused, and the loop resumes after resync", async run() {
    await linearLoop(async ({ fx, ctx, aof, story, edit }) => {
      edit({ values: { title: "Renamed upstream" }, stage: "before" });
      const halted = await runCollected({ scope: "03" }, { ...ctx, agentSessionDriverOptions: completingDriver(fx).options });
      assert.equal(halted.state.act.stop, "board-conflict", halted.lines.join("\n"));
      assert.equal(story().title, "03/01 · Renamed upstream", "no update for 03/01's issue reached the board");
      assert.equal((await defaultApplication.invoke("work:resync-board", { ref: "03/01" }, ctx)).resynced, true);
      assert.notEqual(story().title, "03/01 · Renamed upstream", "the issue's title is AOF's again");
      const driver = completingDriver(fx, { onCommand: command => { if (command.startsWith("/aof:build")) aof("status", "03/01", "in-review"); } });
      const resumed = await runCollected({ scope: "03" }, { ...ctx, agentSessionDriverOptions: driver.options });
      assert.notEqual(resumed.state.act.stop, "board-conflict", resumed.lines.join("\n"));
      assert.ok(driver.typed.some(command => command.startsWith("/aof:build")), "the loop drove the next phase");
    });
  } },
  { name: "219/03 task01 E4 · An edit overwritten by AOF's write is caught by the next poll", async run() {
    await linearLoop(async ({ fx, ctx, workspace, aof, story, edit }) => {
      edit({ values: { state: "Done" }, stage: "between" });
      const moved = aof("status", "03/01", "in-progress", "--json");
      assert.equal(moved.status, 0, moved.stderr);
      assert.equal(story().stateId, linearState_("In Progress"), "AOF's write overwrote the teammate's Done");
      const polled = await resolveWorkItemStore(workspace).pollChanges();
      assert.deepEqual(polled.conflicts.map(conflict => conflict.ref), ["03/01"], "the next poll latched the overwritten edit");
      const halted = await runCollected({ scope: "03" }, { ...ctx, agentSessionDriverOptions: completingDriver(fx).options });
      assert.equal(halted.state.act.stop, "board-conflict", halted.lines.join("\n"));
      assert.equal((await defaultApplication.invoke("work:resync-board", { ref: "03/01" }, ctx)).resynced, true);
      assert.equal(story().stateId, linearState_("In Progress"), "the issue holds AOF's status again");
      const driver = completingDriver(fx);
      const resumed = await runCollected({ scope: "03" }, { ...ctx, agentSessionDriverOptions: driver.options });
      assert.notEqual(resumed.state.act.stop, "board-conflict", resumed.lines.join("\n"));
      assert.ok(driver.typed.length > 0, "the loop drove its next phase");
    });
  } },
  ...[["in-progress", "In Progress"], ["in-review", "In Review"]].map(([status, state]) => ({
    name: `219/03 task01 [outline] moving 03/01 to ${status} puts its issue in workflow state ${state} and acknowledges its revision`,
    async run() {
      await linearLoop(async ({ fx, aof, story }) => {
        if (status === "in-review") assert.equal(aof("status", "03/01", "in-progress").status, 0);
        const moved = aof("status", "03/01", status, "--json");
        assert.equal(moved.status, 0, moved.stderr);
        assert.equal(story().stateId, linearState_(state));
        const entry = journalEntry(fx.projectRoot, "03/01");
        assert.equal(entry.pending, null);
        assert.equal(entry.acknowledged.status, status);
      });
    },
  })),
  { name: "219/03 task01 · A deleted issue stops the loop and resync does not recreate it", async run() {
    await linearLoop(async ({ fx, ctx, story, edit }) => {
      const { id } = story();
      edit({ values: { trashed: true }, stage: "before" });
      const halted = await runCollected({ scope: "03" }, { ...ctx, agentSessionDriverOptions: completingDriver(fx).options });
      assert.equal(halted.state.act.stop, "board-conflict", halted.lines.join("\n"));
      await assert.rejects(defaultApplication.invoke("work:resync-board", { ref: "03/01" }, ctx), error =>
        error.code === "work-board-conflict" && /deleted on the board/.test(error.message));
      const issues = exportLinearBoard(linearState(fx.projectRoot)).filter(item => item.entity === "issue" && item.ref === "03/01");
      assert.deepEqual(issues.map(item => [item.id, item.trashed]), [[id, true]], "resync created no issue");
    });
  } },

  ...["linear", "azure"].map(board => ({
    name: `219/03 task02 E5 · Preview, interruption, resume and repeat on the recorded ${board === "linear" ? "Linear" : "Azure"} board`,
    async run() {
      await project(board, async ({ root, aof }) => {
        const live = ["10", "10/00", "10/01", "11", "12", "13", "14", "15", "16", "17", "18", "19", "queued", "waiting"];
        const stateFile = board === "linear" ? linearState(root) : recordedBoard(root);
        const refs = () => board === "linear" ? exportLinearBoard(stateFile).map(item => item.ref) : exportBoard(stateFile, boardDefinition(root)).map(item => item.ref);
        const writes = () => board === "linear"
          ? linearBoardState(stateFile).requests.filter(entry => /Create|Update|Delete/.test(entry.operation ?? "")).length
          : boardState(stateFile).requests.filter(entry => entry.method === "PATCH" || entry.endpoint.startsWith("wit/workitems/$")).length;
        const plan = aof("board", "publish", "--dry-run", "--json");
        assert.equal(plan.status, 0, plan.stderr);
        assert.deepEqual(JSON.parse(plan.stdout).rows.map(row => row.ref).sort(), [...live].sort());
        assert.equal(writes(), 0, "the dry run sends reads only");
        const arm = change => board === "linear" ? scriptLinearBoard(stateFile, change)
          : writeFileSync(stateFile, JSON.stringify((state => (change(state), state))(boardState(stateFile)), null, 2) + "\n");
        arm(state => { state.failAfterCreates = 3; state.creates = 0; });
        const interrupted = aof("board", "publish", "--json");
        assert.notEqual(interrupted.status, 0, "the interrupted run does not report success");
        arm(state => { state.failAfterCreates = null; state.down = false; });
        const resumed = aof("board", "publish", "--json");
        assert.equal(resumed.status, 0, resumed.stdout + resumed.stderr);
        assert.deepEqual(refs().sort(), [...live].sort(), "exactly one board item for each live and backlog item");
        const before = writes();
        const repeated = aof("board", "publish", "--json");
        assert.equal(repeated.status, 0);
        assert.deepEqual(JSON.parse(repeated.stdout).newlyPublished, []);
        assert.equal(writes(), before, "no create reaches the board");
      });
    },
  })),
  ...[
    ["linear", "left off"],
    ["azure", "with that dependency"],
  ].map(([board, answer]) => ({
    // A story's bare `depends:` names a sibling, so no local story can name a milestone: the
    // representable gap is the other direction, a top-level item depending on a story.
    name: `219/03 task02 E6 · A top-level item that depends on a story is published ${answer} on the ${board === "linear" ? "Linear" : "Azure"} board`,
    async run() {
      const root = mkdtempSync(path.join(tmpdir(), "aof-219-03-e6-"));
      try {
        const home = path.join(root, "home");
        seedProject(root, { store: board, variation: { items: { yield: { depends: ["10/00"] } } } });
        const answerOf = spawnCliSync(process.execPath, [cli, "work", "board", "publish", "--json"], {
          cwd: root, encoding: "utf8", env: { ...process.env, AOF_GLOBAL_HOME: home, NODE_NO_WARNINGS: "1" },
        });
        assert.equal(answerOf.status, 0, answerOf.stdout + answerOf.stderr);
        const row = JSON.parse(answerOf.stdout).rows.find(candidate => candidate.ref === "12");
        assert.equal(row.outcome, "verified");
        if (board === "linear") {
          assert.deepEqual(row.leftOff.map(off => off.ref), ["10/00"]);
          assert.match(row.leftOff[0].reason, /12 is a project and 10\/00 is an issue/);
        } else {
          assert.deepEqual(row.leftOff, []);
          const exported = exportBoard(recordedBoard(root), boardDefinition(root));
          const [dependent, dependency] = ["12", "10/00"].map(ref => exported.find(item => item.ref === ref).id);
          const relations = boardState(recordedBoard(root)).items[dependent].relations;
          assert.ok(relations.some(link => link.rel === boardDefinition(root).mappings.relations.depends && link.url.endsWith(`/${dependency}`)), "12 carries its dependency on 10/00");
        }
      } finally {
        rmSync(root, { recursive: true, force: true });
      }
    },
  })),
  { name: "219/03 task02 · After migration the work verbs and the poll work over the migrated items", async run() {
    await project("linear", async ({ root, home, aof }) => {
      assert.equal(aof("board", "publish", "--json").status, 0);
      const moved = aof("status", "10/00", "in-progress", "--json");
      assert.equal(moved.status, 0, moved.stderr);
      const env = { ...process.env, AOF_GLOBAL_HOME: home };
      const workspace = await defaultApplication.loadWorkspace(root, undefined, { env });
      const polled = await resolveWorkItemStore(workspace).pollChanges();
      assert.deepEqual(polled.conflicts, [], "no stop is recorded");
      const [issue] = linearItem(root, "10/00");
      assert.equal(issue.stateId, linearState_("In Progress"));
      const entry = journalEntry(root, "10/00");
      assert.deepEqual([entry.pending, entry.acknowledged.status], [null, "in-progress"]);
    });
  } },
);

workStreamTests.push({
  name: "239/07 E1 · Isolated work-stream comparisons",
  async run() {
    const sample = [
      ["work-stream-fixture", "inventory", "azure"],
      ["work-stream-read", "spec-text", "files"],
      ["work-stream-life", "governed", "files"], // write and later CLI observation
      ["work-stream-fixture", "inventory", undefined],
    ];
    const roots = new Set();
    const ambient = [process.cwd(), process.env.AOF_WORK_STREAM_STORE, process.env.AOF_GLOBAL_HOME, process.exitCode];
    async function replay(driver, order) {
      const launches = [];
      const results = [];
      const began = performance.now();
      for (const index of order) {
        const [family, id, store] = sample[index];
        const lane = lanes.find(lane => lane.id === family);
        const scenario = lane.scenarios.find(item => item.id === id);
        const actual = await captureWorkStream(lane, scenario, {
          store, driver, onLaunch: argv => launches.push(argv),
        });
        assert.deepEqual([process.cwd(), process.env.AOF_WORK_STREAM_STORE, process.env.AOF_GLOBAL_HOME, process.exitCode], ambient);
        assert.throws(() => statSync(actual.root), { code: "ENOENT" });
        roots.add(actual.root);
        const ids = { laneId: family, scenarioId: id };
        const expected = materialise({ lanes, ...ids });
        const comparison = compareCapture({ ...ids, expected, actual });
        assert.ok(comparison.passed, comparison.report);
        const broken = { ...expected, tree: new Map(expected.tree).set("project/stdout", "planted drift\n") };
        const failure = compareCapture({ ...ids, expected: broken, actual });
        assert.equal(failure.passed, false);
        assert.match(failure.report, /planted drift/);
        results[index] = { steps: actual.steps, tree: actual.tree, failure };
      }
      console.log("# work-stream " + driver + " · " + sample.length + " cases · " +
        Math.round(performance.now() - began) + " ms · " + launches.length + " process launches");
      return { results, launches };
    }
    const before = await replay("process", [0, 1, 2, 3]);
    const after = await replay("application", [2, 3, 1, 0]);
    assert.deepEqual(after.results, before.results);
    assert.equal(roots.size, 2 * sample.length);
    assert.deepEqual(after.launches.map(argv => argv[1]), ["status", "find"]);
    assert.equal(before.launches.length, sample.length + 5);
  },
});
