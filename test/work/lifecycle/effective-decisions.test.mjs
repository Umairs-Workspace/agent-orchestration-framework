import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { defaultApplication as app } from "aof/default-application";
import { checkChallenges, currentDecisions, reconcileChallenge, recordChallenge } from "@aof/work/decision-review";
import { compileBriefForItem } from "@aof/work/phase-brief-read";
import { guidanceBrief } from "@aof/work/guardrails/brief";

export const effectiveDecisionTests = [{
  name: "233/02 FF-23303 · E1 E2 · current clauses reach briefs and an already indexed local store",
  async run() {
    const projectRoot = await mkdtemp(path.join(os.tmpdir(), "effective-"));
    const workDir = path.join(projectRoot, "work");
    const workspace = { projectRoot, workDir };
    const decision = "06/ADR-001";
    const clause = "Use the manifest name.";
    const neutrality = "Keep clients neutral.";
    const original = "## ADR-001 · Connector\n" + clause + "\n" + neutrality + "\n";
    const src = path.join(workDir, "06_milestone_connector");
    const parent = path.join(workDir, "08_milestone_consumer");
    const owner = { ref: "08", dir: parent };
    const target = id => path.join(parent, "stories", id + "_story_consumer");
    const adr = path.join(src, "ARCHITECTURE.md");
    const write = (file, text) => writeFile(path.join(projectRoot, file), text);
    const report = { kind: "contradiction", decision, clause, role: "QA", phase: "verify", affected: ["08/01", "08/02"],
      basis: "behaviour", assumption: "One name works.", evidence: "Peer A exposes search.",
      overturn: "A peer rejects search.", counterexample: "Peer B only lists find.", consequence: "Unsupported peer." };
    const memory = async argv => {
      const out = [];
      const config = { memory: { backend: "local" } };
      const { runMemory, resolveConfiguredBackend } = app.knowledge.work.memory;
      await runMemory(argv, { config, ctx: { ...workspace, configMemory: config.memory },
        resolveBackend: cfg => resolveConfiguredBackend(cfg), log: line => out.push(line) });
      return out.join("\n");
    };
    try {
      await mkdir(src, { recursive: true });
      await writeFile(adr, original);
      await writeFile(path.join(src, "SPEC.md"), "# Connector\n");
      const work = [];
      for (const id of ["01", "02"]) {
        await mkdir(target(id), { recursive: true });
        const contract = "work/08_milestone_consumer/stories/" + id + "_story_consumer/STORY.md";
        work.push({ ref: "08/" + id, contract, check: "lookup.test.mjs", result: "Peer B accepted find." });
        await write(contract, "## User story\nUse the current connector binding.\n");
      }
      await write("lookup.test.mjs", "assert.equal(bind(peer), 'find');");
      await memory(["reindex", "--all"]);
      await write("report.json", JSON.stringify(report));
      const { id } = await recordChallenge(workspace, { ref: owner.ref, challenge: "report.json" });
      const replacement = "Use server-level binding.";
      const successor = { replacement, reason: report.counterexample, evidence: "Peer B accepted find.",
        assumption: "The server exposes its name.", overturn: "The peer rejects the configured binding." };
      const settle = async (request, runs = []) => {
        await write("publish.json", JSON.stringify(request));
        return reconcileChallenge(workspace, owner, "publish.json", async () => runs);
      };
      const run = (runId, phase, details) => ({ runId, itemRef: owner.ref, state: "done",
        brief: { phase, decisionReview: { challenge: id }, ...details } });
      const review = { owner: owner.ref, revision: id, reviewRunId: "independent" };
      const runs = [run("independent", "decision-review", { coordinated: true, decisionReviewResult: {
        ...review, kind: "decision-review", status: "complete", verdict: "clean" } }),
      run("operator", "decision-resolution", { decisionProgress: { ...review, state: "returned",
        answers: [{ action: "return", id: "challenge", decisionId: decision }] } })];
      const request = { id, successor, work };
      assert.match(await memory(["recall", "manifest", "--json"]), /Disputed for/u);
      await assert.rejects(settle(request), /operator/u);
      await assert.rejects(settle({ ...request, successor: { ...successor, replacement: neutrality } }, runs), /unique clause/u);
      await assert.rejects(settle({ ...request, work: work.slice(1) }, runs), /every affected/u);
      await assert.rejects(settle({ ...request, work: [{ ...work[0], check: "missing" }, work[1]] }, runs), /separate check/u);
      await assert.rejects(checkChallenges(workDir, "08/01"));
      await settle(request, runs);
      await checkChallenges(workDir, "08/02");
      await checkChallenges(workDir, "08/01-02");
      await checkChallenges(workDir, "07-09");
      assert.equal(await readFile(adr, "utf8"), original);
      const effective = (await currentDecisions(workDir))[0];
      assert.equal(effective.text, original.trim().replace(clause, replacement));
      const fresh = await compileBriefForItem({ itemRef: "08/01", itemType: "story", itemDir: target("01"), milestoneDir: parent, phase: "build" });
      const own = await compileBriefForItem({ itemRef: "06", itemType: "milestone", itemDir: src, milestoneDir: src, phase: "refine" });
      const warm = await guidanceBrief(workspace, { ref: "08/02", phase: "verify" });
      const recall = await memory(["recall", "server", "--json"]);
      for (const result of [JSON.stringify(fresh), JSON.stringify(own), warm.text, recall]) {
        assert.ok(result.includes(replacement) && result.includes(neutrality) && !result.includes(clause), result);
      }
      // A quoted copy is not the structural heading. Only the actual decision changes.
      const quoted = "~~~md\n" + original + "~~~\n\n" + original;
      await writeFile(adr, quoted);
      const child = path.join(src, "stories/00_story_local");
      await mkdir(child, { recursive: true });
      await writeFile(path.join(child, "STORY.md"), "---\nadrs: [ADR-001]\n---\n## User story\nBind tools.\n");
      const local = JSON.stringify(await compileBriefForItem({ itemRef: "06/00", itemType: "story",
        itemDir: child, milestoneDir: src, phase: "build" }));
      assert.ok(local.includes(replacement) && local.includes(neutrality) && !local.includes(clause), local);
      assert.equal(await readFile(adr, "utf8"), quoted);
      assert.equal((await guidanceBrief(workspace, { ref: "08/03", phase: "build" })).text, "");
      await assert.rejects(settle(request, runs));
      await write("report.json", JSON.stringify({ ...report, clause: replacement }));
      await recordChallenge(workspace, { ref: owner.ref, challenge: "report.json" });
      await assert.rejects(checkChallenges(workDir, "08/01"));
    } finally { await rm(projectRoot, { recursive: true, force: true }); }
  },
}, {
  name: "233/02 E3 · each installed workflow teaches the reporting paths",
  async run() {
    for (const file of [".codex/aof/workflows/workflow-contract.md", ".codex/aof/workflows/workflow-contract-v2.md",
      ...[".claude", ".opencode"].flatMap(root => ["build", "refine", "review", "verify"].map(p => root + "/commands/aof/" + p + ".md"))]) {
      const text = await readFile(new URL("../../../" + file, import.meta.url), "utf8");
      for (const word of ["--challenge", "request", "reliance", "contradiction", "counterexample", "reconcil"]) assert.ok(text.includes(word), file + " " + word);
    }
  },
}];
