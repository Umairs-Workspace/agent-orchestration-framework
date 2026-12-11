import { defaultApplication as _aofApplication } from "aof/default-application";
// Traceability wiring for milestone 228 / story 04 / task 01 —
// tasks/01_the-command-surface-follows-the-verdict.feature (@cli @work @planning @executable).
//
// THE VERDICT IS ONE FACT WITH TWO WITNESSES, and this suite is where they are made to agree
// (ADR-005 §2, 228/04 Q1). The observable witness is the command registry: `work:tune` is registered or
// it is not. The recorded witness is the story's `VERIFICATION.md`, whose "## Verdict: <branch>" heading
// names the branch the measurement chose. A build that applied one branch and recorded the other would
// leave the repository saying two things, so the two are asserted to name the same one.
//
// The branch measured and applied here is DELETE (0 commit-eligible proposals), so Rule R4 is the
// contract. Rule R3 (keep: the acceptor commits, verify reports tune's count) has no scenario in this
// file, and the leg that reads the verdict refuses a "keep" heading beside an unregistered command.
//
// What each test pins, by the scenario's id in its name:
//   E12  the old verbs get the ordinary unknown-command answer
//   E13  nothing still cites the deleted commands (records, prompts, suites, `loops validate`)
//   E14  the harness ruling ledger survives: a ruling recorded through the harness transitions is
//        written to its ledger as before
//   outline  every spelling of a deleted verb is unknown (3 rows)
//
// The CLI legs drive the REAL `aof` entry through a subprocess against a scratch workspace and an
// isolated global home, so a verb that were somehow still registered could touch neither this checkout
// nor the operator's `~/.aof`.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnCliSync } from "../support/cli-spawn.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const cliPath = path.join(repoRoot, "packages", "core", "bin", "aof.mjs");
const VERIFICATION = path.join(
  repoRoot,
  "wiki/work/228_milestone_work-execute-controls-run-in-the-loop/stories/04_story_tune-earns-its-place-or-goes/VERIFICATION.md",
);

// The two command ids and the module paths the delete removed. (This file names them: the sweeps below read the
// records, prompts and import specifiers, never this file's own text.)
const DELETED_COMMAND_IDS = Object.freeze([["work", "tune"].join(":"), ["work", "acceptor"].join(":")]);
const DELETED_MODULES = Object.freeze([
  "tune/corpus", "tune/distance", "tune/formation", "tune/proposal", "tune/provenance",
  "acceptor/admissibility", "acceptor/rule", "acceptor/source-units",
  "commands/tune", "commands/acceptor",
]);
const DELETED_BINDINGS = Object.freeze(["work-tune/corpus", "work-tune/proposal", "commands/tune", "commands/acceptor"]);

const verbs = Object.freeze({ tune: "tune", acceptor: "acceptor" });

// ── the recorded witness ────────────────────────────────────────────────────────────────────────────

async function recordedVerdict() {
  const text = await readFile(VERIFICATION, "utf8");
  const headings = [...text.matchAll(/^##\s+Verdict:\s*([A-Za-z-]+)\s*$/gmu)].map((match) => match[1].toLowerCase());
  assert.equal(headings.length, 1, `VERIFICATION.md carries exactly one "## Verdict: <branch>" heading (found ${headings.length})`);
  return headings[0];
}

// ── the observable witness ──────────────────────────────────────────────────────────────────────────

const registeredIds = () => new Set(_aofApplication.listCommands().map((command) => command.id));
const observedBranch = () => (registeredIds().has(DELETED_COMMAND_IDS[0]) ? "keep" : "delete");

// ── the CLI, against a scratch workspace ────────────────────────────────────────────────────────────

async function withScratch(body) {
  const root = await mkdtemp(path.join(os.tmpdir(), "aof-228-04-scratch-"));
  const globalHome = await mkdtemp(path.join(os.tmpdir(), "aof-228-04-home-"));
  try {
    await mkdir(path.join(root, ".aof"), { recursive: true });
    await mkdir(path.join(root, "wiki", "work"), { recursive: true });
    await writeFile(path.join(root, ".aof", "aof.config.json"), JSON.stringify({ name: "fixture", work: { dir: "./wiki/work" } }, null, 2), "utf8");
    return await body({ root, globalHome });
  } finally {
    await rm(root, { recursive: true, force: true });
    await rm(globalHome, { recursive: true, force: true });
  }
}

function runCli({ root, globalHome }, args) {
  const result = spawnCliSync(process.execPath, [cliPath, ...args], {
    cwd: root,
    encoding: "utf8",
    env: { ...process.env, AOF_GLOBAL_HOME: globalHome, NODE_NO_WARNINGS: "1" },
  });
  return { status: result.status, stdout: result.stdout ?? "", stderr: result.stderr ?? "" };
}

// The shape an unknown verb answers with, taken from a verb that never existed, so the deleted verbs are
// compared with the CLI's ordinary answer rather than with a string this file made up.
function unknownAnswerShape(scratch) {
  const control = runCli(scratch, ["work", "wibble"]);
  assert.equal(control.status, 1, `the control: an unknown work verb exits 1 (stderr: ${control.stderr.slice(0, 120)})`);
  assert.ok(control.stderr.startsWith('Unknown work command "wibble".'), "the control: stderr opens with the unknown-command report");
  assert.equal(control.stdout.trim(), "", "the control: stdout is empty");
  return control;
}

function assertUnknown(scratch, args, verb) {
  const control = unknownAnswerShape(scratch);
  const result = runCli(scratch, args);
  const spelled = `aof ${args.join(" ")}`;
  assert.equal(result.status, control.status, `${spelled}: exits as an unknown verb does`);
  assert.equal(result.stdout.trim(), "", `${spelled}: writes nothing to stdout`);
  assert.ok(result.stderr.startsWith(`Unknown work command "${verb}".`), `${spelled}: stderr opens with the unknown-command answer for "${verb}" (got ${JSON.stringify(result.stderr.slice(0, 100))})`);
  // The usage that follows is the same one every unknown verb gets — it lists neither deleted verb.
  assert.equal(result.stderr.replace(`"${verb}"`, '"wibble"'), control.stderr, `${spelled}: the rest of the answer is the ordinary one`);
  assert.ok(!/aof work (tune|acceptor)\b/u.test(result.stderr), `${spelled}: the usage it prints advertises neither deleted verb`);
}

// ── the sweeps E13 asks for ─────────────────────────────────────────────────────────────────────────

async function filesUnder(dir, keep) {
  const found = [];
  async function walk(current) {
    let entries;
    try {
      entries = await readdir(current, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      if (entry.name === "node_modules" || entry.name === ".git") continue;
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) await walk(full);
      else if (keep(full)) found.push(full);
    }
  }
  await walk(dir);
  return found;
}

async function citations(files) {
  const cited = [];
  for (const file of files) {
    const text = await readFile(file, "utf8");
    for (const id of DELETED_COMMAND_IDS) if (text.includes(id)) cited.push(`${path.relative(repoRoot, file)} cites ${id}`);
  }
  return cited;
}

const SPECIFIER = /(?:from\s*|import\s*\(\s*|import\s+)["']([^"']+)["']/gu;

// An import specifier that reaches a deleted module, by package export or by relative path. A relative specifier is
// resolved against the importing file first, so `../acceptor/rule.mjs` and `../../../packages/work/src/acceptor/rule.mjs`
// are one answer.
const DELETED_PATHS = Object.freeze([
  ...DELETED_MODULES.map((module) => `packages/work/src/${module}`),
  ...DELETED_BINDINGS.map((binding) => `packages/core/src/application/bindings/${binding}`),
]);

function reachesDeleted(specifier, fromFile = path.join(repoRoot, "test", "_")) {
  const bare = specifier.replace(/\.mjs$/u, "");
  if (DELETED_MODULES.some((module) => bare === `@aof/work/${module}`)) return true;
  if (!bare.startsWith(".")) return false;
  const resolved = path.relative(repoRoot, path.resolve(path.dirname(fromFile), bare)).split(path.sep).join("/");
  return DELETED_PATHS.includes(resolved);
}

// ── the suite ───────────────────────────────────────────────────────────────────────────────────────

export const tuneVerdictSurfaceTests = [
  {
    name: "228/04 task01 verdict: the verdict recorded in VERIFICATION.md names the branch the command surface shows",
    run: async () => {
      const recorded = await recordedVerdict();
      assert.ok(["keep", "delete"].includes(recorded), `the recorded verdict is one of the two branches (got "${recorded}")`);
      assert.equal(recorded, observedBranch(), `the recorded verdict ("${recorded}") agrees with whether work:tune is registered (${observedBranch()})`);
      // The branch this story applied. Rule R3's scenarios are not part of this build, so a keep verdict
      // is not accepted silently here: it has to be wired by a build that carries R3.
      assert.equal(recorded, "delete", "this build applies the delete branch (Rule R4); a keep verdict needs Rule R3's scenarios wired");
    },
  },
  {
    name: "228/04 task01 E12 · neither deleted command is registered, by id or by route",
    run: () => {
      const commands = _aofApplication.listCommands();
      for (const id of DELETED_COMMAND_IDS) {
        assert.equal(commands.some((command) => command.id === id), false, `${id} is not a registered command`);
        assert.equal(_aofApplication.hasCommand?.(id) ?? false, false, `${id} is not answered by the registry`);
      }
      const routes = commands.map((command) => (command.cli?.route ?? []).join(" "));
      assert.ok(!routes.includes("work tune") && !routes.includes("work acceptor"), "no registered command carries either route");
      // Non-vacuity: the sweep does see a registered work verb, and the sibling that is NOT the acceptor stays.
      assert.ok(routes.includes("work counters"), "work:counters (the watchers' measure, not the acceptor) is still registered");
    },
  },
  {
    name: "228/04 task01 E12 · `aof work tune` fails with the CLI's unknown-command answer for \"tune\"",
    run: () => withScratch((scratch) => assertUnknown(scratch, ["work", verbs.tune], verbs.tune)),
  },
  {
    name: "228/04 task01 E12 · `aof work acceptor` fails with the unknown-command answer for \"acceptor\"",
    run: () => withScratch((scratch) => assertUnknown(scratch, ["work", verbs.acceptor], verbs.acceptor)),
  },
  {
    name: "228/04 task01 outline · every spelling of a deleted verb is unknown (aof work tune --json)",
    run: () => withScratch((scratch) => assertUnknown(scratch, ["work", verbs.tune, "--json"], verbs.tune)),
  },
  {
    name: "228/04 task01 outline · every spelling of a deleted verb is unknown (aof work tune --help)",
    run: () => withScratch((scratch) => assertUnknown(scratch, ["work", verbs.tune, "--help"], verbs.tune)),
  },
  {
    name: "228/04 task01 outline · every spelling of a deleted verb is unknown (aof work acceptor --commit work.loop.reviewRounds)",
    // The scratch workspace has no loop registry and no ledger: were the verb still registered it would have
    // nothing to commit, and its `--commit` would still refuse. This checkout's config is never the cwd.
    run: () => withScratch((scratch) => assertUnknown(scratch, ["work", verbs.acceptor, "--commit", "work.loop.reviewRounds"], verbs.acceptor)),
  },
  {
    name: "228/04 task01 E13 · no registry record, bundle prompt (every `.md` under packages/acd/assets, v2 included) or installed copy cites a deleted command",
    run: async () => {
      const roots = [
        path.join(repoRoot, "packages", "acd", "assets"),
        path.join(repoRoot, ".aof", "controls"),
      ];
      let swept = 0;
      const cited = [];
      for (const root of roots) {
        const files = await filesUnder(root, (file) => file.endsWith(".md"));
        swept += files.length;
        cited.push(...(await citations(files)));
      }
      assert.ok(swept > 20, `the sweep read the shipped records and prompts (${swept} files)`);
      assert.deepEqual(cited, [], "nothing in the loop registry or the bundle's prompts cites a deleted command id");
      // The arbiter keeps its declaration of what is tunable and loses only the sentence about a proposer.
      const arbiter = await readFile(path.join(repoRoot, "packages", "acd", "assets", "controls", "speed-thoroughness-autonomy.md"), "utf8");
      assert.match(arbiter, /^parameter-tuning:\s*\[config:work\.loop\.reviewRounds/mu, "the arbiter record still declares its parameter-tuning edge");
      assert.ok(!/The proposer that would adjust a knob/u.test(arbiter), "…and no longer describes a proposer and an acceptor");
    },
  },
  {
    name: "228/04 task01 E13 · no registered suite or source module imports a deleted module",
    run: async () => {
      const files = [
        ...(await filesUnder(path.join(repoRoot, "test"), (file) => file.endsWith(".mjs"))),
        ...(await filesUnder(path.join(repoRoot, "packages"), (file) => file.endsWith(".mjs") && !file.includes(`${path.sep}assets${path.sep}`))),
        ...(await filesUnder(path.join(repoRoot, "scripts"), (file) => file.endsWith(".mjs"))),
      ];
      assert.ok(files.length > 1000, `the sweep read the tree (${files.length} modules)`);
      const offenders = [];
      for (const file of files) {
        const text = await readFile(file, "utf8");
        for (const match of text.matchAll(SPECIFIER)) if (reachesDeleted(match[1], file)) offenders.push(`${path.relative(repoRoot, file)} imports ${match[1]}`);
      }
      assert.deepEqual(offenders, [], "an import of a deleted module means the sweep stopped early");
      // The sweep can see one: a planted specifier is reported, and a surviving sibling is not.
      assert.equal(reachesDeleted("@aof/work/tune/corpus"), true, "non-vacuity: a package-export import of a deleted module is seen");
      assert.equal(reachesDeleted("../../packages/work/src/acceptor/rule.mjs", path.join(repoRoot, "test", "grade", "x.mjs")), true, "non-vacuity: a relative import from a test is seen");
      assert.equal(reachesDeleted("../tune/corpus.mjs", path.join(repoRoot, "packages", "work", "src", "commands", "x.mjs")), true, "non-vacuity: a sibling-relative import from the source tree is seen");
      assert.equal(reachesDeleted("../tune/corpus.mjs", path.join(repoRoot, "test", "grade", "x.mjs")), false, "…and the same text resolves elsewhere from elsewhere");
      assert.equal(reachesDeleted("@aof/work/acceptor/ledger"), false, "the ledger the harness transitions write through is not a deleted module");
      assert.equal(reachesDeleted("@aof/work/counters"), false, "work:counters is not the acceptor");
    },
  },
  {
    name: "228/04 task01 E13 · the deleted modules and bindings are gone from disk and from the package export map",
    run: async () => {
      const manifest = JSON.parse(await readFile(path.join(repoRoot, "packages", "work", "package.json"), "utf8"));
      const exported = Object.keys(manifest.exports ?? {});
      for (const module of DELETED_MODULES) {
        assert.ok(!exported.includes(`./${module}`), `@aof/work no longer exports ./${module}`);
      }
      const gone = [
        ...DELETED_MODULES.map((module) => path.join(repoRoot, "packages", "work", "src", `${module}.mjs`)),
        ...DELETED_BINDINGS.map((binding) => path.join(repoRoot, "packages", "core", "src", "application", "bindings", `${binding}.mjs`)),
      ];
      assert.deepEqual(gone.filter((file) => existsSync(file)).map((file) => path.relative(repoRoot, file)), [], "no deleted module survives on disk");
      // What survives, and why: the harness transitions import the ledger, the store writes it, the criterion
      // names its path, the observations census serves the Discord bot, and the counters are the watchers'.
      for (const survivor of ["acceptor/ledger", "acceptor/store", "acceptor/criterion", "acceptor/observations", "counters", "commands/counters", "harness-transitions"]) {
        assert.ok(exported.includes(`./${survivor}`), `@aof/work still exports ./${survivor}`);
      }
    },
  },
  {
    name: "228/04 task01 E13 · the registry check reports no error (`aof work controls check`; it was `aof work loops validate` before 228/05)",
    run: () => withIsolatedGlobalHome(async (globalHome) => {
      const result = spawnCliSync(process.execPath, [cliPath, "work", "controls", "check", "--json"], {
        cwd: repoRoot,
        encoding: "utf8",
        maxBuffer: 32 * 1024 * 1024,
        env: { ...process.env, AOF_GLOBAL_HOME: globalHome, NODE_NO_WARNINGS: "1" },
      });
      assert.equal(result.status, 0, `the validation exits 0 (stderr: ${(result.stderr ?? "").slice(0, 200)})`);
      const report = JSON.parse(result.stdout).validation;
      assert.equal(report.present, true, "the installed registry was read");
      const errors = report.findings.filter((finding) => finding.severity === "error");
      assert.deepEqual(errors.map((finding) => `${finding.code} ${finding.path}`), [], "the registry carries no error finding");
    }),
  },
  {
    name: "228/04 task01 E14 · the harness ruling ledger survives: a ruling recorded through the harness transitions is written to its ledger as before",
    run: async () => {
      const store = _aofApplication.work.acceptor.store;
      const criterion = _aofApplication.work.acceptor.criterion;
      const transitionHarnessRuled = _aofApplication.work.harness.transitionHarnessRuled;
      const root = await mkdtemp(path.join(os.tmpdir(), "aof-228-04-ledger-"));
      const globalHome = await mkdtemp(path.join(os.tmpdir(), "aof-228-04-ledger-home-"));
      try {
        await mkdir(path.join(root, ".aof"), { recursive: true });
        const config = `${JSON.stringify({ name: "fixture", work: { dir: "./wiki/work", loop: { reviewRounds: 1 } } }, null, 2)}\n`;
        await writeFile(path.join(root, ".aof", "aof.config.json"), config, "utf8");
        const ruling = {
          key: "work.loop.reviewRounds",
          from: 1,
          to: 2,
          epochId: "228",
          criterion: criterion.criterionDigest(criterion.defaultCriterion()),
          ledger: ["favourable"],
          evalue: 1.5,
          counterMetric: { before: 0, after: 0, direction: "unchanged", measured: true },
          dwell: "cycles:2",
          dwellFrom: "228",
          provenance: "operator:harness",
          verdict: "report-only",
          refusals: ["evidence-short"],
        };
        const result = await transitionHarnessRuled(ruling, { projectDir: root, journalOptions: { env: { ...process.env, AOF_GLOBAL_HOME: globalHome } } });
        assert.equal(result.record.verdict, "report-only", "the transition returns the ruling it recorded");

        const ledger = await store.readLedger(root);
        assert.equal(ledger.total, 1, "one ruling reached the ledger");
        assert.equal(ledger.path, path.join(root, ".aof", "acceptor-ledger.jsonl"), "…at the ledger path it always had");
        const [record] = ledger.records;
        for (const [part, value] of Object.entries(ruling)) assert.deepEqual(record[part], value, `the ledger holds the ruling's ${part} unchanged`);
        assert.equal(record[store.LEDGER_LINE_KEY], result.rulingId, "…and names the ruling that raised it");
        assert.equal(await readFile(path.join(root, ".aof", "aof.config.json"), "utf8"), config, "a report-only ruling moves no configuration value");
        // Recording it again is the same ruling, not a second line (the identity is the ruling's).
        await transitionHarnessRuled(ruling, { projectDir: root, journalOptions: { env: { ...process.env, AOF_GLOBAL_HOME: globalHome } }, rulingId: result.rulingId });
        assert.equal((await store.readLedger(root)).total, 1, "recorded twice under one identity, it is one ruling");
      } finally {
        await rm(root, { recursive: true, force: true });
        await rm(globalHome, { recursive: true, force: true });
      }
    },
  },
];

async function withIsolatedGlobalHome(body) {
  const globalHome = await mkdtemp(path.join(os.tmpdir(), "aof-228-04-validate-home-"));
  try {
    return await body(globalHome);
  } finally {
    await rm(globalHome, { recursive: true, force: true });
  }
}
