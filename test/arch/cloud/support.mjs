// What the cloud controls share: the package's own sources, a syntax tree, and a plant that must land.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { readRuntimeFiles } from "../../support/read-src-files.mjs";

export const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const HOME = "packages/cloud/src/";

// → [{ rel, text }], rel within the package's src for its own files.
export async function sources({ all = false } = {}) {
  const files = (await readRuntimeFiles(repoRoot, { runtime: "node" })).filter((file) => all || file.rel.startsWith(HOME));
  const read = await Promise.all(files.map(async (file) => ({ rel: file.rel.startsWith(HOME) ? file.rel.slice(HOME.length) : file.rel, text: await readFile(file.path, "utf8") })));
  for (const name of ["pool.mjs", "collect.mjs", "vm/save.mjs", "vm/supervisor.mjs"]) assert.ok(read.some((file) => file.rel === name), `${name} was read`);
  return read;
}

// The same sources with one change. A plant that did not land would prove nothing.
export function plant(files, rel, from, to) {
  const file = files.find((entry) => entry.rel === rel);
  assert.ok(file.text.split(from).length === 2, `the plant lands once in ${rel}: ${from}`);
  return files.map((entry) => (entry === file ? { rel, text: file.text.replace(from, () => to) } : entry));
}

export function eachNode({ rel, text }, visit) {
  const tree = ts.createSourceFile(rel, text, ts.ScriptTarget.Latest, true);
  const walk = (node) => { visit(node, tree); ts.forEachChild(node, walk); };
  walk(tree);
}
export { ts };

// The named function a node sits in, or "" at the top of a module.
export function enclosing(node) {
  for (let at = node.parent; at; at = at.parent) {
    if (ts.isFunctionDeclaration(at) && at.name) return at.name.text;
    if ((ts.isArrowFunction(at) || ts.isFunctionExpression(at)) && ts.isVariableDeclaration(at.parent)) return at.parent.name.getText();
  }
  return "";
}
