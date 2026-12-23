// Behavioural evidence for 190/00 — a repeat `aof test` on unchanged content is answered from the
// record of the run that already happened (ADR-001, ADR-002).
//
//   tasks/00_every-run-leaves-one-record-keyed-to-its-content.feature
//   tasks/01_a-repeat-on-the-same-content-is-answered-from-its-record.feature
//   tasks/02_callers-asking-together-make-one-run.feature
//
// Every row drives `runTest` and the record leaf against a TEMP git repository with an injected
// runner that counts its launches — never against this repository's own `.git`, whose store a
// stubbed verdict must never reach. The record leaf's git is the real one: the key is git's
// answer, and a fake git would make the key rows a test of the fake. The FF rows of each feature
// are their controls, `test/arch/testing/acd-test-record-one-writer.test.mjs` (FF-19001, FF-19004)
// and the second leg of `acd-test-command-reports-not-decides.test.mjs` (FF-19002).
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, readdir, realpath, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { defaultApplication as _aofApplication } from "aof/default-application";
import { runBounded } from "@aof/execution/bounded-process";
import { createTestRecord } from "@aof/work/testing/record";
import { readTestingPlan, targetedEvidence, verifiedCount } from "../../packages/work/src/testing/targeted.mjs";

const runTest = _aofApplication.work.commandTools.test.runTest;
const testCommand = _aofApplication.getCommand("test");
const records = createTestRecord({ runBounded });

// ── A TEMP REPOSITORY ────────────────────────────────────────────────────────────────────────

async function git(cwd, args, env) {
  const out = await runBounded({ command: "git", args, cwd, env, deadlineMs: 60_000 });
  assert.equal(out.exitCode, 0, `git ${args.join(" ")} failed: ${out.stderr}`);
  return String(out.stdout).trim();
}

const COMMIT = ["-c", "user.email=aof@example.invalid", "-c", "user.name=aof", "-c", "commit.gpgsign=false", "commit", "-q", "-m"];

async function tempRepo(files = {}) {
  const root = await mkdtemp(path.join(await realpath(os.tmpdir()), "aof-190-00-"));
  await git(root, ["init", "-q"]);
  const seeded = {
    ".gitignore": "*.log\n",
    "src/a.mjs": "export const a = 1;\n",
    "test/a.test.mjs": "export const tests = [];\n",
    "test/b.test.mjs": "export const tests = [];\n",
    "wiki/work/NOTE.md": "one\n",
    ...files,
  };
  for (const [rel, text] of Object.entries(seeded)) {
    await mkdir(path.dirname(path.join(root, rel)), { recursive: true });
    await writeFile(path.join(root, rel), text, "utf8");
  }
  await git(root, ["add", "-A"]);
  await git(root, [...COMMIT, "seed"]);
  return root;
}

async function withRepo(body, files) {
  const root = await tempRepo(files);
  try {
    return await body(root);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

// The key, computed here independently of the leaf — a test that asked the leaf for the key it
// then compared the leaf's record against would prove nothing.
async function independentKey(root) {
  const scratch = await mkdtemp(path.join(os.tmpdir(), "aof-190-00-key-"));
  try {
    const env = { ...process.env, GIT_INDEX_FILE: path.join(scratch, "index") };
    await git(root, ["read-tree", "HEAD"], env);
    await git(root, ["add", "-A"], env);
    return await git(root, ["write-tree"], env);
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
}

async function storeOf(root) {
  return path.join(await git(root, ["rev-parse", "--path-format=absolute", "--git-common-dir"]), "aof", "test-records");
}

async function storedRecords(root) {
  const store = await storeOf(root);
  if (!existsSync(store)) return [];
  const names = (await readdir(store)).filter((name) => name.endsWith(".json")).sort();
  return Promise.all(names.map(async (name) => JSON.parse(await readFile(path.join(store, name), "utf8"))));
}

// ── THE SEAMS ────────────────────────────────────────────────────────────────────────────────

const WHOLE = Object.freeze(["test/a.test.mjs", "test/b.test.mjs"]);

const toolchainOf = (deadlineMs = 900_000) => () => ({
  ok: true,
  toolchain: Object.freeze({
    command: "node",
    program: "/usr/bin/node",
    args: Object.freeze(["scripts/test.mjs"]),
    selectArgs: Object.freeze(["--only", "{file}"]),
    roots: Object.freeze(["test"]),
    deadlineMs,
    report: Object.freeze({ format: "tap" }),
  }),
});

const walk = async (_root, root) => (root === "test" ? [...WHOLE] : []);

function observed({ exitCode = 0, failing = [], passing = ["a passes"], outcome = "exited" } = {}) {
  const stdout = ["# unit", ...passing.map((name) => `ok - ${name}`)].join("\n");
  const stderr = failing.flatMap(([name, message]) => [`not ok - ${name}`, message]).join("\n");
  const code = outcome === "exited" ? (failing.length > 0 && exitCode === 0 ? 1 : exitCode) : null;
  return {
    outcome,
    command: "/usr/bin/node",
    args: ["scripts/test.mjs"],
    attempted: "/usr/bin/node scripts/test.mjs",
    deadlineMs: 900_000,
    exitCode: code,
    stdout,
    stderr,
    verdict: outcome === "exited" ? (code === 0 ? "passed" : "failed") : null,
    status: outcome === "exited" && code === 0 ? 0 : 1,
    message: outcome === "exited" ? `exited ${code}` : "did not finish within its deadline and was killed — a run that produced no verdict is a failure, never a pass",
  };
}

// A runner that counts its launches.
function counting(output = observed()) {
  const launches = [];
  return { launches, run: async (_toolchain, files) => { launches.push([...files]); return output; } };
}

// A runner that holds every launch until it is released.
function gated(output = observed()) {
  const launches = [];
  const releases = [];
  return {
    launches,
    release: () => { for (const release of releases.splice(0)) release(output); },
    run: (_toolchain, files) => new Promise((resolve) => { launches.push([...files]); releases.push(resolve); }),
  };
}

// The record leaf with a fast poll, and optionally a liveness probe, for the lock rows.
const fastRecords = (extra = {}) => ({
  ...records,
  acquire: (ledger, selection, options) => records.acquire(ledger, selection, { ...options, pollMs: 10, ...extra }),
});

function deps(root, extra = {}) {
  return {
    projectRoot: root,
    config: {},
    resolveToolchain: toolchainOf(),
    walk,
    record: records,
    ...extra,
  };
}

// A named run on one suite, as the review lanes ask it: the rows below are about the record.
const NAMED_INPUT = Object.freeze({ files: ["test/a.test.mjs"], reason: "190/00 repeat" });

async function ledgerOf(root) {
  const ledger = await records.openLedger({ projectRoot: root });
  assert.equal(ledger.ok, true, "the temp repo has a key");
  return ledger;
}

// Plant a record through the one writer, as a run would have left it.
async function plant(root, { result = "green", selected = ["test/a.test.mjs"], scope = "named", widened = [], failures = [], environment = null, gate = false } = {}) {
  const ledger = await ledgerOf(root);
  const exit = result === "green" ? 0 : 1;
  return await records.writeRecord(
    environment == null ? ledger : { ...ledger, environment },
    {
      scope,
      askedScope: scope,
      selected,
      widened,
      gate,
      outcome: result === "not-finished" ? "deadline-expired" : "exited",
      failures,
      runner: { outcome: result === "not-finished" ? "deadline-expired" : "exited", exitCode: result === "not-finished" ? null : exit, message: "planted" },
      report: { ok: true, format: "tap", contradiction: false },
      exit,
      wallMs: 10,
    },
  );
}

const summary = (out) => testCommand.cli.render(out).split("\n").at(-1);
const rendered = (out) => testCommand.cli.render(out);

const waitUntil = async (predicate, label) => {
  for (let tries = 0; tries < 500; tries += 1) {
    if (predicate()) return;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  assert.fail(`timed out waiting until ${label}`);
};

// 239/04: the runner is counted, but the content snapshots, item history and
// acceptance check are real. A third suite keeps the planned pair targeted.
const [readerA, readerB] = WHOLE;
const milestoneDir = "wiki/work/17_milestone_readers";
const readersSpec = [
  "---", "type: milestone", "number: 17", "delivery: acceptance-criteria", "status: in-review", "---",
  "# Readers", "## Testing", "Regression: targeted", "Rationale: Verify both independent readers.",
  ...WHOLE.map(file => "- Suite: " + file), "",
].join("\n");

function withReaders(body, { mapped = true } = {}) {
  return withRepo(async root => {
    const item = { type: "milestone", ref: "17", dir: path.join(root, milestoneDir), status: "in-review" };
    const plan = await readTestingPlan(item);
    const test = { command: "node", args: ["scripts/test.mjs"], selectArgs: ["--only", "{file}"],
      roots: ["test"], report: { format: "tap" }, deadlineMs: 900_000 };
    if (mapped) test.evidence = { inputs: { [readerA]: ["src/a.mjs"], [readerB]: ["src/b.mjs"] }, environment: ["AOF_TEST_FLAVOUR"] };
    const config = { work: { test } };
    const launches = [];
    const check = async ({ files = WHOLE, fresh = false, answer } = {}) => {
      const run = async (_toolchain, selected) => {
        launches.push([...selected]);
        return answer ?? { ...observed(), stdout: selected.map(file => `ok - reads ${file}\n# file ${file} 0.01 1`).join("\n") };
      };
      const result = await runTest({ files, fresh, item: item.ref, reason: "Check the two readers" },
        { projectRoot: root, config, items: async () => [item], run, record: records });
      assert.equal(result.refusal, null, result.refusal?.message);
      assert.equal(result.gate, false, "a named run cannot grant approvals");
      return result;
    };
    const evidence = () => targetedEvidence({ item, projectRoot: root, plan, record: records, config });
    await body({ root, check, evidence, launches, test });
  }, {
    [milestoneDir + "/SPEC.md"]: readersSpec,
    [readerA]: "import '../src/a.mjs';\n", [readerB]: "import '../src/b.mjs';\n",
    "test/other.test.mjs": "", "src/b.mjs": "export const b = 2;\n",
    "test/fixtures/shared.json": "{}", "scripts/test.mjs": "// fixture runner\n",
  });
}

// Writes the plan `aof work assess` would hold for the milestone's current contract.
async function writeCurrentPlan(item, config) {
  const { planDelivery } = await import("../../packages/work/src/delivery-transition.mjs");
  const { defaultPlan } = await import("@aof/contracts/work-plan");
  const { writePlan } = await import("@aof/work/plan-store");
  const at = "2026-12-20T15:00:00.000Z";
  const { record } = await planDelivery(item, null, { config, readRuns: async () => [], at });
  const plan = defaultPlan({ item: item.ref, type: item.type, at, attempts: 3, delivery: record.delivery });
  await writePlan(item.dir, { ...plan, assessed: { ...plan.assessed, ...record } });
}

async function preflightFixture(root, mixed) {
  const item = { type: "milestone", ref: "17", dir: path.join(root, milestoneDir), status: "in-review" };
  const parent = await git(root, ["rev-parse", "HEAD"]);
  await mkdir(item.dir, { recursive: true });
  await writeFile(path.join(item.dir, "SPEC.md"), readersSpec.split("Regression:")[0]);
  if (mixed) {
    await writeFile(path.join(root, "package.json"), "{}");
    await writeCurrentPlan(item, {});
  }
  await git(root, ["add", "-A"]);
  await git(root, [...COMMIT, mixed ? "ship code with the SPEC" : "record only the SPEC"]);
  const config = { work: { regressionPreflight: true, test: { command: "node", args: ["scripts/test.mjs"],
    selection: { required: [readerA] }, selectArgs: ["{file}"], roots: ["test"], report: { format: "tap" }, deadlineMs: 900_000 } } };
  return { item, parent, config };
}

export const testRunRecordTests = [
  {
    name: "239/04 · named batches keep all red suites visible after long diagnostics and repeated case names",
    run() {
      const failures = [
        { case: "viewer", file: readerA, message: "first diagnostic" },
        { case: "viewer", file: readerB, message: "line\n".repeat(200) + "last diagnostic" },
        { case: "unmapped" },
      ];
      const log = rendered({ form: "named", selected: WHOLE, exit: 1,
        report: { failures, cases: failures.map(f => ({ status: "failed", name: f.case })) } });
      assert.ok(log.includes("first diagnostic") && log.includes("last diagnostic"));
      const tail = log.split("\n").slice(-3).join("\n");
      for (const value of [readerA, readerB, "unmapped", "report.failures"]) assert.ok(tail.includes(value), tail);
    },
  },
  {
    name: "239/04 · an isolated SPEC addition preserves bounded selection for a first gate",
    run: () => withRepo(async root => {
      const { item, config } = await preflightFixture(root, false);
      const preview = await runTest({ item: item.ref, suggest: true }, { projectRoot: root, config, record: records,
        items: async () => [item] });
      assert.equal(preview.suggestion.base, await git(root, ["rev-parse", "HEAD"]));
      assert.deepEqual(preview.reconciliation.due, [readerA]);
    }, { "scripts/test.mjs": "// runner\n" }),
  },
  {
    name: "239/04 · a mixed SPEC commit covers dependencies, and a recall stops a stale preflight batch",
    run: () => withRepo(async root => {
      const { item, parent, config } = await preflightFixture(root, true);
      let runs = 0;
      const test = input => runTest({ item: item.ref, ...input }, { projectRoot: root, config, record: records,
        items: async () => [item], run: async () => { runs++; return observed(); } });
      const suggest = () => test({ suggest: true });
      const preview = await suggest();
      assert.equal(preview.refusal, null, preview.refusal?.message);
      assert.equal(preview.suggestion.base, parent);
      assert.ok(preview.suggestion.changed.includes("package.json"));
      assert.deepEqual(preview.reconciliation.due, WHOLE);
      assert.deepEqual((await test({ suggest: true, base: "HEAD" })).reconciliation.due, [readerA]);
      const pin = preview.reconciliation.content;
      const batch = file => test(testCommand.cli.argv([file], { item: item.ref, reason: "preflight", expectContent: pin }));
      assert.equal((await batch(readerA)).recorded.verifiedCount, 1);
      await assert.rejects(_aofApplication.work.commandTools.regressionGate.runRegressionGate({ ref: item.ref }, {
        projectRoot: root, config, record: records, resolve: async () => item,
        launch: async () => assert.fail("missing reader must hold the gate"),
      }), error => error.code === "regression-gate-preflight" && error.detail.due.join() === readerB);
      await writeFile(path.join(item.dir, "FEEDBACK.ndjson"), '{"kind":"recall"}\n');
      const stopped = await batch(readerB);
      assert.equal(stopped.refusal?.code, "test-content-changed");
      assert.equal(runs, 1);
      assert.deepEqual((await suggest()).reconciliation.due, WHOLE);
      const { appendRegressionRow } = await import("../../packages/work/src/regression-record.mjs");
      const green = await git(root, ["rev-parse", "HEAD"]);
      await writeFile(path.join(item.dir, "REGRESSION.md"), appendRegressionRow(null, {
        commit: green, instant: "2026-12-20T15:00:00.000Z", scope: "all", result: "green", detail: "sharded" }));
      assert.equal((await suggest()).suggestion.base, green);
    }, { "scripts/test.mjs": "// runner\n" }),
  },
  {
    name: "231/00 and 239 · a broad suggestion requires current item evidence before a counted full launch",
    run: () => withRepo(async root => {
      const item = { type: "milestone", ref: "17", dir: path.join(root, milestoneDir), status: "in-review" };
      const config = { work: { regressionPreflight: true, test: { command: "node", args: ["scripts/test.mjs"],
        selectArgs: ["{file}"], roots: ["test"], report: { format: "tap" }, deadlineMs: 900_000 } } };
      const record = records;
      let launches = 0;
      await writeCurrentPlan(item, config);
      await git(root, ["add", "-A"]);
      await git(root, [...COMMIT, "assess"]);
      const gate = () => _aofApplication.work.commandTools.regressionGate.runRegressionGate({ ref: item.ref }, {
        projectRoot: root, config, record, resolve: async () => item,
        launch: async () => { launches++; return observed(); },
      });
      const test = (input, answer) => runTest(input, { projectRoot: root, config, record,
        items: async () => [item], run: async () => answer ?? observed() });
      const run = (file, answer) => test({ files: [file], item: item.ref, fresh: true, reason: "preflight" }, answer);
      const held = async due => {
        await assert.rejects(gate, error => {
          assert.equal(error.code, "regression-gate-preflight", error.message);
          assert.deepEqual(error.detail.due, due);
          return true;
        });
        assert.equal(launches, 0);
        assert.equal(existsSync(path.join(item.dir, "REGRESSION.md")), false);
      };
      const preview = await test({ suggest: true, item: item.ref });
      assert.equal(preview.suggestion.base, null, "the root commit has no safe comparison parent");
      assert.deepEqual(preview.reconciliation.due, WHOLE);
      await held(WHOLE);
      await run(readerA);
      await held([readerB]);
      await run(readerB, observed({ exitCode: 1, failing: [["b", "broken"]] }));
      await held([readerB]);
      await run(readerB);
      config.work.test.deadlineMs++;
      await held(WHOLE);
      config.work.test.deadlineMs--;
      await writeFile(path.join(root, "src/a.mjs"), "export const a = 42;\n");
      await git(root, ["add", "-A"]);
      await git(root, [...COMMIT, "change inputs"]);
      await held(WHOLE);
      const batch = { files: WHOLE, item: item.ref, reason: "all due suites" };
      await test(batch, observed());
      await held(WHOLE);
      const pass = await test(batch, { ...observed(), stdout: WHOLE.map(file =>
        "ok - " + file + "\n# file " + file + " 0.01 1").join("\n") });
      assert.equal(pass.recorded.verifiedCount, 2);
      assert.equal((await gate()).result, "green");
      assert.equal(launches, 1);
    }, { [milestoneDir + "/SPEC.md"]: readersSpec.split("Regression:")[0] + "Regression: full\n",
      "scripts/test.mjs": "// runner\n" }),
  },
  {
    name: "239/04 · a full gate is held, with nothing launched or recorded, until the milestone's plan is current",
    run: () => withRepo(async root => {
      const { item, config } = await preflightFixture(root, false);
      let launches = 0;
      const commit = async () => { await git(root, ["add", "-A"]); await git(root, [...COMMIT, "record"]); };
      const assess = async () => { await writeCurrentPlan(item, config); await commit(); };
      const gate = () => _aofApplication.work.commandTools.regressionGate.runRegressionGate({ ref: item.ref }, {
        projectRoot: root, config, record: records, resolve: async () => item, runs: async () => [],
        launch: async () => { launches++; return observed(); },
      });
      const held = async (code, message) => {
        await assert.rejects(gate, error => {
          assert.equal(error.code, code, error.message);
          assert.match(error.message, message);
          return true;
        });
        assert.equal(launches, 0);
        assert.equal(existsSync(path.join(item.dir, "REGRESSION.md")), false);
      };
      await held("regression-gate-plan-stale", /has no plan.*aof work assess 17/u);
      await assess();
      await held("regression-gate-preflight", /suggested suites/u);
      await writeFile(path.join(item.dir, "ARCHITECTURE.md"), "## ADR-001 · One\n");
      await commit();
      await held("regression-gate-plan-stale", /earlier delivery contract.*aof work assess 17/u);
      await assess();
      for (const file of WHOLE) {
        await runTest({ files: [file], item: item.ref, reason: "preflight" }, { projectRoot: root, config, record: records,
          items: async () => [item], run: async () => observed() });
      }
      assert.equal((await gate()).result, "green");
      assert.equal(launches, 1);
    }, { "scripts/test.mjs": "// runner\n" }),
  },
  {
    name: "239/04 E1 · one changed reader runs, the other retains its receipt and acceptance waits",
    run: () => withReaders(async ({ root, check, evidence, launches }) => {
      const initial = await check();
      assert.equal(initial.exit, 0);
      const again = await check();
      assert.equal(again.launched, false);
      assert.deepEqual(again.selected, []);
      assert.deepEqual(again.reconciliation.due, []);
      assert.equal((await storedRecords(root)).length, 1, "no synthetic pass on reuse");
      await writeFile(path.join(root, "src/a.mjs"), "export const a = 42;\n");
      await assert.rejects(evidence, e => e.code === "targeted-evidence-required" && e.message.includes(readerA));
      const next = await check();
      assert.deepEqual(launches, [WHOLE, [readerA]]);
      assert.deepEqual(next.selected, [readerA]);
      assert.deepEqual(next.reconciliation.due, [readerA]);
      const { retained, invalid, content } = next.reconciliation;
      assert.deepEqual(retained.map(row => [row.suite, row.id]), [[readerB, initial.recorded.id]]);
      assert.ok(retained[0].source);
      assert.ok(invalid.some(row => row.suite === readerA && row.reason));
      assert.notEqual(content, again.reconciliation.content);
      const detail = await evidence();
      for (const value of [content, initial.recorded.id, next.recorded.id]) assert.ok(detail.includes(value), detail);
      assert.equal(await readFile(path.join(root, milestoneDir, "SPEC.md"), "utf8"), readersSpec);
    }),
  },
  {
    name: "239/04 E2 · shared, unknown, runner, policy and environment changes invalidate earlier passes",
    run: () => withReaders(async ({ root, test, check, launches }) => {
      await check();
      const before = process.env.AOF_TEST_FLAVOUR;
      try {
        for (const [reason, change] of [
          ["shared fixture", () => writeFile(path.join(root, "test/fixtures/shared.json"), "[]")],
          ["unmapped input", () => writeFile(path.join(root, "src/unknown.mjs"), "export default 1;")],
          ["runner", () => writeFile(path.join(root, "scripts/test.mjs"), "// runner v2\n")],
          ["policy", () => { test.selection = { required: [readerB] }; }],
          ["environment", () => { process.env.AOF_TEST_FLAVOUR = before === "new" ? "other" : "new"; }],
        ]) {
          await change();
          const out = await check();
          assert.deepEqual(out.reconciliation.due, WHOLE, reason);
          assert.deepEqual(out.reconciliation.retained, [], reason);
          assert.deepEqual(out.reconciliation.invalid.map(row => row.suite).sort(), WHOLE, reason);
          assert.ok(out.reconciliation.invalid.every(row => row.reason), reason);
        }
        assert.deepEqual(launches, Array(6).fill(WHOLE));
      } finally {
        if (before === undefined) delete process.env.AOF_TEST_FLAVOUR;
        else process.env.AOF_TEST_FLAVOUR = before;
      }
    }),
  },
  {
    name: "239/04 E2 · a fresh failure, interruption or skip supersedes a green on the same snapshot",
    run: () => withReaders(async ({ check, evidence, launches }) => {
      await check();
      for (const answer of [
        observed({ passing: [], failing: [["reads a", "wrong value"]] }),
        observed({ passing: [], outcome: "deadline-expired" }),
        observed({ passing: ["reads a # SKIP needs data"] }),
      ]) {
        const fresh = await check({ files: [readerA], fresh: true, answer });
        assert.equal(fresh.launched, true);
        await assert.rejects(evidence, e => e.code === "targeted-evidence-required" && e.message.includes(readerA));
        const retry = await check();
        assert.deepEqual(retry.selected, [readerA]);
        assert.deepEqual(retry.reconciliation.retained.map(row => row.suite), [readerB]);
        assert.deepEqual(launches.slice(-2), [[readerA], [readerA]]);
      }
    }),
  },
  {
    name: "239/04 E2 · without a complete boundary only the exact snapshot can be reused",
    run: () => withReaders(async ({ root, check, launches }) => {
      await check();
      assert.equal((await check()).launched, false);
      await writeFile(path.join(root, "src/a.mjs"), "export const a = 42;\n");
      assert.deepEqual((await check()).selected, WHOLE);
      assert.deepEqual(launches, [WHOLE, WHOLE]);
    }, { mapped: false }),
  },
  // ── tasks/00 · every run leaves one record keyed to its content ────────────────────────────
  {
    name: "190/00 E1 · a launched run writes one record naming its content",
    run: async () => withRepo(async (root) => {
      const runner = counting();
      const out = await runTest({ files: ["test/a.test.mjs"], reason: "probe" }, deps(root, { run: runner.run }));
      assert.equal(runner.launches.length, 1);
      const stored = await storedRecords(root);
      assert.equal(stored.length, 1, "exactly one record is added");
      const [record] = stored;
      assert.equal(record.key, await independentKey(root), "keyed to the working tree with untracked files added");
      assert.equal(record.environment.platform, process.platform);
      assert.equal(record.environment.arch, process.arch);
      assert.equal(record.environment.node, Number(process.versions.node.split(".")[0]));
      assert.equal(record.scope, "named");
      assert.equal(record.mode, "named");
      assert.deepEqual(record.selected, ["test/a.test.mjs"]);
      assert.equal(record.result, "green");
      assert.equal(record.exit, 0);
      assert.equal(out.recorded.id, record.id);
    }),
  },
  {
    name: "190/00 [outline] the key follows the content and nothing else (6 rows)",
    run: async () => {
      const rows = [
        { change: "nothing changes", act: async () => {}, same: true },
        { change: "E2 one tracked file's content changes", act: async (root) => writeFile(path.join(root, "src/a.mjs"), "export const a = 2;\n"), same: false },
        { change: "E3 a new untracked file is created", act: async (root) => writeFile(path.join(root, "notes.mjs"), "x\n"), same: false },
        { change: "a new file matching .gitignore is created", act: async (root) => writeFile(path.join(root, "build.log"), "x\n"), same: true },
        { change: "a file under wiki/work/ changes", act: async (root) => writeFile(path.join(root, "wiki/work/NOTE.md"), "two\n"), same: false },
      ];
      for (const row of rows) {
        await withRepo(async (root) => {
          const before = await records.treeKey({ projectRoot: root });
          await row.act(root);
          const after = await records.treeKey({ projectRoot: root });
          assert.equal(before.ok && after.ok, true);
          if (row.same) assert.equal(after.key, before.key, `${row.change}: the key is K`);
          else assert.notEqual(after.key, before.key, `${row.change}: the key differs from K`);
        });
      }
      await withRepo(async (root) => {
        await writeFile(path.join(root, "src/a.mjs"), "export const a = 3;\n");
        const unstaged = await records.treeKey({ projectRoot: root });
        await git(root, ["add", "src/a.mjs"]);
        const staged = await records.treeKey({ projectRoot: root });
        assert.equal(staged.key, unstaged.key, "the same change staged with git add keys the same as unstaged");
      });
    },
  },
  {
    name: "190/00 computing the key leaves the operator's index untouched",
    run: async () => withRepo(async (root) => {
      await writeFile(path.join(root, "src/a.mjs"), "export const a = 4;\n");
      await git(root, ["add", "src/a.mjs"]);
      await writeFile(path.join(root, "wiki/work/NOTE.md"), "unstaged\n");
      const cachedBefore = await git(root, ["diff", "--cached", "--name-only"]);
      const gitDir = path.join(root, ".git");
      const entriesBefore = (await readdir(gitDir)).sort();
      const keyed = await records.treeKey({ projectRoot: root });
      assert.equal(keyed.ok, true);
      assert.equal(await git(root, ["diff", "--cached", "--name-only"]), cachedBefore, "the staged set is what it was");
      assert.equal(cachedBefore, "src/a.mjs");
      assert.deepEqual((await readdir(gitDir)).sort(), entriesBefore, "no throwaway index is left in the git directory");
    }),
  },
  {
    name: "190/00 a project outside git runs and records nothing",
    run: async () => {
      const root = await mkdtemp(path.join(await realpath(os.tmpdir()), "aof-190-00-nogit-"));
      try {
        const runner = counting();
        const out = await runTest({ files: ["test/a.test.mjs"], reason: "probe" }, deps(root, { run: runner.run }));
        assert.equal(runner.launches.length, 1, "the runner is launched");
        assert.equal(out.recorded, null, "no record is written");
        assert.equal(out.notRecorded, "no git");
        assert.match(summary(out), /not recorded: no git/u);
        assert.equal(existsSync(path.join(root, ".git")), false);
      } finally {
        await rm(root, { recursive: true, force: true });
      }
    },
  },
  {
    name: "190/00 [outline] the record names the result of the run it records (4 rows)",
    run: async () => {
      const rows = [
        { how: "with exit 0 and no failing case", output: observed(), result: "green" },
        { how: "with a failing case", output: observed({ failing: [["a refuses", "AssertionError: no"]] }), result: "red" },
        { how: "with exit 1 and no failing case enumerated", output: observed({ exitCode: 1 }), result: "red" },
        { how: "at the toolchain deadline", output: observed({ outcome: "deadline-expired" }), result: "not-finished" },
      ];
      for (const row of rows) {
        await withRepo(async (root) => {
          await runTest({ files: ["test/a.test.mjs"], reason: "probe" }, deps(root, { run: counting(row.output).run }));
          const [record] = await storedRecords(root);
          assert.equal(record?.result, row.result, row.how);
        });
      }
    },
  },
  {
    name: "239/04 · preflight retains one receipt for each of 204 suites",
    run: async () => withRepo(async root => {
      const ledger = await ledgerOf(root);
      const files = Array.from({ length: 204 }, (_, i) => "test/reader" + i + ".test.mjs");
      for (const file of files) {
        await records.writeRecord(ledger, {
          item: "17", source: "test", scope: "named", selected: [file], outcome: "exited", exit: 0,
        }, { reserve: files.length });
      }
      const history = await records.itemHistory(ledger, "17");
      assert.deepEqual(history.flatMap(row => row.selected).sort(), files.sort());
    }),
  },
  {
    name: "190/00 the store keeps the newest 200 records",
    run: async () => withRepo(async (root) => {
      const ledger = await ledgerOf(root);
      const base = Date.parse("2026-11-09T00:00:00.000Z");
      const fields = { scope: "named", selected: ["test/a.test.mjs"], outcome: "exited", exit: 0 };
      for (let index = 0; index < 200; index += 1) {
        await records.writeRecord(ledger, fields, { now: () => new Date(base + index * 1000) });
      }
      const store = await storeOf(root);
      const names = async () => (await readdir(store)).filter((name) => name.endsWith(".json")).sort();
      const before = await names();
      assert.equal(before.length, 200);
      await records.writeRecord(ledger, fields, { now: () => new Date(base + 500_000) });
      const after = await names();
      assert.equal(after.length, 200, "the store holds 200 records");
      assert.equal(after.includes(before[0]), false, "the oldest record is the one that was removed");
      assert.deepEqual(after.slice(0, 199), before.slice(1));
    }),
  },

  // ── tasks/01 · a repeat on the same content is answered from its record ────────────────────
  {
    name: "190/00 E1 · the same question on the same content launches nothing",
    run: async () => withRepo(async (root) => {
      const first = counting();
      const made = await runTest(NAMED_INPUT, deps(root, { run: first.run }));
      assert.equal(first.launches.length, 1);
      const repeat = counting();
      const out = await runTest(NAMED_INPUT, deps(root, { run: repeat.run }));
      assert.equal(repeat.launches.length, 0, "the runner is launched 0 times");
      assert.equal(out.launched, false);
      assert.deepEqual({ id: out.reused.id, instant: out.reused.instant }, { id: made.recorded.id, instant: made.recorded.instant });
      assert.equal(summary(out).includes(`answered from the run of ${made.recorded.instant} (tree ${made.recorded.key.slice(0, 7)})`), true, summary(out));
      const json = testCommand.cli.json(out);
      assert.equal(json.reused.id, made.recorded.id);
      assert.equal(json.launched, false);
      assert.equal(out.exit, 0);
    }),
  },
  {
    name: "190/00 E4 · a record from another platform does not answer",
    run: async () => withRepo(async (root) => {
      const here = records.currentEnvironment();
      await plant(root, { environment: { ...here, platform: here.platform === "win32" ? "darwin" : "win32" } });
      const runner = counting();
      await runTest({ files: ["test/a.test.mjs"], reason: "probe" }, deps(root, { run: runner.run }));
      assert.equal(runner.launches.length, 1, "the runner is launched once");
    }),
  },
  {
    name: "190/00 [outline] which records answer which questions (7 rows)",
    run: async () => {
      const A = "test/a.test.mjs";
      const B = "test/b.test.mjs";
      const rows = [
        { example: "E7", result: "green", scope: "all", recorded: "all", asked: [A], launches: 0 },
        { result: "green", recorded: [A, B], asked: [A], launches: 0 },
        { result: "green", recorded: [A], asked: [A, B], launches: 1 },
        { result: "green", scope: "all", recorded: "all", widened: [{ file: "x.mjs", reason: "not-in-graph" }], asked: [A], launches: 0 },
        { example: "E5", result: "red", recorded: [A, B], asked: [A, B], launches: 0 },
        { example: "E6", result: "red", recorded: [A, B], asked: [A], launches: 1 },
        { example: "E8", result: "not-finished", recorded: [A], asked: [A], launches: 1 },
      ];
      for (const row of rows) {
        await withRepo(async (root) => {
          await plant(root, { result: row.result, scope: row.scope ?? "named", selected: row.recorded, widened: row.widened ?? [] });
          const runner = counting();
          await runTest({ files: row.asked, reason: "probe" }, deps(root, { run: runner.run }));
          assert.equal(runner.launches.length, row.launches, `${row.example ?? ""} ${row.result} ${JSON.stringify(row.recorded)} asked ${JSON.stringify(row.asked)}`);
        });
      }
    },
  },
  {
    name: "190/00 E5 · an answered red is the recorded red",
    run: async () => withRepo(async (root) => {
      const files = ["test/a.test.mjs", "test/b.test.mjs"];
      await plant(root, { result: "red", selected: files, failures: [{ case: "b refuses x", message: "AssertionError: x was refused" }] });
      const runner = counting();
      const out = await runTest({ files, reason: "probe" }, deps(root, { run: runner.run }));
      assert.equal(runner.launches.length, 0);
      const text = testCommand.cli.render(out);
      assert.match(text, /^not ok - b refuses x$/mu);
      assert.match(text, /AssertionError: x was refused/u);
      assert.equal(testCommand.cli.exit(out), 1);
    }),
  },
  {
    name: "190/00 an answer carries the selection's own gate flag",
    run: async () => withRepo(async (root) => {
      await plant(root, { scope: "all", selected: "all", gate: true });
      const runner = counting();
      const out = await runTest(NAMED_INPUT, deps(root, { run: runner.run }));
      assert.equal(runner.launches.length, 0, "answered from the whole run");
      assert.equal(out.gate, false, "the answer's gate is the proper subset's own");
      assert.match(summary(out), /may not stand as a verdict/u);
    }),
  },
  {
    name: "190/00 E11 · --fresh runs and says so",
    run: async () => withRepo(async (root) => {
      await plant(root, { selected: ["test/a.test.mjs"] });
      const runner = counting();
      const out = await runTest({ files: ["test/a.test.mjs"], reason: "probe", fresh: true }, deps(root, { run: runner.run }));
      assert.equal(runner.launches.length, 1, "the runner is launched once");
      const fresh = (await storedRecords(root)).find((record) => record.id === out.recorded.id);
      assert.equal(fresh.fresh, true, "the new record carries fresh: true");
      assert.match(summary(out), /fresh run/u);
      assert.equal(testCommand.cli.argv([], { fresh: true }).fresh, true, "the flag reaches the input");
    }),
  },

  // ── tasks/02 · callers asking together make one run ────────────────────────────────────────
  {
    name: "190/00 E9 · three callers, one runner",
    run: async () => withRepo(async (root) => {
      const runner = gated();
      const calls = [0, 1, 2].map(() => runTest(NAMED_INPUT, deps(root, { run: runner.run, record: fastRecords() })));
      await waitUntil(() => runner.launches.length >= 1, "the first runner starts");
      await new Promise((resolve) => setTimeout(resolve, 150));
      runner.release();
      const results = await Promise.all(calls);
      assert.equal(runner.launches.length, 1, "the runner was launched once");
      const ran = results.filter((out) => out.launched);
      const answered = results.filter((out) => out.reused != null);
      assert.equal(ran.length, 1);
      assert.equal(answered.length, 2);
      for (const out of answered) assert.equal(out.reused.id, ran[0].recorded.id, "reused names the third's record");
      assert.deepEqual(results.map((out) => out.exit), [0, 0, 0]);
    }),
  },
  {
    name: "190/00 a caller whose question the in-flight run would not answer does not wait",
    run: async () => withRepo(async (root) => {
      const runner = gated();
      const first = runTest({ files: ["test/a.test.mjs"], reason: "probe" }, deps(root, { run: runner.run, record: fastRecords() }));
      await waitUntil(() => runner.launches.length === 1, "the first runner starts");
      const second = runTest({ files: ["test/a.test.mjs", "test/b.test.mjs"], reason: "probe" }, deps(root, { run: runner.run, record: fastRecords() }));
      await waitUntil(() => runner.launches.length === 2, "a second runner starts while the first is held");
      runner.release();
      await Promise.all([first, second]);
    }),
  },
  {
    name: "190/00 [outline] a lock nobody will release is reclaimed, never trusted (2 rows)",
    run: async () => {
      const deadlineMs = 60_000;
      const rows = [
        { example: "E10", owner: "process id names no running process", plant: { pid: 2_147_483_000, now: () => new Date() } },
        { owner: "start instant is older than the toolchain's deadlineMs", plant: { pid: process.pid, now: () => new Date(Date.now() - deadlineMs - 1000) } },
      ];
      for (const row of rows) {
        await withRepo(async (root) => {
          const ledger = await ledgerOf(root);
          const planted = await records.tryLock(ledger, ["test/a.test.mjs"], row.plant);
          assert.equal(planted.ok, true);
          const runner = counting();
          const out = await runTest({ files: ["test/a.test.mjs"], reason: "probe" }, deps(root, {
            run: runner.run,
            resolveToolchain: toolchainOf(deadlineMs),
            record: fastRecords({ isAlive: (pid) => pid === process.pid }),
          }));
          assert.equal(runner.launches.length, 1, `${row.owner}: the runner is launched once`);
          assert.equal(out.reused, null);
          assert.match(summary(out), /reclaimed a stale lock/u);
        });
      }
    },
  },
  {
    name: "190/00 a waiter that outlives the deadline runs the suite itself",
    run: async () => withRepo(async (root) => {
      const deadlineMs = 300;
      const held = gated();
      const first = runTest({ files: ["test/a.test.mjs"], reason: "probe" }, deps(root, { run: held.run, resolveToolchain: toolchainOf(deadlineMs), record: fastRecords() }));
      await waitUntil(() => held.launches.length === 1, "the first runner starts");
      const own = counting();
      const second = await runTest({ files: ["test/a.test.mjs"], reason: "probe" }, deps(root, { run: own.run, resolveToolchain: toolchainOf(deadlineMs), record: fastRecords() }));
      assert.equal(own.launches.length, 1, "the second caller launches the runner itself");
      assert.equal(second.reused, null, "the second result is its own run");
      held.release();
      const firstOut = await first;
      assert.equal(firstOut.reused, null, "the first result is its own run");
      assert.equal(firstOut.launched && second.launched, true);
    }),
  },
  {
    name: "210/02 E3 E4 · metadata and legacy records round trip through the store",
    run: async () => withRepo(async (root) => {
      const ledger = await ledgerOf(root);
      const fields = { scope: "named", selected: WHOLE, outcome: "exited", exit: 1,
        reason: "record.mjs changed", mode: "named", round: 0,
        failures: [{ case: "b", message: "broken", file: WHOLE[1] }] };
      const first = await records.writeRecord(ledger, fields);
      const read = await records.findAnswer(ledger, WHOLE);
      assert.equal(read.reason, fields.reason);
      assert.equal(read.mode, "named");
      assert.equal(read.round, 0);
      assert.equal(read.worktree, await git(root, ["rev-parse", "--absolute-git-dir"]));
      const next = await records.writeRecord(ledger, { ...fields, mode: "failed", parent: first.id, round: 1 });
      assert.equal((await records.findAnswer(ledger, WHOLE)).parent, first.id);
      assert.equal((await records.findAnswer(ledger, WHOLE)).round, 1);
      const legacy = JSON.parse(JSON.stringify(next));
      for (const key of ["reason", "mode", "worktree", "parent", "round"]) delete legacy[key];
      delete legacy.failures[0].file;
      await writeFile(path.join(ledger.store, `${next.id}.json`), JSON.stringify(legacy));
      const old = await records.findAnswer(ledger, WHOLE);
      for (const key of ["reason", "mode", "worktree", "parent", "round"]) assert.equal(old[key], null);
      assert.equal(old.failures[0].file, null);
    }),
  },
  {
    name: "210/02 E5 · newest red is per worktree and environment across content keys",
    run: async () => withRepo(async (root) => {
      const other = `${root}-other`;
      await git(root, ["worktree", "add", "--detach", other]);
      try {
        const a = await ledgerOf(root);
        const b = await ledgerOf(other);
        assert.notEqual(a.worktree, b.worktree);
        assert.equal(a.store, b.store);
        const fields = { scope: "named", selected: WHOLE, outcome: "exited", exit: 1 };
        const at = (hour) => ({ now: () => new Date(`2026-11-27T${hour}:00:00.000Z`) });
        const bRed = await records.writeRecord(b, fields, at("09"));
        const aRed = await records.writeRecord(a, fields, at("10"));
        await records.writeRecord(a, { ...fields, exit: 0 }, at("11"));
        await records.writeRecord({ ...a, environment: { ...a.environment, node: a.environment.node + 1 } }, fields, at("12"));
        await records.writeRecord(a, { ...fields, outcome: "deadline-expired", exit: null }, at("13"));
        assert.equal((await records.findNewestRed(b)).id, bRed.id);
        assert.equal((await records.findNewestRed(a)).id, aRed.id);
        await writeFile(path.join(root, "src/a.mjs"), "changed\n");
        assert.equal((await records.findNewestRed(await ledgerOf(root))).id, aRed.id);
        assert.equal(await records.findNewestRed({ ...a, worktree: "unknown" }), null);
        assert.equal(await records.findNewestRed({ ...a, environment: { ...a.environment, node: 9999 } }), null);
        const aLaterRed = await records.writeRecord(a, fields, at("14"));
        assert.equal((await records.findNewestRed(a)).id, aLaterRed.id);
      } finally {
        await git(root, ["worktree", "remove", "--force", other]);
      }
    }),
  },
  {
    name: "210/02 newest red excludes unfinished and foreign-environment records alone",
    run: async () => withRepo(async (root) => {
      const ledger = await ledgerOf(root);
      await records.writeRecord(ledger, { scope: "named", selected: WHOLE, outcome: "deadline-expired", exit: null });
      assert.equal(await records.findNewestRed(ledger), null);
      await records.writeRecord({ ...ledger, environment: { ...ledger.environment, node: 999 } },
        { scope: "named", selected: WHOLE, outcome: "exited", exit: 1 });
      assert.equal(await records.findNewestRed(ledger), null);
    }),
  },
  ...[
    { name: "E6 covering red answers green subset", asked: ["a", "c"], result: "green", files: [] },
    { name: "E7 covering red answers red subset", asked: ["b"], result: "red", files: ["b"] },
    { name: "identical red", asked: ["a", "b", "c"], result: "red", files: ["b"] },
    { name: "outside coverage", asked: ["a", "d"], result: null },
    { name: "changed content", asked: ["b"], changed: true, result: null },
    { name: "E8 unknown failure", asked: ["a"], unattributed: true, result: null },
    { name: "legacy exit-only red", asked: ["a"], empty: true, result: null },
    { name: "unfinished", asked: ["a"], unfinished: true, result: null },
    { name: "green coverage", asked: ["a"], green: true, result: "green", files: [] },
  ].map((row) => ({
    name: `210/02 record subsets: ${row.name}`,
    run: async () => withRepo(async (root) => {
      const ledger = await ledgerOf(root);
      const original = await records.writeRecord(ledger, { scope: "named", selected: ["a", "b", "c"],
        outcome: row.unfinished ? "deadline-expired" : "exited", exit: row.green ? 0 : 1,
        failures: row.empty || row.unfinished || row.green ? [] : [{ case: "broken", message: "boom", file: row.unattributed ? null : "b" }] });
      const answer = await records.findAnswer({ ...ledger, key: row.changed ? "other" : ledger.key }, row.asked);
      assert.equal(answer?.result ?? null, row.result);
      if (row.result != null) {
        assert.equal(answer.id, original.id);
        assert.deepEqual(answer.failures.map((failure) => failure.file), row.files);
        assert.equal(answer.exit, row.result === "green" ? 0 : 1);
        assert.deepEqual((await records.recordsFor(ledger.store, ledger.key))[0].failures, original.failures, "answer never rewrites evidence");
      }
    }),
  })),

  // A skipped case is neither evidence nor a failure, as in grade.mjs's casesThatRan (F-54-00-2).
  ...[
    { name: "one file with a skip counts its passes", selected: [readerA], statuses: ["passed", "passed", "skipped"], count: 2 },
    { name: "several files with a skip in one are counted", selected: WHOLE, statuses: ["passed", "passed", "skipped"],
      files: [[readerA, 1], [readerB, 2]], count: 2 },
    { name: "an attribution that leaves out the skipped case counts nothing", selected: WHOLE, statuses: ["passed", "passed", "skipped"],
      files: [[readerA, 1], [readerB, 1]], count: 0 },
    { name: "a run of nothing but skips counts nothing", selected: [readerA], statuses: ["skipped", "skipped"], count: 0 },
    { name: "a failure beside a skip counts nothing", selected: [readerA], statuses: ["passed", "failed", "skipped"], count: 0 },
    { name: "a case without a status counts nothing", selected: [readerA], statuses: ["passed", null], count: 0 },
    { name: "no cases counts nothing", selected: [readerA], statuses: [], count: 0 },
  ].map((row) => ({
    name: `239/04 E3 · ${row.name}`,
    run: () => {
      const report = { cases: row.statuses.map((status, i) => ({ name: "case " + i, status })) };
      const observed = { stdout: (row.files ?? []).map(([file, n]) => `# file ${file} 0.01 ${n}`).join("\n") };
      assert.equal(verifiedCount({ selected: row.selected, report, observed, projectRoot: "/repo" }), row.count);
    },
  })),
  {
    name: "239/04 E3 · a green run with a deliberate skip satisfies the evidence and names the skip",
    run: () => withReaders(async ({ check, evidence }) => {
      const tap = file => ({ ...observed(), stdout: [`ok - reads ${file}`, `ok - screenshots of ${file} # SKIP opt-in lane`,
        `# file ${file} 0.01 2`].join("\n") });
      const a = await check({ files: [readerA], fresh: true, answer: tap(readerA) });
      assert.equal(a.recorded.verifiedCount, 1);
      assert.equal(a.recorded.skippedCount, 1);
      const both = await check({ files: [readerB], fresh: true, answer: tap(readerB) });
      assert.equal(both.recorded.verifiedCount, 1);
      const again = await check();
      assert.deepEqual(again.reconciliation.due, [], "a repeat finds nothing due");
      assert.deepEqual(again.reconciliation.retained.map(row => row.skipped), [1, 1]);
      assert.match(rendered(again), /# retained test\/a\.test\.mjs from local \S+ · 1 skipped/u);
      assert.match(await evidence(), /1 passes, 1 skipped in run/u);
    }),
  },
];
