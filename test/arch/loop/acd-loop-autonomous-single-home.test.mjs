import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { matchedBraceBody, stripComments } from "../../support/source-slice.mjs";

function check(file, source) {
  const code = stripComments(source);
  const calls = [...code.matchAll(/(?<!function )\b(?:drivePhase|spawnLaneDrive)\(\{/gu)];
  assert.ok(calls.length, file);
  for (const call of calls) {
    assert.match(matchedBraceBody(code, call.index), /\bautonomous:\s*(?:declaration|verifyDeclaration)\.autonomous\b/u, file + ": " + call[0] + " on line " + code.slice(0, call.index).split("\n").length);
  }
}
export const archTests = [{
  name: "213/04 FF-21304 every drive obtains autonomy from its loop declaration, including retry and answer",
  async run() {
    for (const file of ["commands/loop.mjs", "cycle.mjs", "wave.mjs"]) {
      const text = await readFile(new URL("../../../packages/work-loop/src/" + file, import.meta.url), "utf8");
      check(file, text);
      if (file === "commands/loop.mjs") {
        const mutant = text.replace(/(drivePhase\(\{[^\n]*?retryRecord, fix, answer,[^\n]*?autonomous: )declaration\.autonomous/u, "$1true");
        assert.notEqual(mutant, text);
        assert.throws(() => check(file, mutant), /commands\/loop.mjs/u);
      }
    }
  },
}];
