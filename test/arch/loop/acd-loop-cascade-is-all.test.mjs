import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { readSrcFiles } from "../../support/read-src-files.mjs";
import { stripComments } from "../../support/source-slice.mjs";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const child = "packages/work-loop/src/child-drive.mjs";

function checkCascade(file, source) {
  const code = stripComments(source);
  for (const token of code.matchAll(/(["'])\s?--all\1/gu)) {
    const guard = /\b(\w+)\s*===\s*true\s*\?\s*\[?\s*$/u.exec(code.slice(0, token.index));
    assert.equal(guard?.[1], "all", `${file}: ${guard?.[1] ?? "unguarded"} produces ${token[0]}`);
  }
  assert.doesNotMatch(code, /\bautonomous\s*[:=]\s*(?:act\.all|all\b|isWholeItemCascade)|\ball\s*[:=]\s*(?:act\.)?autonomous\b|isWholeItemCascade\([^;]*?\?\s*\{\s*autonomous\b/u, file);
}

export const archTests = [{
  name: "arch/213 FF-21301 — both cascade flags are composed from all",
  async run() {
    const files = (await readSrcFiles(root)).filter(file => file.rel.startsWith("packages/work-loop/src/"));
    assert.ok(files.some(file => file.rel === child));
    for (const file of files) checkCascade(file.rel, await readFile(file.path, "utf8"));
    const source = await readFile(new URL("../../../" + child, import.meta.url), "utf8");
    const mutant = source.replace('all === true ? ["--all"]', 'autonomous === true ? ["--all"]');
    assert.throws(() => checkCascade(child, mutant), /child-drive\.mjs: autonomous/u);
  },
}];
