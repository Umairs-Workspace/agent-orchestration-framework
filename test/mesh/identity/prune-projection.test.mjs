import { defaultApplication as _aofApplication } from "aof/default-application";
// The prune reaches every workspace-keyed table (224/00, task 00; ADR-001).
//
// `scripts/prune-projection.mjs` spelled its own list of 8 tables and so missed 5 of the 13 that
// hold a workspace id. It now takes them from the register. Each case runs the real script against
// an isolated AOF_GLOBAL_HOME whose store was opened by the production code, so its tables are the
// ones the daemons create — the three lazy side tables included, created by their own modules.
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { assembleAssignmentRecord, insertAssignment } from "@aof/mesh/assignment-record";
import { ensureAssignmentDirectiveTable, ensureItemBranchTable, setAssignmentPhase } from "@aof/mesh/assignment-directive";
import { workspaceKeyedTables } from "@aof/mesh/workspace-keyed-places";
import { spawnSyncHardened } from "../../support/cli-spawn.mjs";
const openGlobalWorkProjectionStore = _aofApplication.mesh.store.openGlobalWorkProjectionStore;
const ensureRecoveryPushTable = _aofApplication.mesh.recoveryPush.ensureRecoveryPushTable;
const ensureResyncTable = _aofApplication.mesh.resync.ensureResyncTable;

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const PRUNE = path.join(repoRoot, "scripts", "prune-projection.mjs");
const PHANTOM = "ph01";
const NOW = "2026-12-08T10:00:00.000Z";
const LAZY_TABLES = ["global_item_branches", "global_recovery_pushes", "global_resync_requests"];

async function withHome(fn) {
  const home = await mkdtemp(path.join(os.tmpdir(), "aof-prune-projection-"));
  const env = { AOF_GLOBAL_HOME: home };
  const store = await openGlobalWorkProjectionStore({ env });
  try {
    return await fn({ store, env, home });
  } finally {
    store.close?.();
    await rm(home, { recursive: true, force: true });
  }
}

function createLazyTables(store, { except = null } = {}) {
  const creators = {
    global_item_branches: ensureItemBranchTable,
    global_recovery_pushes: ensureRecoveryPushTable,
    global_resync_requests: ensureResyncTable,
  };
  for (const [table, create] of Object.entries(creators)) if (table !== except) create(store);
  ensureAssignmentDirectiveTable(store);
}

function tableExists(store, table) {
  return store.db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(table) != null;
}

// One row under `workspaceId` in `table`, every other NOT NULL column filled with a placeholder
// unique to `seq`, so the row satisfies any key the table declares.
function seedRow(store, table, workspaceId, seq = 0) {
  const columns = store.db.prepare(`PRAGMA table_info(${table})`).all();
  const values = columns.map((column) => {
    if (column.name === "workspace_id") return workspaceId;
    if (/INT/i.test(column.type)) return seq;
    return `${column.name}-${workspaceId}-${seq}`;
  });
  store.db.prepare(`INSERT INTO ${table} (${columns.map((column) => column.name).join(", ")}) VALUES (${columns.map(() => "?").join(", ")})`).run(...values);
}

function seedEveryTable(store, workspaceId) {
  for (const table of workspaceKeyedTables()) if (tableExists(store, table)) seedRow(store, table, workspaceId);
}

function seedSettledAssignment(store, { assignmentId, workspaceId }) {
  insertAssignment(store, assembleAssignmentRecord({ assignmentId, itemRef: "7/00", workspaceId, targetNodeId: "node-a", issuer: "control", state: "done", now: NOW }));
}

function countUnder(store, table, workspaceId) {
  return store.db.prepare(`SELECT COUNT(*) c FROM ${table} WHERE workspace_id = ?`).get(workspaceId).c;
}

function prune(env, { apply = false } = {}) {
  const args = [PRUNE, "--workspace", PHANTOM, ...(apply ? ["--apply"] : [])];
  const result = spawnSyncHardened(process.execPath, args, { cwd: repoRoot, env: { ...process.env, ...env }, encoding: "utf8" });
  return { status: result.status, stdout: String(result.stdout ?? ""), stderr: String(result.stderr ?? "") };
}

export const pruneProjectionTests = [
  {
    name: "prune-projection (224/00): A dry run lists every table that holds the id — the lazily created ones included, each with its row count, deleting nothing",
    async run() {
      await withHome(async ({ store, env }) => {
        createLazyTables(store);
        seedEveryTable(store, PHANTOM);
        const result = prune(env);
        assert.equal(result.status, 0, result.stderr);
        const tables = workspaceKeyedTables();
        assert.equal(tables.length, 13, "the register names 13 workspace-keyed tables");
        for (const table of tables) assert.match(result.stdout, new RegExp(`^  ${table}: 1 row\\(s\\) for ${PHANTOM}$`, "m"), `${table} is listed with its count`);
        for (const table of tables) assert.equal(countUnder(store, table, PHANTOM), 1, `${table} kept its row`);
      });
    },
  },
  {
    name: "prune-projection (224/00): An apply leaves nothing under the id, in any registered table",
    async run() {
      await withHome(async ({ store, env }) => {
        createLazyTables(store);
        seedEveryTable(store, PHANTOM);
        const result = prune(env, { apply: true });
        assert.equal(result.status, 0, result.stderr);
        for (const table of workspaceKeyedTables()) assert.equal(countUnder(store, table, PHANTOM), 0, `${table} holds nothing under ${PHANTOM}`);
      });
    },
  },
  {
    name: "prune-projection (224/00): A deleted assignment takes its directive with it",
    async run() {
      await withHome(async ({ store, env }) => {
        seedSettledAssignment(store, { assignmentId: "as-7", workspaceId: PHANTOM });
        setAssignmentPhase(store, "as-7", "continue", { now: NOW });
        const dry = prune(env);
        assert.match(dry.stdout, /global_assignment_directives: 1 row\(s\) following ph01's assignments/);
        const result = prune(env, { apply: true });
        assert.equal(result.status, 0, result.stderr);
        assert.equal(store.db.prepare("SELECT COUNT(*) c FROM global_assignments WHERE assignment_id = 'as-7'").get().c, 0);
        assert.equal(store.db.prepare("SELECT COUNT(*) c FROM global_assignment_directives WHERE assignment_id = 'as-7'").get().c, 0);
      });
    },
  },
  ...LAZY_TABLES.map((absent) => ({
    name: `prune-projection (224/00): Tables the store has never created are skipped, not refused — ${absent}`,
    async run() {
      await withHome(async ({ store, env }) => {
        createLazyTables(store, { except: absent });
        assert.equal(tableExists(store, absent), false, `the store has no ${absent} table yet`);
        seedEveryTable(store, PHANTOM);
        const result = prune(env);
        assert.equal(result.status, 0, result.stderr);
        assert.doesNotMatch(result.stdout, new RegExp(`\\b${absent}\\b`));
        assert.match(result.stdout, /work_items: 1 row\(s\) for ph01/, "the tables that exist are still listed");
      });
    },
  })),
  {
    name: "prune-projection (224/00): Another workspace's rows are untouched",
    async run() {
      await withHome(async ({ store, env }) => {
        createLazyTables(store);
        seedEveryTable(store, PHANTOM);
        for (let seq = 1; seq <= 3; seq += 1) seedRow(store, "work_items", "keep", seq);
        seedSettledAssignment(store, { assignmentId: "as-keep", workspaceId: "keep" });
        setAssignmentPhase(store, "as-keep", "continue", { now: NOW });
        const result = prune(env, { apply: true });
        assert.equal(result.status, 0, result.stderr);
        assert.equal(countUnder(store, "work_items", "keep"), 3);
        assert.equal(store.db.prepare("SELECT COUNT(*) c FROM global_assignments WHERE workspace_id = 'keep' AND state = 'done'").get().c, 1);
        assert.equal(store.db.prepare("SELECT COUNT(*) c FROM global_assignment_directives WHERE assignment_id = 'as-keep'").get().c, 1, "the kept assignment's directive survives");
      });
    },
  },
];
