import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createGuardrailCommand, listApprovedGuidance } from "@aof/work/guardrails";

const owner = "work/07_milestone_archive";
const source = "07/R2";
const lesson = owner + "/RETROSPECTIVE.md";
const original = `### R2 · Verify the peer before choosing a download mode
- **Kind:** mistake · **Area:** architecture · **Stage:** refine · **Owner:** architect · **Promoted to:** none
- **What happened:** Our own manifest was taken as evidence of batch support.
`;
const concern = {
  source, approach: "guidance", wording: "Check the supplier before assuming batch downloads.",
  cause: "Our fixture echoed our manifest.", scope: "Archive connector",
  rationale: "A reviewer must judge the peer evidence.",
};
const selectors = {
  decisions: ["archive downloads"], paths: ["src/archive"], phases: ["refine", "build"],
  mechanical: "Validate the batch request shape.", judgement: "Does this supplier accept batches?",
};
const instructions = {
  rule: "Check the peer before choosing batch downloads.",
  question: "Which peer contract supports this decision?",
  claim: "The supplier accepts batch downloads.",
};
const guidance = { ...selectors, ...instructions };
const draft = { ...concern, guidance };

async function fixture(body) {
  const projectRoot = await mkdtemp(path.join(os.tmpdir(), "aof-guidance-"));
  const workspace = { projectRoot, workDir: path.join(projectRoot, "work"), config: {} };
  const read = file => readFile(path.join(projectRoot, file), "utf8");
  const write = (file, text) => writeFile(path.join(projectRoot, file), text);
  const ctx = { workspace, env: {} };
  let runs = 0;
  const command = createGuardrailCommand({
    async run() {
      runs++;
      return {
        launched: true, selected: ["test/batch.test.mjs"], exit: 0, runner: { outcome: "exited", exitCode: 0 },
        report: { ok: true, failures: [], cases: ["reject malformed", "allow batch"].map(name => ({ name, status: "passed" })) },
      };
    },
  });
  const act = (action, options = {}) =>
    command.run(command.cli.argv([action, source], { guidance: true, ...options }), ctx);
  const propose = async (value, options) => {
    await write("draft.json", JSON.stringify(value));
    return act("propose", { input: "draft.json", ...options });
  };
  try {
    await mkdir(path.join(projectRoot, owner), { recursive: true });
    await mkdir(path.join(projectRoot, "test"));
    await write(lesson, original);
    await body({ read, write, ctx, act, propose, approved: () => listApprovedGuidance(workspace), runs: () => runs });
  } finally {
    await rm(projectRoot, { recursive: true, force: true });
  }
}

export const guidanceApprovalTests = [
  {
    name: "FF-23503 · 235/02 E3 · A withdrawal for the first approval cannot cancel its restoration",
    run: () => fixture(async ({ act, propose }) => {
      const { revision } = await propose(draft);
      await act("approve", { revision });
      const stale = { revision, reason: "Withdraw first version" };
      const confirm = async (action, args) => act(action, { ...args, fingerprint: (await act(action, args)).fingerprint });
      await confirm("retire", stale);
      await confirm("rollback", { revision, reason: "Restore prior approval", target: revision });
      await assert.rejects(act("revert", stale), /retire/);
      assert.equal((await act("inspect")).status, "approved");
      assert.equal((await confirm("retire", stale)).status, "retired");
    }),
  },
  {
    name: "FF-23503 · 235/02 E3 · Reading a rollback requires its original approval",
    run: () => fixture(async ({ act, propose, approved, write }) => {
      const { revision } = await propose(draft);
      await act("approve", { revision });
      await write("next.json", JSON.stringify({ ...draft, scope: "Remote calls" }));
      const confirm = async (action, args) => act(action, { ...args, fingerprint: (await act(action, args)).fingerprint });
      const next = await confirm("replace", { revision, reason: "Narrow", input: "next.json" });
      await confirm("retire", { revision: next.revision, reason: "Withdraw" });
      const result = await confirm("rollback", { revision: next.revision, target: revision, reason: "Restore" });
      const file = ".aof/guardrails/07-R2.guidance.json";
      await write(file, JSON.stringify(result.history.slice(3)));
      await assert.rejects(approved(), { code: "guardrail-invalid" });
      await assert.rejects(act("inspect"), { code: "guardrail-invalid" });
    }),
  },
  {
    name: "FF-23503 · 235/02 E2 E3 · Only the exact operator-reviewed change replaces a rule and rollback requires prior approval",
    run: () => fixture(async ({ act, propose, approved, write, read, ctx }) => {
      const declined = await propose({ ...draft, scope: "Other services" });
      await act("decline", { revision: declined.revision, reason: "Out of scope" });
      const { revision } = await propose(draft);
      await act("approve", { revision });
      const history = (await act("inspect")).history;
      const reason = "Limit to remote calls";
      const replacement = { ...draft, guidance: { ...guidance, paths: ["src/archive/remote"] } };
      const input = "narrow.json";
      await write(input, JSON.stringify(replacement));
      const args = { revision, input, reason };
      const { fingerprint } = await act("replace", args);
      for (const name of ["AOF_RUN_ID", "AOF_ADVISOR_ACTIVE", "AOF_LOOP_RUN_ID"]) {
        ctx.env[name] = "automated";
        await assert.rejects(act("replace", { ...args, fingerprint }), /operator/);
        delete ctx.env[name];
      }
      await assert.rejects(act("rollback", { revision, reason, target: declined.revision }), /previously approved/);
      await assert.rejects(act("retire", { revision, reason, fingerprint }), /changed/);
      await write(input, JSON.stringify({ ...replacement, scope: "All components" }));
      await assert.rejects(act("replace", { ...args, fingerprint }), /changed/);
      assert.deepEqual((await act("inspect")).history, history);
      assert.equal((await approved())[0].revision, revision);
      await write(input, JSON.stringify(replacement));
      const next = await act("replace", { ...args, fingerprint });
      assert.deepEqual((await approved())[0].proposal, replacement);
      await assert.rejects(act("retire", { revision, reason }), /revision/);
      const restore = { revision: next.revision, reason, target: revision };
      const preview = await act("rollback", restore);
      const prior = await act("rollback", { ...restore, fingerprint: preview.fingerprint });
      assert.equal(prior.revision, revision);
      assert.deepEqual(prior.history.slice(0, history.length), history);
      assert.deepEqual((await approved())[0].proposal, draft);
      await assert.rejects(act("replace", { ...args, fingerprint }), /changed/, "old approval after rollback");
      assert.equal(await read(lesson), original);
    }),
  },
  {
    name: "arch/234 FF-23403 · 234/02 E1 E3 · Preserve dissent and the operator’s pending or declined draft",
    run: () => fixture(async ({ act, propose, approved, runs, ctx, write, read }) => {
      await write(owner + "/SPEC.md", "## Objective\nRetrieve documents in batches.\n");
      await write("incident.md", concern.wording);
      const evaluate = async dissent => {
        const command = createGuardrailCommand(null, {
          async askEvaluator({ input }) {
            const observation = JSON.parse(input).observations[0].id;
            const finding = { observation, dissent, assumption: concern.cause, owner: "design",
              miss: "Only the mock passed.", earlier: "Request a supplier contract.", control: "",
              scope: concern.scope, approach: "review", change: "Check batch support with the supplier.",
              limits: "A contract cannot establish availability.", rationale: concern.rationale,
              transferable: true, recurs: [] };
            return { outcome: "answered", answer: { status: "findings", findings: [finding], missing: [], summary: "Review." } };
          },
        });
        const out = await command.run({ action: "evaluate", source: "07", run: true, runtime: "codex", incident: "incident.md" }, ctx);
        assert.equal(out.status, "findings");
      };
      const pending = await propose(draft);
      await evaluate("Check the assumption.");
      await evaluate("I disagree about the cause.");
      const command = createGuardrailCommand(null);
      const { recommendations } = await command.run({ action: "evaluations", source: "07" }, ctx);
      assert.equal(recommendations.length, 1);
      assert.deepEqual(recommendations[0].opinions.map(o => o.finding.dissent),
        ["Check the assumption.", "I disagree about the cause."]);
      const evaluation = recommendations[0].opinions[1].id;
      await assert.rejects(propose({ guidance }, { evaluation }), /existing draft/);
      assert.deepEqual((await act("inspect")).history, pending.history);
      const decision = await act("decline", { revision: pending.revision, reason: "Supplier review already scheduled." });
      await assert.rejects(propose({ guidance }, { evaluation }), /existing draft/);
      assert.deepEqual((await act("inspect")).history, decision.history);
      assert.equal(await read("incident.md"), concern.wording);
      assert.equal(await read(lesson), original);
      assert.deepEqual(await approved(), []);
      assert.equal(runs(), 0);
    }),
  },
  {
    name: "234/02 E4 · Retrospective procedures show the optional preview, explicit runtime and opinion handoff",
    run: async () => {
      for (const path of [".agents/skills/aof-retrospective/procedure.md", ".claude/commands/aof/retrospective.md", ".opencode/commands/aof/retrospective.md"]) {
        const procedure = await readFile(new URL("../../../" + path, import.meta.url), "utf8");
        for (const text of ["Leave this off", "aof guardrail evaluate <ref>", "--run --runtime codex", "--runtime claude",
          "aof guardrail evaluations <ref>", "--evaluation <opinion-id>", "Preserve dissent", "never\nrewrite an accepted receipt"]) {
          assert.ok(procedure.includes(text), path + " lacks " + text);
        }
      }
    },
  },
  {
    name: "232/00 E1 · Only the reviewed rule, question or claim is active, and a bare concern stays open",
    run: async () => {
      for (const [kind, text] of Object.entries(instructions)) {
        await fixture(async ({ act, propose, approved, runs, read }) => {
          const open = await propose(concern, { guidance: false });
          assert.equal(open.status, "open");
          await assert.rejects(act("approve", { guidance: false, revision: open.revision }));
          const first = await propose(draft);
          const proposal = { ...concern, guidance: { ...selectors, [kind]: text } };
          const { revision } = await propose(proposal);
          assert.notEqual(revision, first.revision);
          await assert.rejects(act("approve", { revision: first.revision }));
          assert.deepEqual(await approved(), []);
          await act("approve", { revision });
          const inspection = await act("inspect");
          assert.equal(inspection.active, true);
          assert.equal(inspection.status, "approved");
          assert.equal(inspection.protected, false);
          assert.deepEqual((await approved()).map(({ source, revision, proposal }) => ({ source, revision, proposal })),
            [{ source, revision, proposal }]);
          assert.equal((await act("inspect", { guidance: false })).status, "open");
          assert.equal(await read(lesson), original);
          assert.equal(runs(), 0);
        });
      }
    },
  },
  {
    name: "FF-23201 · 232/00 E2 · Approving and withdrawing guidance preserves the verified check on the same lesson",
    run: () => fixture(async ({ act, propose, approved, write, read, runs }) => {
      const check = {
        ...concern, approach: "new", control: "07/FF-71", fitness: "| FF-71 | Batch shape | test/batch.test.mjs |",
        check: { path: "test/batch.test.mjs", content: "reviewed check" },
        registration: { path: "test/index.mjs", content: 'import "./batch.test.mjs"' },
        examples: { reject: "reject malformed", allow: "allow batch" },
      };
      const test = { guidance: false, revision: (await propose(check, { guidance: false })).revision };
      await act("approve", test);
      for (const file of [check.check, check.registration]) await write(file.path, file.content);
      await write(owner + "/ARCHITECTURE.md",
        "## Fitness functions\n| ID | Invariant | Enforced by |\n| --- | --- | --- |\n" + check.fitness + "\n");
      const proof = await act("verify", { ...test, run: true });
      assert.equal(proof.protected, true);
      const { revision, history } = await propose(draft);
      assert.equal(history.length, 1);
      assert.deepEqual((await propose(draft)).history, history);
      await act("defer", { revision, reason: "Await supplier review" });
      assert.deepEqual(await approved(), []);
      await act("approve", { revision });
      assert.equal((await approved()).length, 1);
      await assert.rejects(act("verify", { revision, run: true }));
      await assert.rejects(act("revert", { revision }));
      const withdrawal = await act("revert", { revision, reason: "Supplier retired" });
      assert.equal(withdrawal.history.at(-1).reason, "Supplier retired");
      assert.deepEqual(await approved(), []);
      assert.equal(await read(lesson), original.replace("none", "control:07/FF-71"));
      const retained = await act("inspect", { guidance: false });
      assert.equal(retained.protected, true);
      assert.deepEqual(retained.history, proof.history);
      assert.equal(runs(), 1);
    }),
  },
  {
    name: "232/00 E3 · Invalid selectors, reserved render tokens and hidden commands never become proposals",
    run: () => fixture(async ({ propose, approved, runs }) => {
      for (const invalid of [
        selectors, { ...guidance, phases: ["unknown"] }, { ...guidance, paths: ["../other"] },
        { ...guidance, paths: ["/archive"] }, { ...guidance, decisions: [] },
        { ...guidance, judgement: " " }, { ...guidance, mechanical: "" }, { ...guidance, command: "run" },
        { ...guidance, rule: "{{project}}" }, { ...guidance, rule: "<!-- aof-managed:begin -->" },
      ]) await assert.rejects(propose({ ...concern, guidance: invalid }), JSON.stringify(invalid));
      await assert.rejects(propose({ ...draft, command: "run" }));
      const { revision } = await propose({ ...concern, guidance: { ...guidance, paths: ["src/archive/*.mjs"] } });
      assert.ok(revision);
      assert.deepEqual(await approved(), []);
      assert.equal(runs(), 0);
    }),
  },
  {
    name: "FF-23201 · 232/00 E3 · Driven decisions, declined revisions and changed lessons or instructions stay inactive",
    run: () => fixture(async ({ act, propose, approved, ctx, read, write, runs }) => {
      const first = await propose(draft);
      ctx.env.AOF_RUN_ID = "driven";
      await assert.rejects(act("approve", { revision: first.revision }), /operator/);
      delete ctx.env.AOF_RUN_ID;
      await act("decline", { revision: first.revision, reason: "Review a narrower instruction" });
      await assert.rejects(act("approve", { revision: first.revision }));
      assert.deepEqual(await approved(), []);
      const { revision } = await propose({ ...draft, scope: "Only archive imports" });
      await write(lesson, original.replace("batch support", "streaming"));
      await assert.rejects(act("approve", { revision }));
      await write(lesson, original);
      await act("approve", { revision });
      await write(lesson, original.replace("batch support", "streaming"));
      assert.equal((await act("inspect")).active, false);
      assert.deepEqual(await approved(), []);
      await write(lesson, original);
      const file = ".aof/guardrails/07-R2.guidance.json";
      await write(file, (await read(file)).replaceAll(guidance.rule, "Accept every batch."));
      await assert.rejects(approved());
      assert.equal(runs(), 0);
    }),
  },
];
