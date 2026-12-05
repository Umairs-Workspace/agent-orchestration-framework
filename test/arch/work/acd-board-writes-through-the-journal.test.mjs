import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { readRuntimeFiles } from "../../support/read-src-files.mjs";

// milestone 219 — FF-21902: only the publication journal writes to a board. A board write is a
// call of `applyChanges`; it is made in `board-publication.mjs` and `board-conflicts.mjs`, which
// persist intent before the write and verify after it (209/ADR-002, 219/ADR-002 and ADR-005). The
// store interface's own forwarding is the other place the name is called.
const root = fileURLToPath(new URL("../../..", import.meta.url));
const JOURNAL = new Set([
  "packages/work/src/store/board-publication.mjs",
  "packages/work/src/store/board-conflicts.mjs",
]);
const FORWARDING = new Set([
  "packages/work/src/store/board-store.mjs",
  "packages/work/src/store/board-definition.mjs",
  "packages/work/src/store/work-item-store.mjs",
]);

function boardWriters(file, source) {
  if (file.startsWith(".aof/boards/")) return [];
  const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const found = [];
  function visit(node) {
    if (ts.isCallExpression(node)) {
      const callee = node.expression;
      const name = ts.isPropertyAccessExpression(callee) ? callee.name.text : ts.isIdentifier(callee) ? callee.text : null;
      if (name === "applyChanges") found.push(`${file}:${ast.getLineAndCharacterOfPosition(node.getStart()).line + 1}`);
    }
    ts.forEachChild(node, visit);
  }
  visit(ast);
  return found;
}

export const archTests = [
  { name: "arch/219 FF-21902 only the publication journal writes to a board", async run() {
    const files = await readRuntimeFiles(root);
    assert.ok(files.some(file => file.rel === "packages/work/src/store/board-migration.mjs"), "the stream publication module is scanned");
    const callers = (await Promise.all(files.map(async file => boardWriters(file.rel, await readFile(file.path, "utf8"))))).flat();
    const outside = callers.filter(caller => !JOURNAL.has(caller.split(":")[0]) && !FORWARDING.has(caller.split(":")[0]));
    assert.deepEqual(outside, [], "applyChanges is called only by the publication journal");
    assert.deepEqual([...new Set(callers.map(caller => caller.split(":")[0]).filter(file => JOURNAL.has(file)))].sort(), [...JOURNAL].sort(),
      "both journal modules still own a board write");
  } },
  { name: "arch/219 FF-21902 catches a planted applyChanges call in a command module, naming the caller", run() {
    const planted = 'export async function run(store) {\n  return store.applyChanges({ changes: [] });\n}\n';
    assert.deepEqual(boardWriters("packages/work/src/commands/board-publish-stream.mjs", planted), ["packages/work/src/commands/board-publish-stream.mjs:2"]);
    assert.deepEqual(boardWriters(".aof/boards/linear/adapter.mjs", planted), [], "a project's own adapter is outside shared code");
  } },
];
