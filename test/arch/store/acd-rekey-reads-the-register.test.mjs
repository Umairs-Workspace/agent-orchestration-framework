// Fitness function FF-22403 · acd-rekey-reads-the-register (milestone 224 / ADR-001, ADR-002).
//
//   The rekey and `scripts/prune-projection.mjs` spell no list of table names of their own, and
//   every `move` place in the workspace-keyed register is claimed by exactly one rekey participant.
//
// The prune's own list of 8 missed 5 of the 13 tables. A second list in the rekey would go stale
// the same way, and a place no participant claims would keep naming the duplicate id after an
// apply that reported success. Measured, three claims:
//   1. No rekey module, and not the prune, holds an array literal spelling two or more of the
//      register's table names: a list of them is the register's alone. (One name is not a list:
//      the prune's `--node` delete names `global_node_workspaces` beside the node table.)
//   2. The participants' claims cover every `move` and `follows-assignment` place, each once, and
//      claim nothing the register does not name.
//   3. Self-check (non-vacuous): a planted list, an unclaimed place and a doubly claimed place
//      each trip the detector that is meant to catch them.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { WORKSPACE_KEYED_PLACES } from "@aof/mesh/workspace-keyed-places";
import { SQLITE_REKEY_CLAIMS } from "@aof/mesh/rekey-sqlite-participants";
import { FILE_REKEY_CLAIMS } from "@aof/mesh/rekey-file-participants";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const READERS = [
  "packages/mesh/src/workspace-rekey.mjs",
  "packages/mesh/src/rekey-sqlite-participants.mjs",
  "packages/mesh/src/rekey-file-participants.mjs",
  "packages/mesh/src/commands/rekey.mjs",
  "scripts/prune-projection.mjs",
];

function stripComments(source) {
  // Line comments first, then blocks (TECH_DEBT item 24): a line comment holding a block opener
  // must never blind the scan.
  return source.replace(/(^|[^:"'`\\])\/\/[^\n]*/g, "$1").replace(/\/\*[\s\S]*?\*\//g, "");
}

const registeredTables = () => WORKSPACE_KEYED_PLACES.filter((entry) => entry.kind === "sqlite-table" && !entry.place.includes(".")).map((entry) => entry.place);

// The text of the array literal opening at `open`, up to its matching close.
function arrayAt(code, open) {
  let depth = 0;
  for (let index = open; index < code.length; index += 1) {
    if (code[index] === "[") depth += 1;
    else if (code[index] === "]" && --depth === 0) return code.slice(open, index + 1);
  }
  return "";
}

// tableListsIn(code) → each array literal in this source that spells two or more of the
// register's table names, as the names it spells. A single name beside other words is not a list.
export function tableListsIn(code, tables = registeredTables()) {
  const lists = [];
  for (let open = code.indexOf("["); open >= 0; open = code.indexOf("[", open + 1)) {
    const literal = arrayAt(code, open);
    const spelled = tables.filter((table) => new RegExp(`["'\`]${table}["'\`]`).test(literal));
    if (spelled.length >= 2) lists.push(spelled);
  }
  return lists;
}

// claimFaults(register, claims) → each `move` or `follows-assignment` place claimed by no
// participant or by more than one, and each claim the register does not name.
export function claimFaults(register, claims) {
  const owed = register.filter((entry) => entry.disposition === "move" || entry.disposition === "follows-assignment").map((entry) => entry.place);
  const claimed = Object.entries(claims).flatMap(([participant, places]) => places.map((place) => ({ participant, place })));
  const faults = [];
  for (const place of owed) {
    const by = claimed.filter((claim) => claim.place === place).map((claim) => claim.participant);
    if (by.length === 0) faults.push(`${place}: claimed by no participant`);
    if (by.length > 1) faults.push(`${place}: claimed by ${by.join(" and ")}`);
  }
  for (const { participant, place } of claimed) if (!owed.includes(place)) faults.push(`${participant} claims ${place}, which the register does not owe a move`);
  return faults;
}

const participantClaims = () => ({ ...SQLITE_REKEY_CLAIMS, ...FILE_REKEY_CLAIMS });

export const archTests = [
  {
    name: "arch/224 FF-22403 (acd-rekey-reads-the-register): the rekey and the prune spell no list of table names of their own",
    async run() {
      const offenders = [];
      for (const rel of READERS) {
        for (const spelled of tableListsIn(stripComments(await readFile(path.join(repoRoot, rel), "utf8")))) offenders.push(`${rel}: a list of ${spelled.join(", ")}`);
      }
      assert.deepEqual(offenders, [], `take the tables from packages/mesh/src/workspace-keyed-places.mjs:\n  ${offenders.join("\n  ")}`);
    },
  },
  {
    name: "arch/224 FF-22403 (acd-rekey-reads-the-register): every move place in the register is claimed by exactly one rekey participant",
    run() {
      const faults = claimFaults(WORKSPACE_KEYED_PLACES, participantClaims());
      assert.deepEqual(faults, [], `every place the register owes a move needs exactly one participant:\n  ${faults.join("\n  ")}`);
      assert.ok(Object.values(participantClaims()).flat().length >= 20, "the claims are non-vacuous");
    },
  },
  {
    name: "arch/224 FF-22403 (acd-rekey-reads-the-register): self-check — a planted list, an unclaimed place and a double claim are each detected",
    run() {
      assert.deepEqual(tableListsIn('const TABLES = [\n  "work_items",\n  "workspaces",\n];'), [["workspaces", "work_items"]]);
      assert.equal(tableListsIn('const DISPATCH = [{ table: "global_assignments" }, { table: "global_resync_requests" }];').length, 1, "an array of objects naming tables is a list too");
      assert.deepEqual(tableListsIn('for (const t of ["global_nodes", "global_node_workspaces"]) {}'), [], "one register name beside a node table is not a list");
      assert.deepEqual(tableListsIn('if (present.has("global_assignments")) db.prepare("SELECT 1 FROM work_item_runs");'), [], "names outside an array are not a list");
      const register = [{ place: "t", disposition: "move" }, { place: "u", disposition: "move" }, { place: "h", disposition: "history" }];
      assert.deepEqual(claimFaults(register, { a: ["t"] }), ["u: claimed by no participant"]);
      assert.deepEqual(claimFaults(register, { a: ["t", "u"], b: ["u"] }), ["u: claimed by a and b"]);
      assert.deepEqual(claimFaults(register, { a: ["t", "u", "h"] }), ["a claims h, which the register does not owe a move"]);
    },
  },
];
