import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { readRuntimeFiles } from "../../support/read-src-files.mjs";

// milestone 219 — FF-21904: only the document sync writes documents to a board. A document write
// is a call of `writeDocuments`; it is made in `board-documents.mjs`, which decides which files are
// board-held, merges against each document's base and latches a conflict (219/ADR-007). The
// definition loader's binding is the other place the name is called. The Linear template places
// what it is handed: it names no work-dir path and reads no file.
const root = fileURLToPath(new URL("../../..", import.meta.url));
const DOOR = "packages/work/src/store/board-documents.mjs";
const FORWARDING = new Set(["packages/work/src/store/board-definition.mjs"]);
const LINEAR = path.join(root, "packages", "work", "assets", "boards", "linear");

function documentWriters(file, source) {
  if (file.startsWith(".aof/boards/")) return [];
  const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const found = [];
  function visit(node) {
    if (ts.isCallExpression(node)) {
      const callee = node.expression;
      const name = ts.isPropertyAccessExpression(callee) ? callee.name.text : ts.isIdentifier(callee) ? callee.text : null;
      if (name === "writeDocuments") found.push(`${file}:${ast.getLineAndCharacterOfPosition(node.getStart()).line + 1}`);
    }
    ts.forEachChild(node, visit);
  }
  visit(ast);
  return found;
}

// A template module that reaches the work tree: names it, or imports the file system to read one.
function workTreeReach(file, source) {
  const found = [];
  if (/wiki\/work|work\.dir|workDir|\.aof-board-key/u.test(source)) found.push(`${file}: names a work-dir path`);
  if (/from\s+["']node:fs(?:\/promises)?["']|\bread(?:File|dir)(?:Sync)?\s*\(/u.test(source)) found.push(`${file}: reads a file`);
  return found;
}

export const archTests = [
  { name: "arch/219 FF-21904 only the document sync writes documents to a board", async run() {
    const files = await readRuntimeFiles(root);
    assert.ok(files.some(file => file.rel === DOOR), "the document sync is scanned");
    const callers = (await Promise.all(files.map(async file => documentWriters(file.rel, await readFile(file.path, "utf8"))))).flat();
    const outside = callers.filter(caller => caller.split(":")[0] !== DOOR && !FORWARDING.has(caller.split(":")[0]));
    assert.deepEqual(outside, [], "writeDocuments is called only by board-documents.mjs");
    assert.ok(callers.some(caller => caller.startsWith(`${DOOR}:`)), "the document sync still owns the write");
  } },
  { name: "arch/219 FF-21904 the Linear template names no work-dir path and reads no file", async run() {
    // The template's document placement and its transport handle text and bytes they are handed.
    for (const name of ["documents.mjs", "adapter.mjs", "graphql.mjs"]) {
      assert.deepEqual(workTreeReach(name, await readFile(path.join(LINEAR, name), "utf8")).filter(row => name !== "graphql.mjs" || !row.endsWith("reads a file")), [], name);
    }
    assert.ok((await readdir(LINEAR)).includes("documents.mjs"), "the template places the documents");
  } },
  { name: "arch/219 FF-21904 catches a planted writeDocuments call in a command module, naming the caller", run() {
    const planted = 'export async function run(board) {\n  return board.writeDocuments({ items: [] });\n}\n';
    assert.deepEqual(documentWriters("packages/work/src/commands/board-documents.mjs", planted), ["packages/work/src/commands/board-documents.mjs:2"]);
    assert.deepEqual(documentWriters(".aof/boards/linear/adapter.mjs", planted), [], "a project's own adapter is outside shared code");
    assert.deepEqual(workTreeReach("documents.mjs", 'import { readFile } from "node:fs/promises";\nconst home = "wiki/work";\n'),
      ["documents.mjs: names a work-dir path", "documents.mjs: reads a file"]);
  } },
];
