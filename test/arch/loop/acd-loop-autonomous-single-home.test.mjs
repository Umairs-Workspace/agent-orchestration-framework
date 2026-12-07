import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { matchedBraceBody, stripComments } from "../../support/source-slice.mjs";

function check(file, source) {
  const code = stripComments(source);
  const calls = [...code.matchAll(/(?<!function )\b(?:drivePhase|spawnLaneDrive)\(\{/gu)];
  assert.ok(calls.length, file);
  for (const call of calls) {
    const body = matchedBraceBody(code, call.index);
    // 222/02 — a lane's review spawn FORWARDS the arguments `drivePhase` composed (`{ ...args, … }`), and
    // those already carry the autonomy drivePhase took from the declaration. A forwarder that sets its
    // own autonomy is still held to the rule.
    if (/^\s*\.\.\.args\b/u.test(body) && !/\bautonomous\s*:/u.test(body)) continue;
    assert.match(body,/\bautonomous:\s*(?:declaration|verifyDeclaration)\.autonomous\b/u, file + ": " + call[0] + " on line " + code.slice(0, call.index).split("\n").length);
  }
}
export const archTests = [{
  name: "213/04 FF-21304 every drive obtains autonomy from its loop declaration, including retry and answer",
  async run() {
    for (const file of ["commands/loop.mjs", "cycle.mjs", "wave.mjs"]) {
      const text = await readFile(new URL("../../../packages/work-loop/src/" + file, import.meta.url), "utf8");
      check(file, text);
      if (file === "wave.mjs") {
        // The forwarder exemption is narrow: a forwarder that sets autonomy of its own is caught.
        const mutant = text.replace(/spawnLaneDrive\(\{ \.\.\.args, /u, "spawnLaneDrive({ ...args, autonomous: true, ");
        assert.notEqual(mutant, text, "the lane's review forwarder is present");
        assert.throws(() => check(file, mutant), /wave.mjs/u);
      }
      if (file === "commands/loop.mjs") {
        const mutant = text.replace(/(drivePhase\(\{[^\n]*?retryRecord, fix, answer,[^\n]*?autonomous: )declaration\.autonomous/u, "$1true");
        assert.notEqual(mutant, text);
        assert.throws(() => check(file, mutant), /commands\/loop.mjs/u);
      }
    }
  },
}];
