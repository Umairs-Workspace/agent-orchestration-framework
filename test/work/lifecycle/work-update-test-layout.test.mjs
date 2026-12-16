import { defaultApplication as _aofApplication } from "aof/default-application";
// Traceability wiring for milestone 190 / story 04 task 01 — `aof work update` prints the
// test-layout warnings (190/ADR-008 §5, 190/04 Q1).
//
// Covers every @executable scenario in
//   tasks/01_work-update-prints-the-test-layout-warnings.feature
//
// THE FIXTURE is a scratch repo initialised by the shipped `work:init` (Claude only, the cheapest
// render), so every case runs `work:update` over a real install. Its
// config is then replaced by the case's, and its git index staged with the case's files. "runs" is
// the `work:update` command: its `run`, then its `--json` and text faces. `AOF_GLOBAL_HOME` is
// isolated by the runner.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const init = _aofApplication.getCommand("work:init");
const update = _aofApplication.getCommand("work:update");
const doctor = _aofApplication.getCommand("project:doctor");

// E20's pre-190 declaration: one root, no couplings, a gate with no resume templates.
const PRE_190 = Object.freeze({
  command: "node",
  args: ["scripts/test.mjs"],
  selectArgs: ["--only", "{file}"],
  roots: ["test"],
  deadlineMs: 60_000,
  report: { format: "tap" },
  gate: { args: ["scripts/test-sharded.mjs"], jobsArgs: ["--jobs", "{jobs}"] },
});

// E21's: the same, with every key the family reads declared, the work dir's coupling among them.
const COVERED = Object.freeze({
  ...PRE_190,
  instructions: "wiki/TESTING.md",
  roots: ["test", "packages/work/test"],
  suiteSuffixes: [".test.mjs", ".suite.mjs"],
  couplings: [{ paths: ["wiki/**"], suites: [], why: "no suite reads the work stream" }],
  gate: { ...PRE_190.gate, reportArgs: ["--report-json", "{report}"], filesArgs: ["--files", "{files}"] },
});

async function withRepo(test, run, runtimes = ["claude"]) {
  const repo = await mkdtemp(path.join(os.tmpdir(), "aof-190-04-update-"));
  try {
    await init.run({ targetDir: repo, runtimes });
    const configPath = path.join(repo, ".aof", "aof.config.json");
    const config = JSON.parse(await readFile(configPath, "utf8").catch(() => "{}"));
    const work = { ...(config.work ?? {}) };
    if (test === undefined) delete work.test;
    else work.test = test;
    await writeFile(configPath, `${JSON.stringify({ name: "p", resources: [], ...config, work }, null, 2)}\n`);
    // A suite and a work-stream record, so E21's work-dir coupling matches a tracked file.
    const file = "packages/work/test/a.suite.mjs";
    const record = "wiki/work/README.md";
    for (const tracked of [file, record, "wiki/TESTING.md"]) {
      await mkdir(path.join(repo, path.dirname(tracked)), { recursive: true });
      await writeFile(path.join(repo, tracked), "// fixture\n");
    }
    for (const args of [["init", "-q"], ["add", "--", file, record]]) {
      const result = spawnSync("git", args, { cwd: repo, encoding: "utf8" });
      assert.equal(result.status, 0, result.stderr);
    }
    await run(repo);
  } finally {
    await rm(repo, { recursive: true, force: true });
  }
}

async function updated(repo, { dryRun = false } = {}) {
  const result = await update.run({ targetDir: repo, ...(dryRun ? { dryRun } : {}) });
  return { result, json: update.cli.json(result), text: update.cli.render(result) };
}

const layoutLines = (text) => text.split("\n").filter((line) => /test-layout-|test-instructions/u.test(line));

// Every file under the repo with its size and modification time, to show a dry run wrote nothing.
async function snapshot(root) {
  const out = {};
  async function walk(dir) {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.name === ".git") continue;
      if (entry.isDirectory()) await walk(full);
      else {
        const info = await stat(full);
        out[path.relative(root, full)] = `${info.size}:${info.mtimeMs}`;
      }
    }
  }
  await walk(root);
  return out;
}

// Keep the historical pre-210 fixtures above intact. These newer examples
// exercise a currently supported map, without the retired couplings field.
const mapped = {
  command: "node", selectArgs: ["{file}"], selectProgramArgs: ["--test", "--test-reporter=tap"],
  args: ["--test", "packages/work/test/*.suite.mjs"], roots: ["packages/work/test"],
  suiteSuffixes: [".suite.mjs"], report: { format: "tap" }, deadlineMs: 5000, instructions: "wiki/TESTING.md",
};

export const workUpdateTestLayoutTests = [
  {
    name: "239/00 E1 · mapped TAP capabilities, prerequisites and explicit policy survive both runtime updates",
    async run() {
      for (const batch of [false, true]) {
        const test = batch
          ? { ...mapped, selectProgramArgs: ["run-selected.mjs"], gate: { ...COVERED.gate, allowTargeted: false } }
          : mapped;
        await withRepo(test, async repo => {
          const guide = path.join(repo, test.instructions);
          await writeFile(guide, [
            "# Testing", "Prerequisites: compile the web bundle",
            batch ? "Suite reporting: per-file-counts" : "Suite reporting: case-only",
            batch ? "Regression policy: full" : "Full regression is the default.",
          ].join("\n"));
          const { text, json } = await updated(repo);
          assert.deepEqual(json.testLayout, []);
          assert.match(json.testAdvice, batch ? /batch with verified per-file counts/u : /one suite per invocation/u);
          assert.match(json.testAdvice, batch ? /Resume is available/u : /Resume is unavailable/u);
          assert.match(json.testAdvice, /wiki\/TESTING\.md:2/u);
          assert.ok(text.includes(json.testAdvice));
          const after = JSON.parse(await readFile(path.join(repo, ".aof/aof.config.json"), "utf8"));
          assert.deepEqual(after.work.test, test);
          for (const file of [".claude/commands/aof/map-tests.md", ".agents/skills/aof-map-tests/SKILL.md"]) {
            const body = await readFile(path.join(repo, file), "utf8");
            assert.match(body, /Suite reporting: per-file-counts/u);
            assert.match(body, /Prerequisites:/u);
          }
        }, ["claude", "codex"]);
      }
    },
  },
  {
    name: "239/00 E2 · a full mandate stays local and visible on preview, update and rerun",
    async run() {
      for (const test of [mapped, { ...mapped, gate: COVERED.gate }]) {
        await withRepo(test, async repo => {
          const guide = path.join(repo, test.instructions);
          const prose = "Full regression is required for every milestone.\nCustom rules for this project.\n";
          await writeFile(guide, prose);
          const before = await snapshot(repo);
          const preview = await updated(repo, { dryRun: true });
          assert.deepEqual(await snapshot(repo), before);
          const apply = await updated(repo);
          const managedBytes = async () => {
            const files = [...apply.json.actions.map(row => row.path), ".aof/aof.lock.json", ".aof/aof.config.json", test.instructions];
            if (apply.json.runtimes.includes("codex")) files.push(".aof/aof.apply-journal.json");
            return Promise.all(files.map(file => readFile(path.join(repo, file), "utf8")));
          };
          const first = await managedBytes();
          const rerun = await updated(repo);
          assert.deepEqual(await managedBytes(), first);
          const report = await doctor.run({ target: repo });
          const warning = report.checks.find(row => row.id === "test-instructions");
          assert.equal(warning.severity, "warning");
          assert.match(warning.message, /work.test.gate.allowTargeted to false/u);
          for (const { json, text } of [preview, apply, rerun]) {
            assert.deepEqual(json.testLayout.map(x => x.message), [warning.message]);
            assert.ok(text.includes(warning.message));
          }
          assert.equal(await readFile(guide, "utf8"), prose);
          assert.ok(rerun.json.actions.every(action => action.action === "skip"));
        }, test.gate ? ["claude", "codex"] : ["claude"]);
      }
    },
  },
  {
    name: "190/04-01 E20 · a pre-190 declaration prints one line per warning, after the Updated ACD line",
    run: () => withRepo(PRE_190, async (repo) => {
      const { text } = await updated(repo);
      const lines = text.split("\n");
      const summary = lines.findIndex((line) => line.startsWith("Updated ACD:"));
      assert.ok(summary >= 0, text);
      const after = lines.slice(summary + 1).filter((line) => /test-layout-|test-instructions/u.test(line));
      assert.deepEqual(after.map((line) => line.match(/test-layout-[a-z]+|test-instructions/u)[0]), ["test-instructions", "test-layout-suites", "test-layout-resume"]);
      assert.deepEqual(layoutLines(text), after, "no test-layout line before the Updated ACD line");
      for (const line of after) assert.match(line, /\/aof:map-tests/u, line);
    }),
  },
  {
    name: "190/04-01 E21 · a declaration that covers the tree prints nothing",
    run: () => withRepo(COVERED, async (repo) => {
      const { text, json } = await updated(repo);
      assert.deepEqual(layoutLines(text), []);
      assert.deepEqual(json.testLayout, []);
    }),
  },
  {
    name: "190/04-01 E22 · the dry run prints the same lines and writes nothing",
    run: () => withRepo(PRE_190, async (repo) => {
      const before = await snapshot(repo);
      const dry = await updated(repo, { dryRun: true });
      assert.deepEqual(await snapshot(repo), before, "no file is written");
      const wet = await updated(repo);
      assert.equal(layoutLines(dry.text).length, 3);
      assert.deepEqual(layoutLines(dry.text), layoutLines(wet.text));
    }),
  },
  {
    name: "190/04-01 the update and the project doctor agree",
    run: () => withRepo(PRE_190, async (repo) => {
      const { json } = await updated(repo);
      const report = await doctor.run({ target: repo });
      const warnings = report.checks
        .filter((check) => (check.id.startsWith("test-layout-") || check.id === "test-instructions") && check.severity === "warning")
        .map(({ id, message }) => ({ id, message }));
      assert.equal(warnings.length, 3);
      assert.deepEqual(json.testLayout.map(({ id, message }) => ({ id, message })), warnings);
    }),
  },
  {
    name: "190/04-01 an undeclared test runner adds no line",
    run: () => withRepo(undefined, async (repo) => {
      const { text } = await updated(repo);
      assert.deepEqual(layoutLines(text), []);
    }),
  },
];
