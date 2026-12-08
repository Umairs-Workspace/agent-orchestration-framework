import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { assembleAssignmentRecord, insertAssignment } from "@aof/mesh/assignment-record";
import { ensureAssignmentDirectiveTable, ensureItemBranchTable, readAssignmentPhase, readItemBranch, setAssignmentPhase, setItemBranch } from "@aof/mesh/assignment-directive";
import { createRecoveryPush } from "@aof/mesh/recovery-push";
import { createMeshResync } from "@aof/mesh/resync";
import { createRekeySqliteParticipants } from "@aof/mesh/rekey-sqlite-participants";
import { workspaceKeyedTables } from "@aof/mesh/workspace-keyed-places";
import { globalMeshPaths, globalWorkStoreServices, unreached } from "./support/mesh-services.mjs";

// The projection store moves a duplicate id's rows onto the canonical id (224/01, task 00;
// ADR-002, ADR-003, ADR-004). The store is opened by the production opener, and its lazily created
// side tables by their own modules, so the participant meets the tables the daemons make. Rows
// are written through the store's own writers where one exists; the six tables only a publish
// fills are seeded column by column.
const { openGlobalWorkProjectionStore, upsertWorkItems, upsertWorkItemContent } = globalWorkStoreServices();
const loadProjectionStore = () => { throw new Error("the participant opens its own store"); };
const recovery = createRecoveryPush({ meshItemBranchName: (ref) => `aof/mesh/${ref}`, loadProjectionStore });
const resync = createMeshResync({ loadProjectionStore });

const FROM = "a1";
const TO = "c9";
const NODE = "node-a";
const AUGUST = "2026-08-01T10:00:00.000Z";
const SEPTEMBER = "2026-09-01T10:00:00.000Z";
const JULY = "2026-07-01T10:00:00.000Z";

async function withStore(fn, { lazy = true } = {}) {
  const home = await mkdtemp(path.join(os.tmpdir(), "aof-rekey-sqlite-"));
  const env = { AOF_GLOBAL_HOME: home };
  const store = await openGlobalWorkProjectionStore({ env });
  if (lazy) createLazyTables(store);
  const participants = createRekeySqliteParticipants({ openGlobalWorkProjectionStore, openEffectsJournal: unreached("rekey-sqlite-participants.suite", "openEffectsJournal"), projectionStorePath: (options) => globalMeshPaths(options).databasePath, effectsJournalPath: unreached("rekey-sqlite-participants.suite", "effectsJournalPath") });
  const ids = { env, from: FROM, to: TO };
  try {
    return await fn({
      store,
      plan: () => participants.projection.plan(ids),
      apply: () => participants.projection.apply(ids),
    });
  } finally {
    store.close?.();
    await rm(home, { recursive: true, force: true });
  }
}

function createLazyTables(store, { except = null } = {}) {
  if (except !== "global_item_branches") ensureItemBranchTable(store);
  if (except !== "global_recovery_pushes") recovery.ensureRecoveryPushTable(store);
  if (except !== "global_resync_requests") resync.ensureResyncTable(store);
  ensureAssignmentDirectiveTable(store);
}

function items(store, workspaceId, refs, { at = AUGUST, title = null } = {}) {
  const rows = refs.map((ref) => ({ ref, type: "story", slug: `s-${ref}`, status: "not-started", title: title ?? `item ${ref} under ${workspaceId}`, sourcePath: `wiki/work/${ref}/STORY.md` }));
  upsertWorkItems(store, workspaceId, rows, { nodeId: NODE, authority: "reported", syncedAt: at });
}

function assignment(store, workspaceId, assignmentId, { state = "done", itemRef = "42" } = {}) {
  insertAssignment(store, assembleAssignmentRecord({ assignmentId, itemRef, workspaceId, targetNodeId: NODE, issuer: "control", state, now: AUGUST }));
}

// One row under `workspaceId` in a table only a publish fills, every other NOT NULL column given
// a placeholder, so the row satisfies the table's key.
function seedRow(store, table, workspaceId, seq = 0) {
  const columns = store.db.prepare(`PRAGMA table_info(${table})`).all();
  const values = columns.map((column) => column.name === "workspace_id" ? workspaceId : /INT/i.test(column.type) ? seq : `${column.name}-${seq}`);
  store.db.prepare(`INSERT INTO ${table} (${columns.map((column) => column.name).join(", ")}) VALUES (${columns.map(() => "?").join(", ")})`).run(...values);
}

// One row in `table` under `workspaceId`, through the table's own writer when it has one.
function oneRow(store, table, workspaceId) {
  if (table === "work_items") return items(store, workspaceId, ["1"]);
  if (table === "work_item_docs") return upsertWorkItemContent(store, workspaceId, { docs: [{ ref: "1", doc: "STORY.md", body: "# one" }], nodeId: NODE }, { now: AUGUST });
  if (table === "work_item_runs") return upsertWorkItemContent(store, workspaceId, { runs: [{ ref: "1", runId: "run-1", record: { runId: "run-1", workspaceId } }], nodeId: NODE }, { now: AUGUST });
  if (table === "global_assignments") return assignment(store, workspaceId, `as-${workspaceId}`);
  if (table === "global_item_branches") return setItemBranch(store, workspaceId, "1", "aof/mesh/1", { now: AUGUST });
  if (table === "global_recovery_pushes") {
    recovery.requestRecoveryPush(store, { assignmentId: `rp-${workspaceId}`, itemRef: "1", workspaceId, targetNodeId: NODE, now: AUGUST });
    return recovery.markRecoveryPushState(store, `rp-${workspaceId}`, "pushed", { now: AUGUST });
  }
  if (table === "global_resync_requests") {
    const row = resync.requestResync(store, { workspaceId, itemRef: "1", targetNodeId: NODE, now: AUGUST });
    return resync.markResyncState(store, row.requestId, "pushed", { now: AUGUST });
  }
  return seedRow(store, table, workspaceId);
}

function count(store, table, workspaceId) {
  return store.db.prepare(`SELECT COUNT(*) c FROM ${table} WHERE workspace_id = ?`).get(workspaceId).c;
}

function countUnderAnyTable(store, workspaceId) {
  return workspaceKeyedTables().reduce((sum, table) => sum + count(store, table, workspaceId), 0);
}

const kinds = (entries, kind) => entries.filter((entry) => entry.kind === kind);

export const rekeySqliteParticipantsTests = [
  {
    name: "rekey-sqlite (224/01): E1 · Every row moves and none is left behind",
    async run() {
      await withStore(async ({ store, plan, apply }) => {
        items(store, FROM, Array.from({ length: 12 }, (_, index) => String(index + 1)));
        upsertWorkItemContent(store, FROM, { docs: ["1", "2", "3"].map((ref) => ({ ref, doc: "STORY.md", body: `# ${ref}` })), nodeId: NODE }, { now: AUGUST });
        assignment(store, FROM, "as-1", { state: "done" });
        assignment(store, FROM, "as-2", { state: "failed" });
        const moves = kinds(await plan(), "move");
        assert.equal(moves.length, 17);
        assert.deepEqual([...new Set(moves.map((entry) => entry.place))].sort(), ["global_assignments", "work_item_docs", "work_items"]);
        const result = await apply();
        assert.equal(result.applied, true);
        assert.equal(countUnderAnyTable(store, FROM), 0);
        assert.equal(count(store, "work_items", TO) + count(store, "work_item_docs", TO) + count(store, "global_assignments", TO), 17);
      });
    },
  },
  {
    name: "rekey-sqlite (224/01): E2 · A directive follows its assignment",
    async run() {
      await withStore(async ({ store, plan, apply }) => {
        assignment(store, FROM, "as-7", { state: "done" });
        setAssignmentPhase(store, "as-7", "continue", { now: AUGUST });
        const directiveBefore = store.db.prepare("SELECT * FROM global_assignment_directives WHERE assignment_id = 'as-7'").get();
        const following = (await plan()).find((entry) => entry.place === "global_assignment_directives");
        assert.deepEqual({ key: following.key, follows: following.detail.follows, count: following.count }, { key: "as-7", follows: "as-7", count: 0 });
        await apply();
        assert.equal(store.db.prepare("SELECT workspace_id FROM global_assignments WHERE assignment_id = 'as-7'").get().workspace_id, TO);
        assert.deepEqual(store.db.prepare("SELECT * FROM global_assignment_directives WHERE assignment_id = 'as-7'").get(), directiveBefore);
        assert.equal(readAssignmentPhase(store, "as-7"), "continue");
      });
    },
  },
  {
    name: "rekey-sqlite (224/01): E3 · A table the store never created is no obstacle",
    async run() {
      await withStore(async ({ store, plan, apply }) => {
        recovery.ensureRecoveryPushTable(store);
        resync.ensureResyncTable(store);
        items(store, FROM, ["1"]);
        assert.equal(store.db.prepare("SELECT 1 FROM sqlite_master WHERE name = 'global_item_branches'").get(), undefined);
        const entries = await plan();
        assert.equal(entries.some((entry) => entry.place === "global_item_branches"), false);
        const result = await apply();
        assert.equal(result.applied, true);
        assert.equal(result.entries.some((entry) => entry.place === "global_item_branches"), false);
      }, { lazy: false });
    },
  },
  ...["workspaces", "projection_metadata", "projection_errors", "global_workspace_descriptors", "global_node_workspaces", "work_item_runs", "work_item_observations", "global_item_branches", "global_recovery_pushes", "global_resync_requests"].map((table) => ({
    name: `rekey-sqlite (224/01): Each workspace-keyed table moves — ${table}`,
    async run() {
      await withStore(async ({ store, apply }) => {
        oneRow(store, table, FROM);
        assert.equal(count(store, table, FROM), 1);
        assert.equal(count(store, table, TO), 0);
        await apply();
        assert.equal(count(store, table, FROM), 0);
        assert.equal(count(store, table, TO), 1);
        if (table === "global_resync_requests") {
          assert.equal(resync.readResync(store, TO, "1")?.workspaceId, TO, "the request id moves with the row, so the canonical id finds it");
        }
      });
    },
  })),
  {
    name: "rekey-sqlite (224/01): E4 · The newer canonical row stays",
    async run() {
      await withStore(async ({ store, plan, apply }) => {
        items(store, FROM, ["42"], { at: AUGUST, title: "from" });
        items(store, TO, ["42"], { at: SEPTEMBER, title: "to" });
        const [collision] = kinds(await plan(), "collision");
        assert.equal(collision.key, "42");
        assert.equal(collision.from.title, "from");
        assert.equal(collision.to.title, "to");
        assert.equal(collision.winner, "to");
        await apply();
        const row = store.db.prepare("SELECT * FROM work_items WHERE workspace_id = ? AND ref = '42'").get(TO);
        assert.equal(row.updated_at, SEPTEMBER);
        assert.equal(row.title, "to");
      });
    },
  },
  {
    name: "rekey-sqlite (224/01): E5 · A newer branch held under the duplicate wins",
    async run() {
      await withStore(async ({ store, apply }) => {
        setItemBranch(store, FROM, "42", "aof/mesh/42-abc", { now: SEPTEMBER });
        setItemBranch(store, TO, "42", "aof/mesh/42", { now: JULY });
        const result = await apply();
        assert.equal(readItemBranch(store, TO, "42"), "aof/mesh/42-abc");
        assert.equal(result.losers.length, 1);
        assert.equal(result.losers[0].row.branch, "aof/mesh/42");
        assert.equal(result.losers[0].row.workspace_id, TO);
      });
    },
  },
  {
    name: "rekey-sqlite (224/01): E6 · A tie goes to the canonical id",
    async run() {
      await withStore(async ({ store, apply }) => {
        items(store, FROM, ["42"], { at: AUGUST, title: "from" });
        items(store, TO, ["42"], { at: AUGUST, title: "to" });
        await apply();
        assert.equal(store.db.prepare("SELECT title FROM work_items WHERE workspace_id = ? AND ref = '42'").get(TO).title, "to");
      });
    },
  },
  {
    name: "rekey-sqlite (224/01): E7 · Every losing row is handed back whole",
    async run() {
      await withStore(async ({ store, apply }) => {
        items(store, FROM, ["42", "43"], { at: AUGUST, title: "from" });
        items(store, TO, ["42", "43"], { at: SEPTEMBER, title: "to" });
        const fromRows = store.db.prepare("SELECT * FROM work_items WHERE workspace_id = ? ORDER BY ref").all(FROM).map((row) => ({ ...row }));
        const result = await apply();
        assert.deepEqual(result.losers.map((loser) => loser.row).sort((a, b) => a.ref.localeCompare(b.ref)), fromRows);
      });
    },
  },
  {
    name: "rekey-sqlite (224/01): E8 · A running assignment is a blocker",
    async run() {
      await withStore(async ({ store, plan, apply }) => {
        items(store, FROM, ["42"]);
        assignment(store, FROM, "as-9", { state: "running", itemRef: "42" });
        const [blocker] = kinds(await plan(), "blocker");
        assert.deepEqual({ id: blocker.detail.id, itemRef: blocker.detail.itemRef }, { id: "as-9", itemRef: "42" });
        setItemBranch(store, FROM, "42", "aof/mesh/42", { now: AUGUST });
        const snapshot = () => [...workspaceKeyedTables(), "global_assignment_directives"].map((table) => store.db.prepare(`SELECT * FROM ${table} ORDER BY rowid`).all());
        const before = snapshot();
        const result = await apply();
        assert.equal(result.applied, false);
        assert.deepEqual(snapshot(), before);
      });
    },
  },
  ...[
    { kind: "recovery push", state: "requested", listed: "blocker" },
    { kind: "recovery push", state: "dispatched", listed: "blocker" },
    { kind: "resync request", state: "requested", listed: "blocker" },
    { kind: "recovery push", state: "pushed", listed: "move" },
    { kind: "resync request", state: "failed", listed: "move" },
  ].map(({ kind, state, listed }) => ({
    name: `rekey-sqlite (224/01): Pending dispatch requests are blockers and settled ones move — a ${kind} ${state} is a ${listed}`,
    async run() {
      await withStore(async ({ store, plan }) => {
        let place;
        if (kind === "recovery push") {
          recovery.requestRecoveryPush(store, { assignmentId: "as-3", itemRef: "42", workspaceId: FROM, targetNodeId: NODE, now: AUGUST });
          if (state !== "requested") recovery.markRecoveryPushState(store, "as-3", state, { now: AUGUST });
          place = "global_recovery_pushes";
        } else {
          const row = resync.requestResync(store, { workspaceId: FROM, itemRef: "42", targetNodeId: NODE, now: AUGUST });
          if (state !== "requested") resync.markResyncState(store, row.requestId, state, { now: AUGUST });
          place = "global_resync_requests";
        }
        const entries = (await plan()).filter((entry) => entry.place === place);
        assert.deepEqual(entries.map((entry) => entry.kind), [listed]);
      });
    },
  })),
  ...["withdrawn", "done", "failed", "reclaimed"].map((state) => ({
    name: `rekey-sqlite (224/01): Finished assignments move — ${state}`,
    async run() {
      await withStore(async ({ store, apply }) => {
        assignment(store, FROM, "as-5", { state });
        const result = await apply();
        assert.equal(result.applied, true);
        assert.equal(store.db.prepare("SELECT workspace_id FROM global_assignments WHERE assignment_id = 'as-5'").get().workspace_id, TO);
      });
    },
  })),
  {
    name: "rekey-sqlite (224/01): Another workspace's rows and the store's global rows are untouched",
    async run() {
      await withStore(async ({ store, apply }) => {
        items(store, FROM, ["1"]);
        items(store, "b2", ["1", "2", "3"]);
        // The row a schema migration leaves (projection-store.mjs `migrateSchema`).
        store.db.prepare("INSERT INTO projection_metadata (workspace_id, key, value, updated_at) VALUES ('_global', 'migration:11', '10', ?)").run(AUGUST);
        const globalBefore = store.db.prepare("SELECT * FROM projection_metadata WHERE workspace_id = '_global' ORDER BY key").all();
        assert.ok(globalBefore.length > 0, "the store holds its _global metadata rows");
        const b2Before = store.db.prepare("SELECT * FROM work_items WHERE workspace_id = 'b2' ORDER BY ref").all();
        await apply();
        assert.deepEqual(store.db.prepare("SELECT * FROM work_items WHERE workspace_id = 'b2' ORDER BY ref").all(), b2Before);
        assert.deepEqual(store.db.prepare("SELECT * FROM projection_metadata WHERE workspace_id = '_global' ORDER BY key").all(), globalBefore);
      });
    },
  },
  {
    name: "rekey-sqlite (224/01): A second preview after an apply finds nothing",
    async run() {
      await withStore(async ({ store, plan, apply }) => {
        for (const table of workspaceKeyedTables()) oneRow(store, table, FROM);
        for (const table of workspaceKeyedTables()) oneRow(store, table, TO);
        assignment(store, FROM, "as-7");
        setAssignmentPhase(store, "as-7", "continue", { now: AUGUST });
        const first = await plan();
        assert.ok(kinds(first, "collision").length > 0 && kinds(first, "move").length > 0, "the first plan both moves and collides");
        await apply();
        const second = await plan();
        assert.deepEqual(second.filter((entry) => ["move", "collision", "blocker"].includes(entry.kind)), []);
        assert.equal(countUnderAnyTable(store, FROM), 0);
      });
    },
  },
];
