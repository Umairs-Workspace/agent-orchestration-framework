import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { harnessInventory } from "@aof/work/guardrails";
import { defaultApplication } from "aof/default-application";
import { checkChallenges, recordChallenge } from "@aof/work/decision-review";

export const challengeTests = [{
  name: "arch/233 FF-23301 · E1–E3 record reliance and hold affected work",
  async run() {
    const projectRoot = await mkdtemp(path.join(os.tmpdir(), "decision-"));
    const workDir = path.join(projectRoot, "work");
    const source = path.join(workDir, "archive/06_milestone_tools");
    const clause = "Bind by manifest name.";
    const original = "## ADR-001 · Contract\n" + clause + "\nStay neutral.\n";
    const file = path.join(source, "ARCHITECTURE.md");
    const report = async data => {
      await writeFile(path.join(projectRoot, "report.json"), JSON.stringify(data));
      return recordChallenge({ workDir, projectRoot }, { ref: "08", challenge: "report.json" });
    };
    try {
      await mkdir(source, { recursive: true });
      await writeFile(file, original);
      for (const id of ["00", "01"]) await mkdir(path.join(workDir, "08_milestone_apps/stories", id + "_story_peer"), { recursive: true });
      const target = { decision: "06/ADR-001", clause, role: "architect", phase: "refine", affected: ["08/01"] };
      const reliance = { ...target, kind: "reliance", assumption: "The peer exports the name.",
        evidence: "Listing includes read.", overturn: "Peer rejects read." };
      await report(reliance);
      await report({ ...target, role: "reviewer", phase: "review", kind: "request", question: "Which peer listed it?" });
      await checkChallenges(workDir, "08/01");
      const conflict = { ...reliance, kind: "contradiction", role: "developer", phase: "build",
        basis: "behaviour", counterexample: "Peer lists fetch. Calling read failed.", consequence: "Reads fail." };
      for (const changes of [{ evidence: "" }, { affected: ["08/03"] }, { affected: ["06"] }, { clause: "ADR-001" }, { basis: "guess" }]) {
        await assert.rejects(report({ ...conflict, ...changes }), { code: "decision-challenge-invalid" });
      }
      await writeFile(file, original + clause);
      await assert.rejects(report(conflict), /unique clause/u);
      await writeFile(file, original);
      const first = await report(conflict);
      assert.deepEqual(await report(conflict), first);
      // The tail of the disputed sentence crosses into the next clause.
      await assert.rejects(report({ ...conflict, clause: "manifest name.\nStay" }), /already open/u);
      const state = await recordChallenge({ workDir, projectRoot }, { ref: "08", challenges: true });
      assert.equal(state.records.length, 3);
      const inventory = await harnessInventory(projectRoot, workDir);
      assert.equal(inventory.state, "existing");
      assert.deepEqual(inventory.samples.challenges.filter(row => row.pending),
        [{ owner: "08", decision: "06/ADR-001", kind: "contradiction", pending: true }]);
      assert.deepEqual(state.pending.map(row => row.id), [first.id]);
      await assert.rejects(defaultApplication.work.commandTools.regressionGate.runRegressionGate({ ref: "08" }, {
        projectRoot, workDir, resolve: async () => ({ type: "milestone", ref: "08", dir: path.join(workDir, "08_milestone_apps") }),
        launch: () => assert.fail("A held milestone cannot spend a launch"),
      }), { code: "decision-challenge-pending" });
      for (const ref of ["08", "08/01", "08/00-01", "07-09", "8/1"]) await assert.rejects(checkChallenges(workDir, ref), { code: "decision-challenge-pending" });
      for (const ref of ["06", "08/00", "08/02-03", "09-10"]) await checkChallenges(workDir, ref);
      assert.equal(await readFile(file, "utf8"), original);
      for (const basis of ["objective", "principle"]) await report({ ...conflict, role: "QA", phase: "verify", basis });
    } finally { await rm(projectRoot, { recursive: true, force: true }); }
  },
}];
