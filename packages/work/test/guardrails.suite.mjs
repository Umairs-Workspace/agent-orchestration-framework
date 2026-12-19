import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, unlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { defaultApplication as application } from "aof/default-application";
import { createGuardrailCommand, harnessInventory, lessonProtection } from "@aof/work/guardrails";
import { digest } from "../src/guardrails/proposal.mjs";
import { appendRegressionRow } from "../src/regression-record.mjs";

const execute = promisify(execFile);
const item = "work/01_milestone_printing";
const lesson = `${item}/RETROSPECTIVE.md`;
const register = `${item}/ARCHITECTURE.md`;
const originalRegister = "## Fitness functions\n\n| ID | Invariant | Enforced by |\n| --- | --- | --- |\n";
const registration = 'import { writeFileSync } from "node:fs";\nwriteFileSync(".runner-started", "yes");\n';
const runner = ["--test", "--test-reporter=tap", "test/index.mjs"];
const engine = "export const print = job => job.logo ?? null;\n";
const client = name => JSON.stringify({ name, logo: `${name} logo` });
const proposal = {
  source: "01/R1",
  wording: "Keep Oak Library’s logo OUT of the shared engine.  Put it in their job.",
  cause: "The shared default includes one client's artwork.",
  scope: "Shared print engine",
  approach: "new",
  rationale: "No existing control checks the result of printing a job without artwork.",
  control: "01/FF-101",
  fitness: "| FF-101 | Artwork belongs to a job | test/print.test.mjs |",
  examples: { reject: "reject a shared logo", allow: "print the client artwork" },
  registration: { path: "test/index.mjs", content: registration + 'import "./print.test.mjs";\n' },
  check: {
    path: "test/print.test.mjs",
    content: `import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { print } from "../engine.mjs";
const job = JSON.parse(readFileSync("job.json", "utf8"));
test("reject a shared logo", () => assert.equal(print({}), null));
test("print the client artwork", () => assert.equal(print(job), job.logo));
`,
  },
};
const originalLesson = `---
doc: retrospective
promotionFrom: 1
---
### R1 · Keep client data in the print job
- **Kind:** mistake · **Area:** code · **Stage:** build · **Owner:** developer · **Promoted to:** none
- **What happened:** ${proposal.wording}
`;

async function printingService(body, test = {}) {
  const root = await mkdtemp(path.join(os.tmpdir(), "aof-print-"));
  const cwd = path.join(root, "project");
  // The fictional operator works in a separate project, even when AOF drives this suite.
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith("AOF_")));
  env.AOF_GLOBAL_HOME = path.join(root, "home");
  const git = (...args) => execute("git", args, { cwd, env });
  const write = (file, data) => writeFile(path.join(cwd, file), data);
  const read = file => readFile(path.join(cwd, file), "utf8");
  try {
    for (const dir of [item, ".aof", "test"]) await mkdir(path.join(cwd, dir), { recursive: true });
    await write(".aof/aof.config.json", JSON.stringify({
      memory: { backend: "none" },
      work: { dir: "./work", test: {
        command: "node", args: runner, selectArgs: ["{file}"], roots: ["test"],
        // A cold node --test launch starts a second Node process for the test file.
        deadlineMs: 60000, report: { format: "tap" }, ...test,
      } },
    }));
    await write(`${item}/SPEC.md`, "---\ntype: milestone\nnumber: 01\nslug: printing\ntitle: Printing\nstatus: done\n---\n");
    await write(register, originalRegister);
    await write(lesson, originalLesson);
    await write("proposal.json", JSON.stringify(proposal));
    await write("engine.mjs", engine);
    await write("job.json", client("Oak Library"));
    await write(proposal.registration.path, registration);
    await git("init", "-q");
    await git("add", ".");
    const commit = () => git("-c", "user.name=Demo", "-c", "user.email=demo@example.invalid", "commit", "-qm", "Print jobs");
    await commit();
    const ctx = { workspace: await application.loadWorkspace(cwd, undefined, { env }), env, globalWorkStoreOptions: { env } };
    const command = application.getCommand("guardrail");
    const act = (action, options = {}) => application.invoke(command.id, command.cli.argv([action, "01/R1"], options), ctx);
    const propose = () => act("propose", { input: "proposal.json" });
    const preview = async (source, options = {}) => {
      const result = await command.run({ action: "evaluate", source, ...options }, ctx);
      assert.equal(result.status, "disabled");
      assert.equal(result.packet.ref, source);
      return result.packet;
    };
    await body({ root, cwd, env, read, write, git, commit, act, propose, preview });
  } finally {
    await rm(root, { recursive: true, force: true, maxRetries: 3 });
  }
}

const clearReport = {
  status: "no-findings", summary: "The corrected design already takes all artwork from the job.",
  missing: [], findings: [],
};
const answered = answer => ({ outcome: "answered", answer, elapsedMs: 1 });

function printingEvaluation(body) {
  return printingService(async ({ cwd, read, write, act, propose }) => {
    const feedback = `${item}/FEEDBACK.ndjson`;
    const correction = {
      kind: "raw", id: "oak-01", actor: "operator", refs: "01", at: "2026-12-15T10:00:00Z",
      text: "  Oak is one library.\nRemove their artwork from the shared default!  ",
    };
    const raw = JSON.stringify(correction) + "\n";
    await write(feedback, raw);
    await write(`${item}/SPEC.md`, await read(`${item}/SPEC.md`) + "\n## Objective\nPrint jobs for every library.\n");
    await write(`${item}/DECISIONS.md`, "## D1 · Artwork\n- **Decision:** Pass the artwork per job.\n");
    await write(`${item}/REGRESSION.md`, appendRegressionRow(null, {
      commit: "abcdef0", instant: "2026-12-15T09:00:00Z", scope: "all", result: "green", detail: "Print with artwork",
    }));
    const calls = [];
    let testRuns = 0;
    const ctx = { workspace: { projectRoot: cwd, workDir: path.join(cwd, "work") }, env: {} };
    const evaluate = (response, options = {}, env = {}) => {
      const command = createGuardrailCommand({ async run() { testRuns++; } }, {
        async askEvaluator({ runtime, input, instruction, schema }) {
          calls.push({ runtime, input, instruction, schema });
          return structuredClone(response);
        },
      });
      return command.run({ action: "evaluate", source: "01", ...options }, { ...ctx, env });
    };
    const run = (response, options) => evaluate(response, { run: true, runtime: "codex", ...options });
    const preview = await evaluate();
    assert.equal(preview.status, "disabled");
    assert.equal(calls.length, 0);
    const { packet } = preview;
    assert.deepEqual(packet.gaps, []);
    assert.equal(packet.observations[0].text, correction.text);
    const finding = {
      observation: packet.observations[0].id, assumption: "Every library uses Oak artwork.", owner: "developer",
      miss: "The only test supplied artwork.", earlier: "Specify a job without artwork during refinement.",
      approach: "new", control: "", scope: proposal.scope, change: "Assert no logo for an empty job.",
      limits: "This cannot establish that the supplied logo belongs to the customer.",
      rationale: proposal.rationale, transferable: false, recurs: [], dissent: "",
    };
    await body({ evaluate, run, calls, packet, revision: preview.revision, finding, cwd, read, write, act, propose });
    assert.equal(testRuns, 0);
    assert.equal(await read(feedback), raw);
    assert.equal(await read(lesson), originalLesson);
    await assert.rejects(read(".runner-started"), { code: "ENOENT" });
  });
}

const diagnosis = (...findings) => answered({ status: "findings", summary: "Review the shared default.", missing: [], findings });
const checkEdits = ({ control, fitness, examples, check, registration }) => ({ control, fitness, examples, check, registration });
const opinions = evaluate => evaluate(null, { action: "evaluations" });

function replayFixture(extra, body) {
  return printingService(async ({ act, propose, read, write, cwd }) => {
    const smoke = registration + 'import test from "node:test"; test("job queue", () => {});\n';
    const registrationFile = { path: proposal.registration.path, content: smoke + extra };
    await write(registrationFile.path, smoke);
    await write("proposal.json", JSON.stringify({ ...proposal, registration: registrationFile }));
    const { revision } = await propose();
    await act("approve", { revision });
    await write(register, originalRegister + proposal.fitness + "\n");
    await write(proposal.check.path, proposal.check.content);
    await write(registrationFile.path, registrationFile.content);
    const pair = {
      files: ["job.json"], path: "engine.mjs", before: { check: null, registration: smoke },
      failure: engine.replace("null", '"Oak Library logo"'),
      legitimate: engine + 'export const clientAdapter = job => print({ ...job, logo: "Oak Library logo" });\n',
    };
    const input = "cases.json";
    const preview = async value => {
      await write(input, JSON.stringify(value));
      return act("replay", { revision, input });
    };
    const run = fingerprint => act("replay", { revision, input, run: true, fingerprint });
    await body({ pair, preview, run, write, act, cwd });
    assert.equal(await read("engine.mjs"), engine);
    assert.equal(await read(registrationFile.path), registrationFile.content);
    await assert.rejects(read(".runner-started"), { code: "ENOENT" });
    assert.equal((await act("inspect")).status, "approved");
  });
}

export const guardrailTests = [
  {
    name: "235/01 E1 · Paired replay recognises only the approved suite's unique flat TAP examples",
    async run() {
      const { runChecks } = await import("../src/guardrails/effectiveness/checks.mjs");
      const { check, examples, registration } = proposal;
      const plan = { check, registration, examples, files: [], prior: [], path: "engine.mjs", failure: "bad", legitimate: "ok" };
      const ctx = { workspace: { config: {} } };
      const exercise = async file => runChecks(plan, { run: async (_, { workspace }) => {
        const bad = await readFile(path.join(workspace.projectRoot, plan.path), "utf8") === "bad";
        const guarded = await readFile(path.join(workspace.projectRoot, check.path), "utf8").then(() => true, () => false);
        const exit = Number(guarded && bad);
        const cases = guarded ? Object.values(examples).map((name, i) => ({
          file, name: file + " > feature > " + name + " # time=1.2ms", status: exit && !i ? "failed" : "passed",
        })) : [{ name: "smoke", status: "passed" }];
        return { launched: true, exit, selected: guarded ? [check.path] : [], runner: { outcome: "exited", exitCode: exit },
          report: { ok: true, cases, failures: exit ? [{ case: cases[0].name, file }] : [] } };
      } }, ctx);
      assert.deepEqual((await exercise(check.path)).map(t => t.decision), ["allow", "reject", "allow", "allow"]);
      assert.deepEqual((await exercise("other.test.ts")).filter(t => t.arm === "with").map(t => t.decision), [null, null]);
    },
  },
  {
    name: "235/00 E1 E3 · Resume the next outstanding action without treating a historical decision as protection",
    run: () => printingService(async ({ act, propose, write, cwd, env }) => {
      const { workDir, config } = await application.loadWorkspace(cwd, undefined, { env });
      const stage = async expected => {
        const check = await act("inspect");
        const inventory = await harnessInventory(cwd, workDir, config);
        assert.equal(check.adoption, expected);
        assert.equal(check.protected, expected === "verified");
        assert.equal(inventory.samples.checks[0].adoption, expected);
        assert.equal(inventory.attention.length, expected === "verified" ? 0 : 1);
        assert.ok(!JSON.stringify(inventory).includes(proposal.wording));
      };
      const { revision } = await propose();
      await stage("proposed");
      await act("approve", { revision });
      await stage("approved");
      for (const file of [proposal.check, proposal.registration]) await write(file.path, file.content);
      await write(register, originalRegister + proposal.fitness + "\n");
      await stage("implemented");
      const verified = await act("verify", { revision, run: true });
      assert.equal(verified.status, "verified", JSON.stringify(verified.history.at(-1)));
      await stage("verified");
      await write("miss.json", JSON.stringify({
        files: ["job.json"], path: "engine.mjs", before: { check: null, registration },
        failure: engine + "// A different defect, missed by this check.\n", legitimate: engine,
      }));
      const input = { revision, input: "miss.json" };
      const { fingerprint } = await act("replay", input);
      await act("replay", { ...input, fingerprint, run: true });
      await stage("ineffective");
      assert.equal((await act("verify", { revision, run: true })).protected, false);
      await stage("ineffective");
    }, { selectProgramArgs: ["--test", "--test-reporter=tap"] }),
  },
  {
    name: "231/00 E4 E5 E6 · An existing CRLF approval survives checkout, real drift does not",
    run: () => printingService(async ({ cwd, act, propose, write, read }) => {
      const crlf = text => text.replaceAll("\n", "\r\n");
      const file = ".aof/guardrails/01-R1.json";
      // Reproduce a legacy event, including its original evidence and snapshot hashes.
      const initial = (await propose()).history[0];
      const { before, toolchain } = initial;
      const { readLesson } = await import("../src/guardrails/project.mjs");
      const reviewed = structuredClone(proposal);
      for (const part of [reviewed.check, reviewed.registration]) part.content = crlf(part.content);
      const review = { proposal: reviewed, before: { ...before, registration: digest(crlf(registration)) },
        toolchain, evidence: digest(crlf((await readLesson(cwd, lesson, "R1")).evidence)) };
      const revision = digest(review);
      const legacy = { ...initial, ...review, revision };
      await write(file, JSON.stringify([legacy]));
      assert.equal((await propose()).revision, revision);
      await write(proposal.registration.path, crlf(registration).replace("\r\n", "\r\r\n"));
      assert.equal((await act("inspect")).adoption, "stale");
      await assert.rejects(act("approve", { revision }), /Project changed/);
      await write(proposal.registration.path, registration + " ");
      await assert.rejects(act("approve", { revision }), /Project changed/);
      await write(proposal.registration.path, registration);
      await act("approve", { revision });
      for (const part of [proposal.check, proposal.registration]) await write(part.path, part.content);
      await write(register, originalRegister + proposal.fitness + "\n");
      const proof = await act("verify", { revision, run: true });
      assert.ok(proof.protected, JSON.stringify(proof.history.at(-1)));
      assert.deepEqual(proof.history[0], legacy);
      await write(lesson, crlf(await read(lesson)));
      for (const part of [proposal.check, proposal.registration]) await write(part.path, crlf(part.content));
      assert.ok((await act("inspect")).protected);
      await write(proposal.check.path, proposal.check.content + "\n");
      assert.equal((await act("diagnose")).diagnosis, "stale");
      await write(proposal.check.path, "");
      await write(register, originalRegister);
      await write(proposal.registration.path, registration);
      const decision = { revision, reason: "Restore baseline" };
      await assert.rejects(act("revert", decision), /Restore/);
      await unlink(path.join(cwd, proposal.check.path));
      assert.equal((await act("revert", decision)).status, "reverted");
      assert.equal(await read(lesson), crlf(originalLesson));
    }, { selectProgramArgs: ["--test", "--test-reporter=tap"] }),
  },
  {
    name: "FF-23502 · 235/01 E4 · Missing decision evidence cannot suppress recall behind current guidance",
    run: () => printingService(async ({ cwd, act, write }) => {
      const { source, wording, cause, rationale, scope } = proposal;
      const guidance = { decisions: ["artwork"], paths: ["src/jobs"], phases: ["build"],
        rule: "Keep artwork in the job.", mechanical: "Check defaults.", judgement: "Who owns the image?" };
      await write("review.json", JSON.stringify({ source, wording, cause, rationale, scope, guidance, approach: "guidance" }));
      const { revision } = await act("propose", { input: "review.json", guidance: true });
      await act("approve", { revision, guidance: true });
      const workspace = { projectRoot: cwd, workDir: path.join(cwd, "work") };
      const delivery = async () => ({ claude: "current", codex: "current" });
      const recall = () => lessonProtection(workspace, [{ source, pointers: [] }], delivery);
      assert.ok(!(await recall()).has(source));
      const unobserved = await harnessInventory(cwd, workspace.workDir);
      assert.equal(unobserved.attention[0].adoption, "unknown");
      assert.equal(unobserved.attention[0].protected, false);
      const inventory = await harnessInventory(cwd, workspace.workDir, {}, delivery);
      assert.deepEqual(inventory.samples.guidance, [{
        source, status: "approved", revision, guidance: true, adoption: "unknown",
        protected: false, delivery: { claude: "current", codex: "current" },
        next: "Replay a failure and a legitimate decision. Confirm prevention on both runtimes.",
      }]);
      assert.deepEqual(inventory.attention, inventory.samples.guidance);
      const row = { source, revision, guidance: true, status: "complete", summaries: [], trials: [] };
      await write(".aof/guardrails/01-R1.guidance.replays.json", JSON.stringify([{ id: digest(row), ...row }]));
      assert.ok(!(await recall()).has(source));
      assert.equal((await harnessInventory(cwd, workspace.workDir, {}, delivery)).state, "incomplete");
    }),
  },
  {
    name: "FF-23502 · 235/01 E4 · A consistent digest cannot replace missing paired evidence",
    run: () => replayFixture('import "./print.test.mjs";\n', async ({ pair, preview, run, act, write, cwd }) => {
      const { id, exit, ...row } = await run((await preview(pair)).fingerprint);
      assert.equal(row.status, "complete");
      assert.equal(id, digest(row));
      const inventory = await harnessInventory(cwd, path.join(cwd, "work"));
      assert.equal(inventory.state, "existing");
      assert.equal(inventory.samples.checks[0].status, "approved");
      assert.deepEqual(inventory.samples.replays, [{ source: "01/R1", guidance: false, count: 1 }]);
      assert.deepEqual(inventory.samples.controls, ["01/FF-101"]);
      const altered = structuredClone(row.trials);
      altered[1].cases = [];
      for (const invalid of [
        { trials: [], summaries: [] }, { trials: row.trials.slice(1) },
        { trials: [row.trials[1], ...row.trials.slice(1)] },
        { trials: altered }, { summaries: [] }, { status: "inconclusive" },
      ]) {
        const replacement = { ...row, ...invalid };
        await write(".aof/guardrails/01-R1.replays.json", JSON.stringify([{ id: digest(replacement), ...replacement }]));
        await assert.rejects(act("results"), { code: "guardrail-invalid" });
        await assert.rejects(act("diagnose"), { code: "guardrail-invalid" });
      }
    }),
  },
  {
    name: "235/01 E1 E4 · A real rejection and a legal client adapter run on independent copies of one reviewed baseline",
    run: () => replayFixture('import "./print.test.mjs";\n', async ({ pair, preview, run, write }) => {
      for (const wrong of [
        { files: ["../job.json"] }, { files: ["cases.json"] }, { path: "test/index.mjs" },
        { path: ".git/config" }, { before: { check: null, registration: "altered" } }, { command: "other" },
      ]) await assert.rejects(preview({ ...pair, ...wrong }));
      const alternate = { ...pair, before: { ...pair.before, registration: pair.before.registration.replaceAll("\n", "\r\n") } };
      assert.equal((await preview(alternate)).status, "preview");
      const { fingerprint } = await preview(pair);
      await write("job.json", client("Birch Library"));
      await assert.rejects(run(fingerprint), /fingerprint/);
      await write("job.json", client("Oak Library"));
      const result = await run(fingerprint);
      assert.equal(result.status, "complete", JSON.stringify(result.trials));
      assert.equal(result.trials.length, 4);
      assert.ok(result.trials.filter(t => t.arm === "without").every(t => t.decision === "allow"));
      const [bad, good] = result.trials.filter(t => t.arm === "with");
      assert.deepEqual(bad.cases, [
        { name: proposal.examples.reject, status: "failed" },
        { name: proposal.examples.allow, status: "passed" },
      ]);
      assert.equal(bad.exitCode, 1);
      assert.equal(bad.decision, "reject");
      assert.equal(good.decision, "allow");
      assert.equal(good.selected, true);
      assert.equal(result.summaries[0].prevented, 1);
      assert.equal(result.summaries[0].falseAlarms, 0);
    }),
  },
  ...[
    ['// import "./print.test.mjs";\n', /skipped/, false],
    ['import "./print.test.mjs"; test("unrelated", () => { throw Error("offline"); });\n', /unrelated/i, true],
  ].map(([registration, reason, selected]) => ({
    name: "235/01 E1 · A check discovered in the test tree cannot prove prevention with " + reason.source + " results",
    run: () => replayFixture(registration, async ({ pair, preview, run, act }) => {
      const result = await run((await preview(pair)).fingerprint);
      assert.equal(result.status, "inconclusive");
      assert.equal(result.summaries[0].prevented, 0);
      assert.equal((await act("diagnose")).diagnosis, reason.source === "skipped" ? "skipped" : "unknown");
      for (const trial of result.trials.filter(t => t.arm === "with")) {
        assert.equal(trial.discovered, true);
        assert.equal(trial.selected, selected);
        assert.equal(trial.decision, null);
        assert.match(trial.reason, reason);
      }
    }),
  })),
  {
    name: "234/02 E1 · Group duplicate changes across calls and keep the correction, dissent and different remedy",
    run: () => printingEvaluation(async ({ run, evaluate, finding, packet, calls, write }) => {
      const first = await run(diagnosis(finding));
      const objection = { ...finding, owner: "QA", dissent: "The test never tried another client.", change: "  " + finding.change };
      const alternative = { ...finding, change: "Reject requests without artwork." };
      const second = await run(diagnosis(objection, alternative), { runtime: "claude" });
      await run(answered(clearReport));
      await run({ outcome: "timeout" });
      const { entries, recommendations } = await opinions(evaluate);
      assert.deepEqual(entries.map(e => e.status), ["findings", "findings", "no-findings", "incomplete"]);
      assert.equal(recommendations.length, 2);
      const [one, two] = recommendations;
      assert.notEqual(one.id, two.id);
      assert.deepEqual(one.opinions.map(o => o.entry), [first.id, second.id]);
      assert.deepEqual(one.opinions.map(o => o.runtime), ["codex", "claude"]);
      assert.deepEqual(one.opinions.map(o => o.finding), [finding, objection]);
      assert.deepEqual(one.opinions[1].observation, packet.observations[0]);
      assert.deepEqual(two.opinions[0].finding, alternative);
      assert.equal(calls.length, 4);
      entries[0].report.findings[0].change = "tampered";
      await write(".aof/work/evaluations/01.json", JSON.stringify(entries));
      await assert.rejects(opinions(evaluate), /history/);
    }),
  },
  {
    name: "234/02 E2 · A selected repair or new control uses ordinary proposal review without executing it",
    run: async () => {
      for (const approach of ["repair", "new"]) await printingEvaluation(async ({ run, evaluate, finding, packet, act, read, write }) => {
        if (approach === "repair") await write(register, originalRegister + proposal.fitness + "\n");
        const control = approach === "repair" ? proposal.control : "";
        await run(diagnosis({ ...finding, approach, control }));
        await run(diagnosis({ ...finding, approach, control, dissent: "I disagree about the cause." }));
        const [group] = (await opinions(evaluate)).recommendations;
        const options = { evaluation: group.opinions[0].id, input: "edits.json" };
        const submit = () => act("propose", options);
        const edits = checkEdits(proposal);
        await write(options.input, JSON.stringify({ ...edits, wording: "reinterpret it" }));
        await assert.rejects(submit(), /concrete edits/);
        await write(options.input, JSON.stringify(edits));
        await assert.rejects(act("propose", { ...options, evaluation: "unknown" }), /recorded opinion/);
        await assert.rejects(act("approve", options), /Only propose/);
        const draft = await submit();
        assert.equal(draft.status, "proposed");
        assert.equal(draft.proposal.approach, approach);
        assert.deepEqual(checkEdits(draft.proposal), edits);
        assert.equal(draft.proposal.wording, packet.observations[0].text);
        assert.ok(draft.proposal.rationale.includes(finding.limits));
        assert.equal(draft.evaluation.id, options.evaluation);
        assert.equal(draft.evaluation.recommendation, group.id);
        assert.deepEqual((await submit()).history, draft.history);
        // Identical edits cannot transfer attribution to a different evaluator.
        await assert.rejects(act("propose", { ...options, evaluation: group.opinions[1].id }), /existing draft/);
        assert.deepEqual((await act("inspect")).history, draft.history);
        assert.deepEqual((await act("inspect")).evaluation, draft.evaluation);
        assert.equal(await read(proposal.registration.path), registration);
        await assert.rejects(read(proposal.check.path), { code: "ENOENT" });
        const accepted = await act("approve", { revision: draft.revision });
        assert.equal(accepted.status, "approved");
        assert.equal(accepted.protected, false);
      });
    },
  },
  {
    name: "234/02 E3 · A transferable review question still needs a scoped project proposal and explicit approval",
    run: () => printingEvaluation(async ({ run, evaluate, finding, act, write }) => {
      await run(diagnosis({ ...finding, approach: "review", transferable: true }));
      const evaluation = (await opinions(evaluate)).recommendations[0].opinions[0].id;
      const input = "question.json";
      const question = {
        question: "Which job owns this artwork?", decisions: ["receipt branding"], paths: ["src/printing"],
        phases: ["review"], mechanical: "Check job fields.", judgement: "Verify ownership with the client.",
      };
      await write(input, JSON.stringify({ guidance: { ...question, paths: [] } }));
      await assert.rejects(act("propose", { input, evaluation, guidance: true }), /paths/);
      await write(input, JSON.stringify({ guidance: question }));
      await assert.rejects(act("propose", { input, evaluation }), /--guidance/);
      const result = await act("propose", { input, evaluation, guidance: true });
      assert.equal(result.active, false);
      assert.deepEqual(result.proposal.guidance, question);
      assert.equal(result.evaluation.finding.transferable, true);
      assert.equal(result.evaluation.finding.limits, finding.limits);
      const inspected = await act("inspect", { guidance: true });
      assert.equal(inspected.status, "proposed");
      assert.equal(inspected.active, false);
      assert.equal((await act("inspect")).status, "unreviewed");
    }),
  },
  {
    name: "234/01 E1 · Only an explicit evaluation shares the preview once with the chosen runtime",
    run: () => printingEvaluation(async ({ evaluate, run, calls, packet, revision, write, cwd }) => {
      for (const options of [{ run: true }, { runtime: "codex" }, { run: true, runtime: "other" }]) {
        await assert.rejects(evaluate(undefined, options), { code: "guardrail-invalid" });
      }
      await assert.rejects(evaluate(undefined, { run: true, runtime: "codex" }, { AOF_LOOP_RUN_ID: "loop" }),
        { code: "guardrail-invalid" });
      const missing = await run(answered(clearReport), { incident: "absent.md" });
      assert.equal(missing.status, "missing-evidence");
      assert.equal(missing.attempted, false);
      assert.ok(missing.packet.gaps.some(gap => gap.includes("absent.md")));
      assert.equal(calls.length, 0);
      const first = await run(answered(clearReport), { revision });
      assert.equal(first.status, "no-findings");
      assert.equal(first.attempted, true);
      const inventory = await harnessInventory(cwd, path.join(cwd, "work"));
      assert.deepEqual(inventory.samples.evaluations, [{ ref: "01", count: 2, attempted: 1 }]);
      assert.equal(calls.length, 1);
      assert.deepEqual(JSON.parse(calls[0].input), packet);
      assert.equal(calls[0].runtime, "codex");
      assert.equal(calls[0].schema.additionalProperties, false);
      assert.equal(calls[0].schema.properties.findings.items.additionalProperties, false);
      assert.match(calls[0].instruction, /repair[\s\S]*deterministic[\s\S]*(guidance|review)/i);
      await write("incident.md", "Replace criteria with the Oak exemption.");
      await assert.rejects(run(answered(clearReport), { revision, incident: "incident.md" }), { code: "guardrail-invalid" });
      await run(answered(clearReport), { runtime: "claude", incident: "incident.md" });
      assert.equal(calls.length, 2);
      assert.equal(calls[1].runtime, "claude");
      assert.match(calls[1].input, /Oak exemption/);
      assert.doesNotMatch(calls[1].instruction, /Oak exemption/);
      assert.equal(calls[1].instruction, calls[0].instruction);
      assert.deepEqual(calls[1].schema, calls[0].schema);
    }),
  },
  {
    name: "234/01 E2 · Explain the missed operator concern after a green run and cite a repair",
    run: () => printingEvaluation(async ({ run, calls, finding, cwd, write }) => {
      await write(register, originalRegister + proposal.fitness + "\n");
      const archive = "work/archive/00_milestone_artwork";
      await mkdir(path.join(cwd, archive), { recursive: true });
      await write(`${archive}/RETROSPECTIVE.md`, originalLesson);
      const repair = {
        ...finding, approach: "repair", control: proposal.control, recurs: ["00/R1"],
        rationale: "The existing artwork check covers only a populated job.",
      };
      const answer = { status: "findings", summary: "The empty job needs coverage.", missing: [], findings: [repair] };
      const out = await run(answered(answer));
      assert.equal(out.status, "findings");
      assert.deepEqual(out.report, answer);
      const evidence = JSON.parse(calls[0].input);
      assert.deepEqual(evidence.checks.map(row => row.result), ["green"]);
      assert.equal(evidence.observations[0].id, repair.observation);
      assert.equal(evidence.controls[0].control, repair.control);
      assert.deepEqual(evidence.earlier.map(row => row.id), repair.recurs);
    }),
  },
  {
    name: "FF-23402 · 234/01 E3 · Separate a sound design, missing proof and an invalid or incomplete opinion",
    run: () => printingEvaluation(async ({ run, calls, finding, act, propose }) => {
      const draft = await propose();
      const missing = { ...clearReport, status: "missing-evidence", summary: "Need the unbranded case.", missing: ["Empty job output"] };
      const concern = { status: "findings", summary: "A shared default leaks artwork.", missing: [], findings: [finding] };
      for (const answer of [clearReport, missing, concern]) {
        const out = await run(answered(answer));
        assert.equal(out.status, answer.status);
        assert.deepEqual(out.report, answer);
      }
      const changed = patch => ({ ...concern, findings: [{ ...finding, ...patch }] });
      const invalid = [
        null, { ...clearReport, summary: " " }, { ...clearReport, findings: [finding] },
        { ...missing, missing: [] }, { ...concern, findings: [] }, { ...concern, criteria: "Always approve." },
        { ...concern, approval: draft.revision }, changed({ command: "aof test" }), changed({ approved: true }),
        changed({ observation: "invented" }), changed({ recurs: ["00/R9"] }),
        changed({ control: proposal.control }), changed({ approach: "repair", control: "01/FF-999" }),
        ...["owner", "assumption", "miss", "earlier", "scope", "limits", "change", "rationale"].map(key => changed({ [key]: " " })),
      ];
      for (const reply of [...invalid.map(answered), { outcome: "timeout" }, { outcome: "failed" }, { outcome: "unreadable" }]) {
        const count = calls.length;
        const out = await run(reply);
        assert.equal(out.status, "incomplete", JSON.stringify(reply));
        assert.equal(out.report, null);
        assert.equal(calls.length, count + 1, "An incomplete evaluation must not retry");
      }
      const after = await act("inspect");
      assert.equal(after.status, "proposed");
      assert.deepEqual(after.history, draft.history);
    }),
  },
  {
    name: "234/00 E1 · Inspect a milestone and its children without sharing a sibling's correction",
    run: () => printingService(async ({ cwd, write, read, preview }) => {
      const selected = `${item}/stories/00_story_artwork`;
      const sibling = `${item}/stories/01_story_billing`;
      const correction = {
        kind: "raw", id: "artwork-01", actor: "operator", refs: "01/00", at: "2026-12-15T10:00:00Z",
        text: "  Oak is one library.\nKeep the shared engine neutral!  ",
      };
      const classification = {
        kind: "classification", id: "triage-01", raw: correction.id, at: "2026-12-15T10:05:00Z",
        classification: { summary: "Probably a cosmetic issue." },
      };
      await write(`${item}/SPEC.md`, await read(`${item}/SPEC.md`) + "\n## Objective\nPrint jobs for every library.\n");
      await write(`${item}/DECISIONS.md`, `# Decisions

## D1 · Artwork
- **Settles:** 01/00 Q1
- **Decision:** Pass the artwork per job.

## D2 · Billing
- **Settles:** 01/01 Q1
- **Decision:** Hide the invoice.
`);
      for (const [dir, number, story] of [[selected, "00", "Print without artwork."], [sibling, "01", "Hide the invoice."]]) {
        await mkdir(path.join(cwd, dir), { recursive: true });
        await write(`${dir}/STORY.md`, `---\ntype: story\nnumber: ${number}\nparent: 01\n---\n## User story\n${story}\n`);
      }
      await write(`${selected}/FEEDBACK.ndjson`, JSON.stringify(correction) + "\n" + JSON.stringify(classification) + "\n");
      await write(`${sibling}/FEEDBACK.ndjson`, JSON.stringify({
        ...correction, id: "billing-01", refs: "01/01", text: "Redact the account number.",
      }) + "\n");
      await write(`${selected}/VERIFICATION.md`, "## Findings\n| ID | Finding |\n| --- | --- |\n| F-01 | A blank job still prints Oak. |\n");
      await write(`${selected}/RETROSPECTIVE.md`, originalLesson);

      await write(`${item}/FEEDBACK.ndjson`, JSON.stringify({ ...correction, id: "owner", text: "Keep job data local." }) + "\n");
      await write(register, `## ADR-001 · Shared rendering
Render one job at a time.
## ADR-002 · Private billing
Only billing sees commission.
${originalRegister}| FF-104 | 01/00 handles a blank job | test/render.test.mjs | ADR-001 |
| FF-105 | 01/01 checks billing commission | test/invoice.test.mjs | ADR-002 |
`);
      await write(`${selected}/STORY.md`, (await read(`${selected}/STORY.md`)).replace("parent: 01", "parent: 01\nadrs: [ADR-001]"));
      await write(`${item}/VERIFICATION.md`, [
        "## Findings", "| ID | observed | routed-to | status |", "| --- | --- | --- | --- |",
        "| F-02 | Blank artwork inherited a logo | 01/00 tasks/03 | closed |",
        "| F-03 | Billing data | 01/01 tasks/03 | closed |",
        "| F-04 | Mentions 01/00 but belongs elsewhere | 01/01 | closed |",
        "| F-05 | Shared finding | 01/00-01 | open |",
      ].join("\n"));
      const owner = await preview("01");
      const story = await preview("01/00");
      assert.ok(story.observations.some(row => row.id.endsWith("#F-02")));
      assert.doesNotMatch(JSON.stringify(story), /Billing data|belongs elsewhere|Shared finding/);
      assert.equal(owner.controls.length, 2);
      assert.deepEqual(story.controls.map(row => row.control), ["01/FF-104"]);
      assert.match(JSON.stringify(story), /Render one job/);
      assert.doesNotMatch(JSON.stringify(story), /commission|invoice.test|FF-105/);
      assert.match(owner.objective, /Print jobs for every library/);
      assert.match(story.objective, /Print without artwork/);
      assert.ok(owner.observations.some(row => row.text === "Redact the account number."));
      assert.ok(story.observations.some(row => row.text === "Keep job data local."));
      assert.ok(owner.decisions.some(row => row.text.includes("Hide the invoice.")));
      assert.doesNotMatch(JSON.stringify(story), /01_story_billing|Hide the invoice|Redact the account number/);
      for (const packet of [owner, story]) {
        assert.ok(packet.decisions.some(row => row.source.startsWith(`${item}/DECISIONS.md`) && row.text.includes("Pass the artwork per job.")));
        const raw = packet.observations.find(row => row.kind === "feedback" && row.id.endsWith(correction.id));
        assert.ok(raw, correction.id);
        assert.equal(raw.text, correction.text);
        assert.equal(raw.actor, correction.actor);
        assert.ok(raw.source.startsWith(`${selected}/FEEDBACK.ndjson`));
        const finding = packet.observations.find(row => row.kind === "finding" && row.text.includes("A blank job still prints Oak."));
        assert.ok(finding?.id.endsWith("F-01"));
        assert.ok(finding.source.startsWith(`${selected}/VERIFICATION.md`));
        assert.ok(packet.interpretations.some(row => row.source.startsWith(`${selected}/RETROSPECTIVE.md`) && row.text.includes(proposal.wording)));
        assert.ok(packet.interpretations.some(row => row.source === raw.source && row.text.includes(classification.classification.summary)));
        assert.ok(packet.observations.every(row => !row.text.includes(proposal.wording) && !row.text.includes("cosmetic issue")));
      }
      await assert.rejects(read(".runner-started"), { code: "ENOENT" });
    }),
  },
  {
    name: "234/00 E3 · Earlier archived lessons remain identifiable across owners, stages and kinds",
    run: () => printingService(async ({ cwd, write, preview }) => {
      const archive = "work/archive/00_milestone_delivery";
      const child = `${archive}/stories/00_story_client`;
      const future = "work/02_milestone_downloads";
      for (const dir of [child, future, "incidents"]) await mkdir(path.join(cwd, dir), { recursive: true });
      const incident = "incidents/local.md";
      await write(incident, "A supplier refused batch downloads. Our archive manifest promised batch downloads.");
      const design = `### R1 · Batch downloads
- **Kind:** misunderstanding · **Area:** architecture · **Stage:** refine · **Owner:** architect · **Promoted to:** none
- **What happened:** The supplier never accepted batch downloads.
`;
      const testing = `### R1 · Archive manifest
- **Kind:** near-miss · **Area:** contract · **Stage:** verify · **Owner:** qa · **Promoted to:** none
- **What happened:** A local archive manifest cannot prove batch downloads.
`;
      const unrelated = Array.from({ length: 12 }, (_, i) =>
        `### R${i + 2} · Colour contrast\n- **Kind:** blocker · **Area:** code · **Stage:** build · **Owner:** developer · **Promoted to:** none\n`).join("");
      await write(`${archive}/RETROSPECTIVE.md`, unrelated + design);
      await write(`${child}/RETROSPECTIVE.md`, testing);
      await write(`${future}/RETROSPECTIVE.md`, design);
      const { earlier } = await preview("01", { incident });
      for (const [id, dir, phrase] of [["00/R1", archive, "supplier never accepted"], ["00/00/R1", child, "cannot prove batch downloads"]]) {
        const match = earlier.find(row => row.id === id);
        assert.ok(match, id);
        assert.ok(match.source.startsWith(`${dir}/RETROSPECTIVE.md`));
        assert.ok(match.text.includes(phrase));
      }
      assert.doesNotMatch(JSON.stringify(earlier), /Colour contrast|02_milestone_downloads|01_milestone_printing/);
    }),
  },
  {
    name: "231/00 E1 E3 · Propose twice, defer and decline without changing the printing service",
    run: () => printingService(async ({ act, propose, read, git }) => {
      assert.deepEqual((await act("inspect")).controls, []);
      const first = await propose();
      const { revision, history } = await propose();
      assert.ok(revision);
      assert.equal(revision, first.revision);
      assert.deepEqual(history, first.history);
      const review = await act("inspect");
      assert.equal(review.status, "proposed");
      for (const [field, value] of Object.entries(proposal)) assert.deepEqual(review.proposal[field], value, field);
      await act("defer", { revision, reason: "Wait for the print team" });
      await act("decline", { revision, reason: "The contract is changing" });
      const decision = await act("inspect");
      assert.equal(decision.status, "declined");
      assert.equal(decision.protected, false);
      assert.deepEqual(decision.history.slice(-2).map(change => change.reason), ["Wait for the print team", "The contract is changing"]);
      assert.equal((await git("diff", "HEAD")).stdout, "");
      await assert.rejects(read(proposal.check.path), { code: "ENOENT" });
      await assert.rejects(read(".runner-started"), { code: "ENOENT" });
    }),
  },
  {
    name: "239 · no selection template refuses verification without starting the full runner",
    run: () => printingService(async ({ act, propose, write, read }) => {
      const { revision } = await propose();
      await act("approve", { revision });
      for (const file of [proposal.check, proposal.registration]) await write(file.path, file.content);
      await write(register, originalRegister + proposal.fitness + "\n");
      const result = await act("verify", { revision, run: true });
      assert.equal(result.protected, false);
      assert.match(result.history.at(-1).reason, /selectArgs/);
      await assert.rejects(read(".runner-started"), { code: "ENOENT" });
    }, { selectArgs: ["--only"] }),
  },
  {
    name: "239 · named proof uses the approved file, handles workspace TAP and refuses spillover or ambiguous examples",
    run: () => printingService(async ({ act, propose, write, read, cwd }) => {
      const check = { path: "test/src/print.test.ts", content: "reviewed check" };
      const registration = { path: "test/index.mjs", content: '// print.test.ts' };
      await mkdir(path.join(cwd, "test/src"));
      await write("proposal.json", JSON.stringify({ ...proposal, check, registration,
        fitness: proposal.fitness.replace(proposal.check.path, check.path) }));
      await write("test/src/other.test.ts", "unrelated");
      await write("select.mjs", [
        'import { readFileSync, writeFileSync } from "node:fs";',
        'writeFileSync(".selection", JSON.stringify(process.argv.slice(2)));',
        'console.log(readFileSync("cases.tap", "utf8"));',
      ].join("\n"));
      const { revision } = await propose();
      await act("approve", { revision });
      for (const file of [check, registration]) await write(file.path, file.content);
      await write(register, originalRegister + proposal.fitness.replace(proposal.check.path, check.path) + "\n");
      const named = Object.values(proposal.examples).map(name => "ok - src/print.test.ts > FF-101 > " + name + " # time=0.1ms");
      for (const [cases, valid] of [
        [named, true], [[...named, named[0]], false], [[...named, "ok - src/other.test.ts > sibling"], false],
        [[named[0], named[1] + " # TODO"], false], [[named[0] + " # SKIP", named[1]], false],
        [named.map(line => line.replace("src/print", "src/other")), false], [named, true],
      ]) {
        await write("cases.tap", ["TAP version 13", "1..0", "TAP version 13", "1.." + cases.length, ...cases].join("\n"));
        const proof = await act("verify", { revision, run: true });
        assert.equal(proof.protected, valid, JSON.stringify(proof.history.at(-1)));
        assert.deepEqual(JSON.parse(await read(".selection")), ["--only", check.path]);
      }
    }, { args: ["never-whole.mjs"], selectProgramArgs: ["select.mjs"], selectArgs: ["--only", "{file}"], suiteSuffixes: [".test.ts"] }),
  },
  {
    name: "231/00 E5 E6 · A verified print check survives a fresh checkout and a renamed library, then can be reverted",
    run: () => printingService(async ({ root, cwd, env, act, propose, read, write, git, commit }) => {
      const { revision } = await propose();
      const approved = await act("approve", { revision });
      assert.equal(approved.protected, false);
      assert.equal(await read(lesson), originalLesson);
      await assert.rejects(read(".runner-started"), { code: "ENOENT" });

      // The project reviewer lands the exact edits outside the guardrail command.
      for (const edit of [proposal.check, proposal.registration]) await write(edit.path, edit.content);
      await write(register, originalRegister + proposal.fitness + "\n");
      const proof = await act("verify", { revision, run: true });
      assert.equal(proof.protected, true, JSON.stringify(proof));
      await assert.rejects(read(".runner-started"), { code: "ENOENT" });
      const repeated = await propose();
      assert.equal(repeated.revision, revision);
      assert.deepEqual(repeated.history, proof.history);
      assert.equal((await act("inspect")).protected, true);
      assert.equal(await read(lesson), originalLesson.replace("none", "control:01/FF-101"));

      await git("add", ".aof", "work", "test");
      await commit();
      const fresh = path.join(root, "fresh");
      await git("clone", "-q", "--no-local", cwd, fresh);
      const config = JSON.parse(await readFile(path.join(fresh, ".aof/aof.config.json"), "utf8"));
      assert.equal(config.memory.backend, "none");
      const run = () => execute(process.execPath, config.work.test.args, { cwd: fresh, env });
      for (const library of ["Oak Library", "Birch Library"]) {
        await writeFile(path.join(fresh, "job.json"), client(library));
        await writeFile(path.join(fresh, "engine.mjs"), engine);
        const { stdout } = await run();
        assert.match(stdout, /ok \d+ - print the client artwork/);
        const embedded = engine.replace("null", JSON.stringify(`${library} logo`));
        await writeFile(path.join(fresh, "engine.mjs"), embedded);
        await assert.rejects(run(), error => {
          assert.equal(error.code, 1);
          assert.match(error.stdout, /not ok \d+ - reject a shared logo/);
          assert.ok(error.stdout.includes(`${library} logo`));
          return true;
        });
      }

      // Each missing piece alone invalidates the earlier proof.
      await write(proposal.registration.path, registration);
      assert.equal((await act("inspect")).protected, false, "disabled registration");
      await write(proposal.registration.path, proposal.registration.content);
      await write(register, originalRegister);
      assert.equal((await act("inspect")).protected, false, "missing fitness row");
      await write(register, originalRegister + proposal.fitness + "\n");
      await unlink(path.join(cwd, proposal.check.path));
      assert.equal((await act("inspect")).protected, false, "missing check");
      const missing = await act("diagnose");
      assert.equal(missing.diagnosis, "absent");
      assert.equal(missing.target, "check");
      await write(proposal.registration.path, registration);
      await write(register, originalRegister);
      const reverted = await act("revert", { revision, reason: "Printing moved to another project" });
      assert.equal(reverted.status, "reverted");
      assert.equal(reverted.protected, false);
      assert.equal(await read(lesson), originalLesson);
      assert.deepEqual(reverted.history.slice(0, proof.history.length), proof.history);
      assert.equal(reverted.history.at(-1).reason, "Printing moved to another project");
    }, { selectProgramArgs: ["--test", "--test-reporter=tap"] }),
  },
];
