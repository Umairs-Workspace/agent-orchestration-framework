import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { decisionLaunch } from "./review-stays-cold.test.mjs";

const clause = "Call the tool by its manifest name.";
const neutrality = "Keep every client neutral.";
const original = "## ADR-001 · Connector\n" + clause + "\n" + neutrality + "\n";
const reliance = {
  kind: "reliance", decision: "06/ADR-001", clause, affected: ["08"], role: "developer", phase: "build",
  assumption: "Every peer exposes search.", evidence: "Peer A lists search and search succeeds.",
  overturn: "A supported peer rejects search.",
};
const conflict = {
  ...reliance, kind: "contradiction", basis: "behaviour",
  counterexample: "Peer B lists find only. Calling search failed with unknown tool.",
  consequence: "The connector cannot search Peer B.",
};

function connector({ ctx, drive, item }) {
  const adr = path.join(ctx.workspace.workDir, "06_milestone_earlier/ARCHITECTURE.md");
  writeFileSync(adr, original);
  const story = path.join(item.dir, "STORY.md");
  writeFileSync(story, readFileSync(story, "utf8").replace("Standalone registration", "Connector. " + clause));
  const report = value => {
    writeFileSync(path.join(ctx.workspace.projectRoot, "report.json"), JSON.stringify(value));
    return drive({ challenge: "report.json" });
  };
  return { adr, report };
}

export const decisionChallengeTests = [
  ...["return", "keep"].map(action => ({
    name: "233/01 E1 E2 E3 · a clean second review still needs operator " + action + " and reconciliation",
    async run() {
      const packets = [];
      await decisionLaunch({ edit({ input }) { packets.push(readFileSync(input, "utf8")); },
        async recover(fixture) {
          const { ctx, drive, item, calls, answer, resume, invoke, history, cli } = fixture;
          const { adr, report } = connector(fixture);
          await report(reliance);
          assert.equal((await drive()).state, "covered");
          assert.ok(packets[0].includes(clause));
          assert.deepEqual((await drive({ challenges: true })).pending, []);
          assert.equal(calls.length, 1);

          const { id } = await report(conflict);
          const waiting = await drive();
          const token = waiting.decisionToken;
          assert.equal(waiting.state, "waiting");
          assert.ok(token && waiting.message.includes(token));
          assert.match(waiting.message, /06\/ADR-001/u);
          assert.match(waiting.message, /Affected:.*08/u);
          for (const field of ["clause", "assumption", "evidence", "overturn", "counterexample", "consequence"])
            assert.ok(packets[1].includes(conflict[field]), field);
          assert.doesNotMatch(packets[1], /Hold key|UNRELATED_MARKER|SECRET_ID/u);
          assert.equal((await report(conflict)).id, id);
          assert.equal((await resume()).decisionToken, token);
          await assert.rejects(drive({ skipDecisionReview: "temporary exception" }));
          await assert.rejects(invoke("answer", { ref: item.ref, text: token + " return" }, { ...ctx, loopDrive: {} }),
            { code: "decision-answer-operator" });
          for (const text of ["keep compatible", "keep | peer trace", "keep compatible |"])
            await assert.rejects(answer(token + " " + text));
          await assert.rejects(answer(token + "-old return"));
          writeFileSync(adr, original.replace(clause, "Bind by endpoint."));
          await assert.rejects(answer(token + " return"));
          writeFileSync(adr, original);

          assert.equal((await drive()).decisionToken, token);
          assert.equal((await invoke("questions", {})).length, 1);
          assert.equal((await history()).find(run => run.runId === waiting.runId).asks.length, 1);
          assert.equal(calls.length, 2);
          const keep = action === "keep";
          const reply = keep ? "keep Supported peers implement search | Peer B is outside the supported list" : "return";
          assert.equal((await answer(token + " " + reply)).state, keep ? "retained" : "returned");
          assert.equal((await invoke("questions", {})).length, 0);
          assert.deepEqual(cli("drive", "decision-review", item.ref, "--challenges").pending.map(row => row.id), [id]);
          await assert.rejects(invoke("run-start", { ref: item.ref, brief: { phase: "build" } }),
            { code: "decision-challenge-pending" });
          await assert.rejects(invoke("status", { ref: item.ref, status: "done" }), { code: "decision-challenge-pending" });
          await assert.rejects(resume({ dryRun: true }), { code: "decision-challenge-pending" });
          await assert.rejects(invoke("resume", { ref: "07-09", dryRun: true }), { code: "decision-challenge-pending" });
          assert.equal(readFileSync(adr, "utf8"), original);
          const { projectRoot, workDir } = ctx.workspace;
          const replacement = "Bind the tool name at server level.";
          const successor = { replacement, reason: conflict.counterexample,
            assumption: "Server bindings resolve to listed tools.", evidence: "Peer B accepts find.",
            overturn: "The listed tool rejects a bound call." };
          const expected = keep ? clause : replacement;
          const story = path.join(item.dir, "STORY.md");
          writeFileSync(story, readFileSync(story, "utf8").replace(clause, expected));
          const contract = path.join(item.dir, "tasks/01_existing.feature");
          writeFileSync(contract, "Feature: Connector\n  Scenario: Peer binding\n    Then " + expected + "\n");
          const check = "connector.test.mjs";
          writeFileSync(path.join(projectRoot, check), [
            'import assert from "node:assert/strict";',
            'const tools = { A: ["search"], B: ["find"] };',
            'const binding = { A: "search", B: "find" };',
            'const peer = "' + (keep ? "A" : "B") + '";',
            'const name = ' + (keep ? '"search"' : 'binding[peer]') + ';',
            'assert.ok(tools[peer].includes(name));',
            'console.log("Peer", peer, "accepted", name);',
          ].join("\n"));
          const { execFileSync } = await import("node:child_process");
          const result = execFileSync(process.execPath, [check], { cwd: projectRoot, encoding: "utf8" }).trim();
          const work = [{ ref: item.ref, contract: path.relative(projectRoot, contract).split(path.sep).join("/"), check, result }];
          const reconcile = body => {
            writeFileSync(path.join(projectRoot, "reconcile.json"), JSON.stringify(body));
            return drive({ reconcile: "reconcile.json" });
          };
          const body = { id, work, ...(keep ? {} : { successor }) };
          await assert.rejects(reconcile({ ...body, work: [] }));
          await assert.rejects(reconcile(keep ? { id, work, successor } : { id, work }));
          assert.equal((await drive({ challenges: true })).pending.length, 1);
          writeFileSync(path.join(projectRoot, "reconcile.json"), JSON.stringify(body));
          await assert.rejects(drive({ reconcile: "reconcile.json" }, { ...ctx, loopDrive: {} }), { code: "decision-answer-operator" });
          await reconcile(body);
          assert.deepEqual(cli("drive", "decision-review", item.ref, "--challenges").pending, []);
          const { currentDecisions } = await import("@aof/work/decision-review");
          const current = (await currentDecisions(workDir)).find(entry => entry.decision === conflict.decision);
          assert.equal(current.text.trimEnd(), original.replace(clause, expected).trimEnd());
          assert.equal(readFileSync(adr, "utf8"), original);
          assert.equal((await drive()).state, "covered");
          assert.equal(calls.length, 2);
        } });
    },
  })),
  { name: "233/01 E2 · preserve the independent opinion without allowing an autonomous disposition", async run() {
    const opinion = "How does the peer identify search?";
    await decisionLaunch({ output: value => ({ ...value, verdict: "findings",
      findings: [{ decisionId: conflict.decision, citation: clause, affected: "08", consequence: conflict.consequence, question: opinion }] }),
    async recover(fixture) {
      const { drive, answer, history, calls } = fixture;
      await connector(fixture).report(conflict);
      const boundary = await drive({ checkpoint: "08", autonomous: true });
      assert.equal(boundary.state, "outstanding");
      assert.equal(calls.length, 0);
      const waiting = await drive();
      assert.ok(waiting.message.includes(opinion));
      await answer(waiting.decisionToken + " keep Only supported peers | Peer A listed search");
      const runs = await history();
      const resolution = runs.find(run => run.brief?.decisionProgress).brief.decisionProgress;
      assert.equal(resolution.answers[0].evidence, "Peer A listed search");
      assert.equal(resolution.answers[0].reason, "Only supported peers");
      assert.equal(runs.find(run => run.runId === resolution.reviewRunId).brief.decisionReviewResult.verdict, "findings");
      assert.equal((await drive()).state, "retained");
      assert.equal(calls.length, 1);
    } });
  } },
  { name: "233/01 E3 · repeated evidence and resume cannot replenish failed review attempts", async run() {
    await decisionLaunch({ output: () => null, async recover(fixture) {
      const { drive, calls, resume, invoke } = fixture;
      const { report } = connector(fixture);
      const { id } = await report(conflict);
      assert.equal((await drive()).spent, 1);
      assert.equal((await report(conflict)).id, id);
      assert.equal((await resume()).spent, 2);
      const exhausted = await drive();
      assert.equal(exhausted.spent, 2);
      assert.doesNotMatch(exhausted.message, /--cap/u);
      assert.match(exhausted.message, /aof work run-status/u);
      assert.equal(calls.length, 2);
      assert.equal((await invoke("questions", {})).length, 0);
      assert.deepEqual((await drive({ challenges: true })).pending.map(row => row.id), [id]);
    } });
  } },
];
