// Fitness function FF-22401 · acd-workspace-keyed-tables-census (milestone 224 / ADR-001).
//
//   Every SQLite table that any runtime source creates or alters with a `workspace_id` column is
//   in the workspace-keyed register with a disposition, and every table the register names is
//   still created somewhere.
//
// `scripts/prune-projection.mjs` kept its own list of 8 and missed 5 of the 13, three of them the
// side tables created lazily by their own module rather than by `migrateSchema`. So the census
// reads every runtime source, not the projection store alone. Measured, three claims:
//   1. Each `CREATE TABLE` whose column list holds `workspace_id`, and each
//      `ALTER TABLE … ADD COLUMN workspace_id`, names a table the register carries by that column.
//   2. Every table the register names is created by some runtime source (a stale entry is caught).
//   3. Self-check (non-vacuous): a planted unregistered table trips the census and is named.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { WORKSPACE_KEYED_PLACES, DISPOSITIONS } from "@aof/mesh/workspace-keyed-places";
import { readRuntimeFiles } from "../../support/read-src-files.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

function stripComments(source) {
  // Line comments first, then blocks (TECH_DEBT item 24): a line comment holding a block opener
  // must never blind the scan.
  return source.replace(/(^|[^:"'`\\])\/\/[^\n]*/g, "$1").replace(/\/\*[\s\S]*?\*\//g, "");
}

// The column list of the CREATE TABLE whose opening paren is at `open`, up to its matching close.
function columnList(code, open) {
  let depth = 0;
  for (let index = open; index < code.length; index += 1) {
    if (code[index] === "(") depth += 1;
    else if (code[index] === ")" && --depth === 0) return code.slice(open + 1, index);
  }
  return "";
}

// tablesIn(code) → { created: Map<table, columns text>, workspaceKeyed: Set<table> }.
export function tablesIn(code) {
  const created = new Map();
  const workspaceKeyed = new Set();
  for (const match of code.matchAll(/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(\w+)\s*\(/gi)) {
    const columns = columnList(code, match.index + match[0].length - 1);
    created.set(match[1], columns);
    if (/\bworkspace_id\b/.test(columns)) workspaceKeyed.add(match[1]);
  }
  for (const match of code.matchAll(/ALTER\s+TABLE\s+(\w+)\s+ADD\s+COLUMN\s+workspace_id\b/gi)) workspaceKeyed.add(match[1]);
  return { created, workspaceKeyed };
}

const registeredTables = () => new Set(WORKSPACE_KEYED_PLACES
  .filter((entry) => entry.kind === "sqlite-table" && entry.carrier.column === "workspace_id")
  .map((entry) => entry.place));

// unregistered(found) → the workspace-keyed tables the register does not carry, each with its file.
export function unregistered(found, registered = registeredTables()) {
  return found.filter(({ table }) => !registered.has(table)).map(({ table, rel }) => `${rel}: ${table}`);
}

async function census() {
  const found = [];
  const created = new Map();
  for (const file of await readRuntimeFiles(repoRoot)) {
    const code = stripComments(await readFile(file.path, "utf8"));
    if (!/CREATE\s+TABLE|ALTER\s+TABLE/i.test(code)) continue;
    const rel = path.relative(repoRoot, file.path).split(path.sep).join("/");
    const tables = tablesIn(code);
    for (const table of tables.workspaceKeyed) found.push({ table, rel });
    for (const [table, columns] of tables.created) created.set(table, columns);
  }
  return { found, created };
}

export const archTests = [
  {
    name: "arch/224 FF-22401 (acd-workspace-keyed-tables-census): every table created or altered with a workspace_id column is in the register with a disposition",
    async run() {
      const { found } = await census();
      assert.ok(found.length >= 13, `the census finds the 13 known workspace-keyed tables (found ${found.length})`);
      const offenders = unregistered(found);
      assert.deepEqual(offenders, [], `register each in packages/mesh/src/workspace-keyed-places.mjs with a disposition (ADR-001):\n  ${offenders.join("\n  ")}`);
      for (const entry of WORKSPACE_KEYED_PLACES) assert.ok(DISPOSITIONS.includes(entry.disposition), `${entry.place} carries a known disposition`);
    },
  },
  {
    name: "arch/224 FF-22401 (acd-workspace-keyed-tables-census): every table the register names is still created by a runtime source, with the column it names",
    async run() {
      const { created } = await census();
      const stale = [];
      for (const entry of WORKSPACE_KEYED_PLACES) {
        if (entry.kind !== "sqlite-table" && entry.kind !== "journal") continue;
        const tableName = entry.place.split(".")[0];
        const columns = created.get(tableName);
        const column = entry.carrier.column;
        // A journal column may arrive by ALTER (collapse_key); the census only needs the table.
        if (columns == null) stale.push(`${entry.place}: no runtime source creates ${tableName}`);
        else if (entry.kind === "sqlite-table" && !new RegExp(`\\b${column}\\b`).test(columns)) stale.push(`${entry.place}: ${tableName} has no ${column} column`);
      }
      assert.deepEqual(stale, [], `the register names places the code no longer creates:\n  ${stale.join("\n  ")}`);
    },
  },
  {
    name: "arch/224 FF-22401 (acd-workspace-keyed-tables-census): self-check — a planted unregistered table, created or altered, trips the census and is named",
    run() {
      const planted = "db.exec(`CREATE TABLE IF NOT EXISTS t (\n  id TEXT PRIMARY KEY,\n  workspace_id TEXT\n);`); db.exec(\"ALTER TABLE u ADD COLUMN workspace_id TEXT\");";
      const tables = tablesIn(planted);
      assert.deepEqual([...tables.workspaceKeyed].sort(), ["t", "u"]);
      assert.deepEqual(unregistered([...tables.workspaceKeyed].map((table) => ({ table, rel: "planted.mjs" }))), ["planted.mjs: t", "planted.mjs: u"]);
      const registered = "db.exec(`CREATE TABLE IF NOT EXISTS work_items (workspace_id TEXT NOT NULL, ref TEXT)`);";
      assert.deepEqual(unregistered([...tablesIn(registered).workspaceKeyed].map((table) => ({ table, rel: "planted.mjs" }))), []);
      const unkeyed = "db.exec(`CREATE TABLE IF NOT EXISTS v (node_id TEXT)`);";
      assert.equal(tablesIn(unkeyed).workspaceKeyed.size, 0, "a table with no workspace_id is not workspace-keyed");
    },
  },
];
