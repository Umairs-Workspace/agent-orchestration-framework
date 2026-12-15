import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { stripComments } from "../../support/source-slice.mjs";

const source = async file => stripComments(await readFile(new URL("../../../packages/" + file + ".mjs", import.meta.url), "utf8"));

// A status move must acquire live evidence before the shared transition.
// The storage guard runs again immediately before committing the signed bytes.
function ordered(text, ...steps) {
  let cursor = 0;
  for (const step of steps) {
    const at = text.indexOf(step, cursor);
    assert.ok(at >= 0, "missing or out-of-order acceptance step " + step);
    cursor = at + step.length;
  }
}

export const archTests = [{
  name: "arch/236 FF-23603 · only the guarded status transition publishes current spec evidence",
  async run() {
    const status = await source("work/src/commands/item-status");
    const check = text => ordered(text, "await spec.requireProof(", "await spec.prepare(", "await transitionItemStatus(");
    check(status);
    assert.throws(() => check(status.replace("await spec.requireProof(", "await transitionItemStatus(")), /requireProof/);
    const proof = await source("work/src/acceptor/spec-status");
    ordered(proof, "await checkDeliveryPlan(", "await specContent(", "evaluateSpec(");
    ordered(proof, "prepareSpecClose(", "await checkGates()", "await inspect(", "proof.snapshot !== current.snapshot");
    const writer = await source("work/src/records");
    ordered(writer, "await guardSpecClose(", "await writeText(");
    const board = await source("work/src/store/board-publication");
    assert.doesNotMatch(board, /\b(?:renderSignOff|evaluateSpec|prepareSpecClose)\s*\(/u);
    assert.match(board, /await guardSpecClose\(/u);
  },
}];
