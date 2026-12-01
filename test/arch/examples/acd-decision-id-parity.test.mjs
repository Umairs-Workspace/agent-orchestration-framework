import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { decisionNamed, readDecisions } from "@aof/contracts/decision-record";
import { parseExampleMap } from "@aof/specification-by-example/map";

function checkIds(parse) {
  for (const id of ["D1", "D12", "D0", "D01", "d1", "F1", "D1 D2"]) {
    const expected = ["D1", "D12"].includes(id);
    const register = readDecisions(`## ${id} · Question`);
    assert.equal(Boolean(decisionNamed(register, id)), expected, `register: ${id}`);
    const map = parse(`## R1 · Rule\n- E1 · Result [decided ${id}]\n## Questions\n- Q1 · policy · decided ${id} · Question`);
    assert.equal(map.questions[0].pointer === id, expected, `map question: ${id}`);
    assert.equal(map.rules[0].examples[0]?.decision === id, expected, `map example: ${id}`);
  }
}

export const archTests = [{
  name: "arch/213 FF-21302 — register and both map positions admit the same decision ids",
  async run() {
    checkIds(parseExampleMap);
    const source = await readFile(new URL("../../../packages/specification-by-example/src/map.mjs", import.meta.url), "utf8");
    const mutant = source.replace("decided (D[1-9]", "decided (D[0-9]");
    assert.notEqual(mutant, source);
    const { parseExampleMap: acceptZero } = await import("data:text/javascript;base64," + Buffer.from(mutant).toString("base64"));
    assert.throws(() => checkIds(acceptZero), /map question: D0/u);
  },
}];
