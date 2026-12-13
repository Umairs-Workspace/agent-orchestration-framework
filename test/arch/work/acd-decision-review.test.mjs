import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { compareDecisionRevision, decisionRevision, readDecisionRevision } from "@aof/work/decision-review";

export const archTests = [{
  name: "arch/230 FF-23003 · owner and revision use the shared ADR, decision and historical phase readers",
  async run() {
    const source = await readFile(new URL("../../../packages/work/src/decision-review.mjs", import.meta.url), "utf8");
    for (const name of ["headingCaptureRe", "extractAdrBlocks", "readDecisions", "currentRunPhase"]) {
      assert.ok(source.includes(name + "("), name);
    }
    const architecture = "## ADR-001 · One\nChoice\n## Fitness functions\n\n| x |\n";
    const current = decisionRevision({ owner: "7", architecture });
    const evidence = { ...current, kind: "decision-review", verdict: "clean" };
    for (const ref of ["7/2", "7/3"]) {
      const child = await readDecisionRevision({ ref, type: "story", dir: "/work/7/stories/2" }, {
        read: async file => file.endsWith("ARCHITECTURE.md") ? architecture : "",
      });
      assert.equal(compareDecisionRevision(child, { evidence }).state, "covered");
      assert.equal(compareDecisionRevision(child, { evidence: { ...evidence, kind: "code-review" } }).owed, true);
    }
    assert.equal(compareDecisionRevision(decisionRevision({ owner: "7" }), { evidence }).owed, true);
  },
}];
