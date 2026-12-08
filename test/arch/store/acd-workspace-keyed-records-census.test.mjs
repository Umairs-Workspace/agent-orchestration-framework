// Fitness function FF-22402 · acd-workspace-keyed-records-census (milestone 224 / ADR-001).
//
//   Every runtime-root record whose frozen key list carries `workspaceId`, and every path built
//   from a workspace id, is in the workspace-keyed register with a disposition.
//
// A file place holds the id in its record, in its NAME, or both: `loop-starts/` is
// `<workspaceId>--<scope>.json` and carries `workspaceId` inside too. Measured, three claims:
//   1. Each `Object.freeze([...])` key list holding "workspaceId" is registered by its owning
//      module and its constant's name; each path built from a workspace id (a `path.join` over
//      one, or a file-name template that interpolates one through a segment helper or ends in
//      `.json`) has a registered place with a name carrier in its module.
//   2. Every key list and name carrier the register names is still found in its owner.
//   3. Self-check (non-vacuous): a planted unregistered key list and path trip the census.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { WORKSPACE_KEYED_PLACES } from "@aof/mesh/workspace-keyed-places";
import { readRuntimeFiles } from "../../support/read-src-files.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const WORKSPACE_ID = /\b(?:workspaceId|workspace_id)\b/;

function stripComments(source) {
  // Line comments first, then blocks (TECH_DEBT item 24): a line comment holding a block opener
  // must never blind the scan.
  return source.replace(/(^|[^:"'`\\])\/\/[^\n]*/g, "$1").replace(/\/\*[\s\S]*?\*\//g, "");
}

function balancedArgs(code, open) {
  let depth = 0;
  for (let index = open; index < code.length; index += 1) {
    if (code[index] === "(") depth += 1;
    else if (code[index] === ")" && --depth === 0) return code.slice(open + 1, index);
  }
  return "";
}

// keyListsIn(code) → the names of the frozen key lists that carry "workspaceId". A key list is an
// array of string literals and nothing else, which keeps a frozen array of objects out. The comma
// between literals is required, so a list matches one way only: an optional comma let `"" ""`
// split many ways and backtrack exponentially (CodeQL js/redos, PR #30).
export function keyListsIn(code) {
  const names = [];
  for (const match of code.matchAll(/(?:const|let)\s+([A-Z][A-Z0-9_]*)\s*=\s*Object\.freeze\(\[(\s*["'][^"'\n]*["'](?:\s*,\s*["'][^"'\n]*["'])*\s*,?\s*)\]/g)) {
    if (/["']workspaceId["']/.test(match[2])) names.push(match[1]);
  }
  return names;
}

// pathBuildsIn(code) → each path built from a workspace id, as the snippet that builds it.
export function pathBuildsIn(code) {
  const hits = [];
  for (const match of code.matchAll(/\bpath\.join\(/g)) {
    const args = balancedArgs(code, match.index + match[0].length - 1);
    if (WORKSPACE_ID.test(args)) hits.push(`path.join(${args})`);
  }
  for (const match of code.matchAll(/`[^`]*`/g)) {
    const template = match[0];
    const interpolations = [...template.matchAll(/\$\{([^}]*)\}/g)].map((part) => part[1]);
    if (!interpolations.some((part) => WORKSPACE_ID.test(part))) continue;
    const throughSegment = interpolations.some((part) => WORKSPACE_ID.test(part) && /\w*(?:Segment|Leaf|segment|leaf)\w*\s*\(/.test(part));
    if (throughSegment || /\.json`$/.test(template)) hits.push(template);
  }
  return hits;
}

const keyListEntries = () => WORKSPACE_KEYED_PLACES.filter((entry) => entry.keyList != null);
const nameCarrierEntries = () => WORKSPACE_KEYED_PLACES.filter((entry) => entry.owner != null && (entry.carrier.fileName != null || entry.carrier.dirName != null));

// unregistered({ keyLists, paths }) → each found carrier no register entry claims.
export function unregistered({ keyLists, paths }) {
  const offenders = [];
  for (const { rel, name } of keyLists) {
    if (!keyListEntries().some((entry) => entry.owner === rel && entry.keyList === name)) offenders.push(`${rel}: key list ${name} carries workspaceId`);
  }
  for (const { rel, snippet } of paths) {
    if (!nameCarrierEntries().some((entry) => entry.owner === rel)) offenders.push(`${rel}: a path built from a workspace id — ${snippet.replace(/\s+/g, " ").slice(0, 120)}`);
  }
  return offenders;
}

async function census() {
  const keyLists = [];
  const paths = [];
  for (const file of await readRuntimeFiles(repoRoot)) {
    const code = stripComments(await readFile(file.path, "utf8"));
    if (!WORKSPACE_ID.test(code)) continue;
    const rel = path.relative(repoRoot, file.path).split(path.sep).join("/");
    for (const name of keyListsIn(code)) keyLists.push({ rel, name });
    for (const snippet of pathBuildsIn(code)) paths.push({ rel, snippet });
  }
  return { keyLists, paths };
}

export const archTests = [
  {
    name: "arch/224 FF-22402 (acd-workspace-keyed-records-census): every key list carrying workspaceId and every path built from a workspace id is in the register",
    async run() {
      const found = await census();
      assert.ok(found.keyLists.length >= 4, `the census finds the loop records' key lists (found ${found.keyLists.length})`);
      assert.ok(found.paths.length >= 3, `the census finds the descriptor, loop-start and checkout paths (found ${found.paths.length})`);
      const offenders = unregistered(found);
      assert.deepEqual(offenders, [], `register each in packages/mesh/src/workspace-keyed-places.mjs with a disposition (ADR-001):\n  ${offenders.join("\n  ")}`);
    },
  },
  {
    name: "arch/224 FF-22402 (acd-workspace-keyed-records-census): every key list and name carrier the register names is still found in its owner",
    async run() {
      const found = await census();
      const stale = [];
      for (const entry of keyListEntries()) {
        if (!found.keyLists.some(({ rel, name }) => rel === entry.owner && name === entry.keyList)) stale.push(`${entry.place}: ${entry.owner} has no key list ${entry.keyList} carrying workspaceId`);
      }
      for (const entry of nameCarrierEntries()) {
        if (!found.paths.some(({ rel }) => rel === entry.owner)) stale.push(`${entry.place}: ${entry.owner} builds no path from a workspace id`);
      }
      assert.deepEqual(stale, [], `the register names carriers the code no longer has:\n  ${stale.join("\n  ")}`);
    },
  },
  {
    name: "arch/224 FF-22402 (acd-workspace-keyed-records-census): self-check — a planted unregistered key list and path trip the census and are named",
    run() {
      const planted = [
        "const NEW_KEYS = Object.freeze([\n  \"id\", \"workspaceId\",\n]);",
        "const leaf = path.join(root, \"things\", `${flatLeaf(workspaceId)}.json`);",
        "const name = `${safeSegment(options.workspaceId)}~x`;",
      ].join("\n");
      assert.deepEqual(keyListsIn(planted), ["NEW_KEYS"]);
      const paths = pathBuildsIn(planted);
      assert.equal(paths.length, 3, "the path.join, its .json leaf and the segment template are each found");
      const offenders = unregistered({ keyLists: [{ rel: "planted.mjs", name: "NEW_KEYS" }], paths: paths.map((snippet) => ({ rel: "planted.mjs", snippet })) });
      assert.equal(offenders.length, 4);
      assert.ok(offenders.every((line) => line.startsWith("planted.mjs: ")));
      const message = "throw new Error(`workspace \"${workspaceId}\" has no checkout`);";
      assert.deepEqual(pathBuildsIn(message), [], "a message naming the id is not a path");
      assert.deepEqual(keyListsIn("const OTHER = Object.freeze([\"nodeId\"]);"), []);
      assert.deepEqual(keyListsIn("const PLACES = Object.freeze([place({ field: \"workspaceId\" })]);"), [], "an array of objects is not a key list");
    },
  },
];
