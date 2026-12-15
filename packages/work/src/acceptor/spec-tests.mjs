import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { writeText } from "@aof/foundation/fs";
import { specPaths } from "../plan-store.mjs";
import { withSpecClose } from "./spec-close.mjs";

const directory = item => path.join(item.dir, specPaths.tests);
export const isCaseFile = name => /^\d{8}T\d{9}Z-[0-9a-f]{12}-\d+(?:-\d+)?\.json$/u.test(name);

// Publish only named cases from an explicit owner-bound invocation. The
// selection cache is disposable and cannot substitute for the regression gate.
export async function publishSpecCases(item, record) {
  const { id, instant, spec, item: owner } = record;
  if (!spec?.cases.length) return;
  if (owner !== item.ref || !isCaseFile(id + ".json")) throw new Error("Invalid spec case record.");
  const evidence = { id, owner, revision: spec.revision, content: spec.content, instant, cases: spec.cases };
  await withSpecClose(item, () => writeText(path.join(directory(item), id + ".json"), JSON.stringify(evidence, null, 2) + "\n"));
}

export async function specTests(item) {
  const dir = directory(item);
  const names = await readdir(dir).catch(error => {
    if (error.code !== "ENOENT") throw error;
    return [];
  });
  const tests = [];
  for (const name of names.filter(isCaseFile).sort()) {
    const row = JSON.parse(await readFile(path.join(dir, name), "utf8"));
    if (row.id + ".json" !== name || row.owner !== item.ref || !Array.isArray(row.cases)) {
      throw new Error("Invalid case evidence in " + name);
    }
    tests.push(row);
  }
  return tests;
}
