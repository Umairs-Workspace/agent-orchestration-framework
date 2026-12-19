import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, symlink, unlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createGuardrailCommand, lessonProtection } from "@aof/work/guardrails";

const source = "07/R2";
const feedback = {
  source, wording: "  Please fix this.  ", cause: "Only one library name was tested.",
  scope: "All client names", approach: "repair", rationale: "The literal name misses a rename.",
};
const proposal = {
  ...feedback, control: "07/FF-71", fitness: "| FF-71 | Jobs own artwork | test/job.test.mjs |",
  check: { path: "test/job.test.mjs", content: "reviewed tests" },
  registration: { path: "test/index.mjs", content: 'import "./job.test.mjs"' },
  examples: { reject: "shared logo", allow: "client logo" },
};

async function fixture(body) {
  const root = await mkdtemp(path.join(os.tmpdir(), "aof-review-"));
  const workDir = path.join(root, "work");
  const owner = "work/07_milestone_print";
  const lesson = owner + "/RETROSPECTIVE.md";
  const write = (file, content) => writeFile(path.join(root, file), content);
  const original = "### R1 · Another lesson\r\n- **Promoted to:** none\r\n### R2 · Artwork\r\n- **Promoted to:** none\r\n";
  const state = { calls: 0, status: "passed" };
  const command = createGuardrailCommand({
    async run(input) {
      state.calls++;
      assert.deepEqual(input, { files: [proposal.check.path], reason: "Verify guardrail " + source, fresh: true });
      if (state.status === "timeout") return {
        launched: true, selected: [proposal.check.path], exit: 1,
        runner: { outcome: "deadline-expired", exitCode: null },
        report: { ok: false, failures: [], cases: [] },
      };
      return {
        launched: true, selected: [proposal.check.path], exit: state.status === "failed" ? 1 : 0,
        runner: { outcome: "exited", exitCode: 0 },
        report: { ok: true, failures: [], cases: [
          { name: "shared logo", status: state.status }, { name: "client logo", status: "passed" },
        ] },
      };
    },
  });
  const ctx = { workspace: { projectRoot: root, workDir, config: {} }, env: {} };
  const act = (action, args = {}) => command.run({ action, source, ...args }, ctx);
  const propose = async draft => {
    await write("input.json", JSON.stringify(draft));
    return act("propose", { input: "input.json" });
  };
  try {
    await mkdir(path.join(root, owner), { recursive: true });
    await mkdir(path.join(root, "test"));
    await write(lesson, original);
    await write(owner + "/ARCHITECTURE.md",
      "## Fitness functions\n| ID | Invariant | Enforced by |\n| --- | --- | --- |\n" + proposal.fitness + "\n");
    await write(proposal.check.path, "old check");
    await write(proposal.registration.path, proposal.registration.content);
    await body({ root, owner, state, act, propose, write, ctx, original, read: () => readFile(path.join(root, lesson), "utf8") });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

async function previewFixture(body) {
  return fixture(async ({ root, owner, state, act, write, read, original }) => {
    await write(owner + "/SPEC.md", "---\ntype: milestone\nnumber: 07\n---\n## Objective\nPrint client artwork.\n");
    const preview = async options => {
      const out = await act("evaluate", { source: "07", ...options });
      assert.equal(out.status, "disabled");
      return out.packet;
    };
    await body({ root, owner, preview, write });
    assert.equal(state.calls, 0);
    assert.equal(await read(), original);
  });
}

export const archTests = [
  {
    name: "FF-23501 · 235/00 E3 · Current guidance cannot cover for a lost control history",
    run: () => fixture(async ({ root, act, propose, write, ctx }) => {
      const { revision } = await propose(proposal);
      await act("approve", { revision });
      await write(proposal.check.path, proposal.check.content);
      await act("verify", { revision, run: true });
      await write("rule.json", JSON.stringify({
        ...feedback, approach: "guidance", guidance: {
          decisions: ["printing"], paths: ["src/print"], phases: ["build"],
          mechanical: "Check shared defaults.", judgement: "Is it client art?", rule: "Review the job owner.",
        },
      }));
      const rule = await act("propose", { guidance: true, input: "rule.json" });
      await act("approve", { guidance: true, revision: rule.revision });
      const delivery = async () => ({ claude: "current", codex: "current" });
      const pointer = { kind: "control", path: proposal.control };
      const eligible = async pointers => !(await lessonProtection(ctx.workspace, [{ source, pointers }], delivery)).has(source);
      assert.equal(await eligible([pointer]), true, "delivery alone leaves guidance unproven");
      await write("work/07_milestone_print/SPEC.md", "# Print");
      await write("pair.json", JSON.stringify({
        item: "07", phase: "build", area: "src/print", decision: "printing",
        failure: { context: "Shared logo", choices: ["Accept", "Reject"], expected: 1 },
        legitimate: { context: "Job logo", choices: ["Accept", "Reject"], expected: 0 },
      }));
      const replay = createGuardrailCommand({}, { guidanceDelivery: delivery, askEvaluator: async ({ input }) => {
        const { context, guidance } = JSON.parse(input);
        return { outcome: "answered", answer: { choice: context === "Shared logo" && guidance ? 1 : 0, explanation: "Scope" } };
      } });
      const options = { action: "replay", source, guidance: true, revision: rule.revision, input: "pair.json" };
      const { fingerprint } = await replay.run(options, ctx);
      await replay.run({ ...options, fingerprint, run: true }, ctx);
      assert.equal(await eligible([pointer]), false);
      await unlink(path.join(root, ".aof/guardrails/07-R2.json"));
      assert.equal(await eligible([pointer]), true);
      assert.equal(await eligible([]), true, "the live pointer matters even before reindexing");
    }),
  },
  {
    name: "FF-23501 · 235/00 E1 E3 E4 · Missing proof restores eligibility and a reported override is separate evidence",
    run: () => fixture(async ({ owner, state, act, propose, write, read, ctx }) => {
      const { revision } = await propose(proposal);
      await act("approve", { revision });
      await write(proposal.check.path, proposal.check.content);
      await act("verify", { revision, run: true });
      const original = await read();
      const protectedNow = async () => (await lessonProtection(ctx.workspace, [
        { source, pointers: [{ kind: "control", path: proposal.control }] },
      ])).has(source);
      assert.equal(await protectedNow(), true);
      const input = "observation.json";
      for (const observation of ["overridden", "skipped", "ineffective"]) {
        await write(input, JSON.stringify({ revision, observation, evidence: "Incident 12" }));
        const result = await act("diagnose", { input });
        assert.equal(result.targetState, "current");
        assert.equal(result.diagnosis, observation);
        assert.ok(result.repair);
      }
      await write(input, JSON.stringify({ revision: "stale", observation: "overridden", evidence: "Incident 12" }));
      await assert.rejects(act("diagnose", { input }), /revision/);
      await write(proposal.registration.path, "// no imports");
      assert.equal((await act("diagnose")).diagnosis, "skipped");
      assert.equal(await protectedNow(), false);
      await write(proposal.registration.path, proposal.registration.content);
      assert.equal(await protectedNow(), true);
      await write(owner + "/ARCHITECTURE.md", "");
      assert.equal((await act("diagnose")).target, "fitness");
      assert.equal(await protectedNow(), false);
      assert.equal(state.calls, 1);
      assert.equal(await read(), original);
    }),
  },
  {
    name: "FF-23401 · 234/00 E2 · Only executed gates supply receipts, separate from declarations and overrides",
    run: () => previewFixture(async ({ owner, write, preview }) => {
      const declared = await preview();
      assert.ok(declared.controls.some(row => row.control === proposal.control && row.entry === proposal.fitness));
      assert.deepEqual(declared.checks, []);
      assert.ok(declared.gaps.some(gap => /no executed checks/i.test(gap)));

      const file = owner + "/REGRESSION.md";
      const record = (scope, result, detail) => write(file, `## Gate runs
| commit | instant | scope | result | detail |
|---|---|---|---|---|
| abcdef0 | 2026-12-15T12:00:00Z | ${scope} | ${result} | ${detail} |
`);
      for (const result of ["green", "red"]) {
        await record("all", result, "whole suite");
        const packet = await preview();
        assert.deepEqual(packet.checks.map(row => row.result), [result]);
        assert.ok(packet.checks[0].source.startsWith(file));
        assert.equal(packet.checks[0].scope, "all");
        assert.equal(packet.checks[0].commit, "abcdef0");
      }
      for (const [scope, result, detail] of [
        ["override", "override", "Approved by operator"],
        ["all", "not-finished", "Deadline exceeded"],
        ["all", "red", "not launched"],
      ]) {
        await record(scope, result, detail);
        const packet = await preview();
        assert.deepEqual(packet.checks, [], detail);
        assert.ok(packet.gaps.some(gap => gap.includes(file) && (gap.includes(result) || gap.includes(detail))), detail);
      }
    }),
  },
  {
    name: "FF-23401 · 234/00 E4 · Only a bounded regular project report can enter the preview",
    run: () => previewFixture(async ({ root, preview, write }) => {
      const incident = "incidents/local.md";
      const text = "# Print incident\n\nAn unrelated library received the Oak logo.\n";
      await mkdir(path.join(root, "incidents"));
      await write(incident, text);
      const local = await preview({ incident });
      const report = local.observations.find(row => row.kind === "incident");
      assert.equal(report.source, incident);
      assert.equal(report.text, text);
      assert.doesNotMatch(JSON.stringify(await preview()), /unrelated library/);

      await symlink(path.join(root, incident), path.join(root, "linked.md"), "file");
      await symlink(path.join(root, "incidents"), path.join(root, "linked"), "dir");
      for (const unsafe of [
        "../outside.md", "incidents/../incidents/local.md", path.join(root, incident),
        "linked.md", "linked/local.md", "https://example.invalid/report.md", "file:///outside.md",
      ]) {
        await assert.rejects(preview({ incident: unsafe }),
          error => ["guardrail-path", "guardrail-invalid"].includes(error.code), unsafe);
      }
      const missing = await preview({ incident: "incidents/missing.md" });
      assert.ok(missing.gaps.some(gap => gap.includes("incidents/missing.md")));
      assert.ok(!missing.observations.some(row => row.kind === "incident"));
      // The incident limit is in UTF-8 bytes.
      await write("incidents/large.txt", "é".repeat(8193));
      await assert.rejects(preview({ incident: "incidents/large.txt" }), { code: "guardrail-size" });
    }),
  },
  {
    name: "231/00 E2 · find the missed check before a repair and leave judgement open",
    run: () => fixture(async ({ act, propose, state }) => {
      assert.equal((await act("inspect")).controls[0].control, proposal.control);
      await assert.rejects(propose({ ...proposal, approach: "new" }), /repair existing/);
      await assert.rejects(propose({ ...proposal, rationale: "" }), /rationale/);
      const repair = await propose(proposal);
      assert.equal(repair.proposal.rationale, feedback.rationale);
      assert.equal(repair.proposal.wording, feedback.wording);
      const open = await propose({ ...feedback, approach: "guidance", rationale: "Style needs judgement." });
      assert.equal(open.status, "open");
      await assert.rejects(act("approve", { revision: open.revision }), /guidance/);
      assert.equal(state.calls, 0);
    }),
  },
  {
    name: "FF-23101 · 231/00 E4 · only explicit verification of reviewed bytes can call the runner",
    run: () => fixture(async ({ root, state, act, propose, write, read, original, ctx }) => {
      await assert.rejects(propose({ ...proposal, run: true }), /Expected exactly/);
      await assert.rejects(act("propose", { input: "../input.json" }), { code: "guardrail-path" });
      await symlink(root, path.join(root, "link"), "dir");
      await assert.rejects(act("propose", { input: "link/input.json" }), { code: "guardrail-path" });
      const first = await propose(proposal);
      const { revision } = await propose({ ...proposal, scope: "Expanded scope" });
      await assert.rejects(act("approve", { revision: first.revision }), /revision/);
      await assert.rejects(act("verify", { revision, run: true }), /approval/);
      await assert.rejects(act("decline", { revision, reason: "  " }), /reason/);
      ctx.env.AOF_RUN_ID = "driven";
      await assert.rejects(act("approve", { revision }), /operator/);
      delete ctx.env.AOF_RUN_ID;
      await act("approve", { revision });
      await write(proposal.check.path, proposal.check.content);
      await assert.rejects(act("verify", { revision }), /--run/);
      await write(proposal.check.path, "changed after approval");
      const stale = await act("verify", { revision, run: true });
      assert.equal(stale.protected, false);
      assert.equal(state.calls, 0);
      assert.equal(await read(), original);
    }),
  },
  {
    name: "231/00 E4 · changed evidence and incomplete history invalidate a decision",
    run: () => fixture(async ({ act, propose, write, state, original }) => {
      const { revision } = await propose(proposal);
      const reordered = Object.fromEntries(Object.entries(proposal).reverse());
      assert.equal((await propose(reordered)).revision, revision);
      const lesson = "work/07_milestone_print/RETROSPECTIVE.md";
      await write(lesson, original.replace("Artwork", "Unrelated correction"));
      await assert.rejects(act("approve", { revision }), /lesson or test configuration/);
      await write(lesson, original);
      await act("approve", { revision });
      await write(proposal.check.path, proposal.check.content);
      const proof = await act("verify", { revision, run: true });
      assert.equal(proof.protected, true);
      const withoutApproval = proof.history.filter(event => event.status !== "approved");
      await write(".aof/guardrails/07-R2.json", JSON.stringify(withoutApproval));
      await assert.rejects(act("verify", { revision, run: true }), /history/);
      assert.equal(state.calls, 1);
    }),
  },
  {
    name: "FF-23101 · 231/00 E5 · failed and skipped cases cannot sustain promotion",
    run: () => fixture(async ({ act, propose, write, state, read, original }) => {
      const { revision } = await propose(proposal);
      await act("approve", { revision });
      await write(proposal.check.path, proposal.check.content);
      for (const status of ["failed", "passed", "timeout", "skipped"]) {
        state.status = status;
        const proof = await act("verify", { revision, run: true });
        assert.equal(proof.protected, status === "passed");
        if (status === "timeout") assert.match(proof.history.at(-1).reason, /deadline/);
        assert.equal(await read(), proof.protected ? original.replace(/none\r\n$/u, "control:07/FF-71\r\n") : original);
      }
      assert.equal(state.calls, 4);
    }),
  },
];
