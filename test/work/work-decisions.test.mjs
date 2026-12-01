import assert from "node:assert/strict";
import path from "node:path";
import { withExamplesProject, mapOf, R, E, Q, QUESTIONS } from "../examples/doctor-examples-lane.test.mjs";
import { readFile, writeFile } from "node:fs/promises";
import { readDecisions, decisionNamed } from "@aof/contracts/decision-record";
import { artifactEntry } from "@aof/work/artifacts";

const template = new URL("../../packages/acd/assets/templates/milestone/DECISIONS.md", import.meta.url);
const installed = new URL("../../.aof/templates/work/milestone/DECISIONS.md", import.meta.url);

export const workDecisionsTests = [{
  name: "213/01 doctor keeps an open question open beside a decision register",
  run: () => withExamplesProject({ examples: { enabled: true }, milestone: "7", story: "2" }, async fx => {
    const text = await readFile(template, "utf8");
    const file = path.join(fx.milestone.dir, "DECISIONS.md");
    await writeFile(file, text);
    await fx.writeMap(fx.s04, mapOf(R(1, E(1)), QUESTIONS(Q(2, "business", "open"))));
    const doctor = () => fx.cli("work", "doctor", fx.s04.ref, "--json").json;
    const complete = doctor();
    assert.ok(complete.findings.some(row => row.code === "example-question-open" && row.message.includes("Q2")));
    assert.ok(complete.findings.every(row => !row.code.startsWith("decision-") && row.code !== "example-provenance-unanchored"));
    await writeFile(file, text + "\n## D3 · Missing a decision\n");
    const incomplete = doctor();
    assert.equal(incomplete.healthy, false);
    assert.ok(incomplete.findings.some(row => row.code === "decision-incomplete" && row.message.includes("D3")));
  }),
}, {
  name: "213/01 a decision has five required fields and at least one evidence pointer",
  async run() {
    const source = await readFile(template, "utf8");
    const entry = text => decisionNamed(readDecisions(text), "D1");
    const full = entry(source);
    assert.equal(full.settles, "7/2 Q2");
    assert.equal(full.complete, true);
    for (const key of ["settles", "decision", "evidence", "why", "taken"]) {
      const omitted = source.replace(new RegExp(`^- \\*\\*${key}:\\*\\*.*$`, "imu"), "");
      assert.deepEqual(entry(omitted).missing, [key]);
    }
    for (const [value, pointers] of [["", []], ["none", []], ["none — nothing in the record bore on it", []],
      [" ; ", []], ["SPEC.md#scope;", ["SPEC.md#scope"]], ["SPEC.md#scope; session abc 2026-11-29", ["SPEC.md#scope", "session abc 2026-11-29"]]]) {
      const result = entry(source.replace("- **Evidence:** SPEC.md#scope", "- **Evidence:** " + value));
      assert.deepEqual(result.evidence, pointers);
      assert.equal(result.complete, pointers.length > 0);
    }
    assert.deepEqual(entry(source.replace(/^- \*\*Decision:\*\*.*$/mu, "- **Decision:** ")).missing, ["decision"]);
    assert.deepEqual(readDecisions(source), readDecisions(source.replaceAll("\n", "\r\n")));
  },
}, {
  name: "213/01 unique positive D identifiers resolve, comments and duplicate headings do not",
  run() {
    for (const id of ["D1", "D12", "D0", "D01", "d1", "F1"]) {
      const register = readDecisions(`## ${id} · question`);
      assert.equal(Boolean(decisionNamed(register, id)), ["D1", "D12"].includes(id));
    }
    const duplicate = readDecisions("## D2 · First\n## D2 · Second");
    assert.deepEqual(duplicate.duplicates, ["D2"]);
    assert.equal(decisionNamed(duplicate, "D2"), null);
    for (const text of ["", "a document", "<!--\n## D1 · hidden", "<!--\n## D1 · hidden\n-->"]) {
      assert.deepEqual(readDecisions(text), { entries: [], duplicates: [] });
    }
  },
}, {
  name: "213/01 the installed milestone template and artifact resolve to the documented register",
  async run() {
    assert.deepEqual(artifactEntry("DECISIONS"), { name: "DECISIONS", file: "DECISIONS.md" });
    const source = await readFile(template, "utf8");
    assert.ok(source.startsWith("---\ndoc: decisions\n---"));
    assert.ok((await readFile(installed, "utf8")).endsWith(source));
    assert.equal(decisionNamed(readDecisions(source), "D1").complete, true);
  },
}];
