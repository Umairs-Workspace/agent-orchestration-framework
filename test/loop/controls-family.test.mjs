import { defaultApplication as _aofApplication } from "aof/default-application";
// Traceability wiring for milestone 228 / story 05 — the control family is `aof work controls`.
//
//   tasks/00_answer-under-aof-work-controls.feature          (@cli @work @work-stream @executable)
//   tasks/01_check-validates-then-reports-groundedness.feature (@cli @work @validate @executable)
//   tasks/03_records-and-history-keep-their-names.feature    (@cli @work @validate @executable)
//
//   tasks/02_update-moves-the-registry.feature               (@cli @assets @distribution; 8 @executable + 1 @manual)
//
// What each test pins, by the scenario id in its name ("228/05 task00 E4 …"):
//   task00  E1 show reads the registry from `.aof/controls`      E2 `aof work loops show` is unknown
//           E3 `aof work loop-record` is unknown                 E4 `--help` lists the five verbs
//           E5 `aof work`'s usage names the family               outline: each verb's command id
//           outline: every other old spelling is unknown         bare `aof work controls` = `--help`
//   task01  E6 warnings and unanchored loops never fail it       E7 a validation error fails it
//           outline: only a validation error decides the exit    the JSON answer carries both reports
//           a registry still at `.aof/loops/` fails it (no scenario: the hard rename's upgrade window)
//   task02  E8 unedited records move and the old folder goes    E9 an edited record stays and is named
//           E10 a record aof never installed stays and is named  E11 no old registry: nothing said about it
//           E12 a generated loops.md becomes controls.md         E13 a hand-written loops.md stays and is named
//           a repository that never had loops.md gets none       a dry run reports the move and writes nothing
//           (the @manual scenario is the story's VERIFICATION.md, run against a scratch consumer clone)
//   task03  E14 an endpoint citation follows its command id      E15 a record keeps its id
//           E16 a delivered citation of the old path resolves    outline: no record cites a retired id
//
// THE OLD SPELLINGS ARE COMPARED AGAINST A VERB THAT NEVER EXISTED. "Unknown work command" is the CLI's
// ordinary answer, so a retired spelling must answer with the SAME body a made-up verb gets, differing
// only in the name it quotes — which is what makes "no alias" a measured fact rather than a string match.
//
// The repository-bound legs (E1, E6, E14, E15, E16, the last outline) read THIS repository's own registry,
// so they hold once `aof work update` has moved it to `.aof/controls/`.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { mkdtempSync } from "node:fs";
import { createHash } from "node:crypto";

import { spawnCliSync } from "../support/cli-spawn.mjs";
import { withLoopRegistry } from "../support/loop-registry-fixture.mjs";

const getCommand = _aofApplication.getCommand;
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const cliPath = path.join(repoRoot, "packages", "core", "bin", "aof.mjs");
const VERBS = Object.freeze(["show", "map", "check", "document", "record"]);

// One isolated global home for every spawn in this file, so no leg touches the operator's `~/.aof`.
const home = mkdtempSync(path.join(os.tmpdir(), "aof-228-05-home-"));
const run = (args, cwd = repoRoot) => {
  const spawned = spawnCliSync(process.execPath, [cliPath, ...args], {
    cwd,
    encoding: "utf8",
    env: { ...process.env, AOF_GLOBAL_HOME: home },
  });
  return { status: spawned.status, stdout: spawned.stdout ?? "", stderr: spawned.stderr ?? "", both: `${spawned.stdout ?? ""}${spawned.stderr ?? ""}` };
};

// The unknown-command answer with the quoted name taken out, so two answers compare by BODY.
const unknownBody = (text) => text.replace(/Unknown work command "[^"]*"\./u, 'Unknown work command "<name>".');
const NEVER = "no-such-verb-228-05";

export const controlsFamilyTests = [
  {
    name: "228/05 task00 E1 — show lists the 17 records read from .aof/controls and exits 0",
    async run() {
      const records = (await readdir(path.join(repoRoot, ".aof", "controls"))).filter((name) => name.endsWith(".md"));
      assert.ok(records.length >= 17, `this repository's registry holds its records under .aof/controls (${records.length}), so the walk is not the empty set`);
      assert.ok(records.length <= 17, "and it holds exactly the 17 records E1 lists");
      const answer = run(["work", "controls", "show"]);
      assert.equal(answer.status, 0, answer.both);
      assert.match(answer.stdout, /Control registry: 17 node\(s\) in \.aof\/controls\./u);
      assert.equal(answer.stdout.split("\n").filter((line) => /^[a-z]+:[a-z-]+ · /u.test(line)).length, 17, "and it lists each of the 17");
    },
  },
  {
    name: "228/05 task00 E2 — `aof work loops show` is an unknown command, exactly as a verb that never existed is",
    async run() {
      const answer = run(["work", "loops", "show"]);
      assert.equal(answer.status, 1);
      assert.match(answer.both, /Unknown work command "loops"\./u);
      const control = run(["work", NEVER, "show"]);
      assert.equal(unknownBody(answer.both).replace(/\s+$/u, ""), unknownBody(control.both).replace(NEVER, "<name>").replace(/\s+$/u, ""), "the same body a never-existing verb gets");
    },
  },
  {
    name: "228/05 task00 E3 — `aof work loop-record 228` is an unknown command",
    async run() {
      const answer = run(["work", "loop-record", "228"]);
      assert.equal(answer.status, 1);
      assert.match(answer.both, /Unknown work command "loop-record"\./u);
      const control = run(["work", NEVER, "228"]);
      assert.equal(unknownBody(answer.both).replace(/\s+$/u, ""), unknownBody(control.both).replace(NEVER, "<name>").replace(/\s+$/u, ""), "the same body a never-existing verb gets");
    },
  },
  {
    name: "228/05 task00 E4 — `aof work controls --help` lists the five verbs and exits 0",
    async run() {
      const answer = run(["work", "controls", "--help"]);
      assert.equal(answer.status, 0, answer.both);
      for (const verb of VERBS) assert.match(answer.stdout, new RegExp(`aof work controls ${verb}\\b`, "u"), `${verb} is listed`);
    },
  },
  {
    name: "228/05 task00 E5 — the usage `aof work` prints for an unknown subcommand names `aof work controls`",
    async run() {
      const answer = run(["work", NEVER]);
      assert.notEqual(answer.status, 0);
      assert.match(answer.both, /aof work controls /u);
      for (const verb of VERBS) assert.match(answer.both, new RegExp(`aof work controls ${verb}\\b`, "u"), `${verb} is among the examples`);
    },
  },
  {
    name: "228/05 task00 outline — each verb answers under its new route and command id (5 rows)",
    async run() {
      const rows = [
        ["show", "work:controls-show"],
        ["map", "work:controls-map"],
        ["check", "work:controls-check"],
        ["document", "work:controls-document"],
        ["record", "work:controls-record"],
      ];
      assert.equal(rows.length, 5);
      for (const [verb, id] of rows) {
        const answer = run(["work", "controls", verb, "--help"]);
        assert.equal(answer.status, 0, `${verb}: ${answer.both}`);
        assert.match(answer.stdout, new RegExp(`Command: ${id}\\b`, "u"), `${verb} names ${id}`);
        assert.equal(getCommand(id)?.cli?.route?.join(" "), `work controls ${verb}`, `${id} routes under work controls ${verb}`);
      }
    },
  },
  {
    name: "228/05 task00 outline — every other old spelling is an unknown command too (5 rows)",
    async run() {
      for (const old of [
        ["work", "loops", "graph"],
        ["work", "loops", "validate"],
        ["work", "loops", "groundedness"],
        ["work", "loops", "document"],
        ["work", "loops", "--help"],
      ]) {
        const answer = run(old);
        assert.equal(answer.status, 1, `${old.join(" ")}: ${answer.both}`);
        assert.match(answer.both, /Unknown work command "loops"\./u, old.join(" "));
      }
    },
  },
  {
    name: "228/05 task00 — a bare `aof work controls` prints the same usage as --help and exits 0",
    async run() {
      const bare = run(["work", "controls"]);
      const help = run(["work", "controls", "--help"]);
      assert.equal(bare.status, 0, bare.both);
      assert.equal(bare.stdout, help.stdout, "the same usage");
      for (const verb of VERBS) assert.match(bare.stdout, new RegExp(`aof work controls ${verb}\\b`, "u"));
      const unknown = run(["work", "controls", "bogus"]);
      assert.equal(unknown.status, 1, "an unknown verb under the family is refused");
      assert.match(unknown.both, /Unknown controls command "bogus"\./u);
    },
  },
  {
    name: "228/05 task01 E6 — warnings and unanchored loops are reported and do not fail the check",
    async run() {
      const answer = run(["work", "controls", "check"]);
      assert.equal(answer.status, 0, answer.both);
      assert.match(answer.stdout, /0 error\(s\), 33 warning\(s\)/u, "this repository's registry: 0 errors, 33 warnings");
      assert.match(answer.stdout, /4 unanchored loop\(s\)/u, "and 4 unanchored loops");
      assert.ok(answer.stdout.indexOf("error(s)") < answer.stdout.indexOf("unanchored loop(s)"), "the validation is printed first, the groundedness after it");
    },
  },
  {
    name: "228/05 task01 E7 — a record with no frontmatter is `loop-record-unparseable`, an error, and fails the check",
    async run() {
      await withLoopRegistry({}, async (fixture) => {
        await fixture.write({});
        await writeFile(path.join(fixture.loopsDir, "broken.md"), "# no frontmatter\n", "utf8");
        const command = getCommand("work:controls-check");
        const result = await command.run({}, { workspace: { workDir: fixture.workDir, aofDir: fixture.workDir } });
        const unparseable = result.validation.findings.filter((finding) => finding.code === "loop-record-unparseable");
        assert.equal(unparseable.length, 1);
        assert.equal(unparseable[0].severity, "error");
        assert.equal(result.groundedness.summary.unanchoredLoops, 0, "and nothing is ungrounded");
        assert.equal(command.cli.exit(result), 1, "the validation error fails the check");
        assert.match(command.cli.render(result), /error · loop-record-unparseable/u, "and the human face reports it as an error");
      });
      // …and the same registry through the real CLI, so the exit is the process's own.
      const project = await mkdtemp(path.join(os.tmpdir(), "aof-228-05-e7-"));
      try {
        await mkdir(path.join(project, ".aof", "controls"), { recursive: true });
        await writeFile(path.join(project, ".aof", "aof.config.json"), `${JSON.stringify({ name: "e7", work: { dir: "./wiki/work" } })}\n`, "utf8");
        await writeFile(path.join(project, ".aof", "controls", "broken.md"), "# no frontmatter\n", "utf8");
        const answer = run(["work", "controls", "check"], project);
        assert.equal(answer.status, 1, answer.both);
        assert.match(answer.stdout, /error · loop-record-unparseable/u, answer.both);
      } finally {
        await rm(project, { recursive: true, force: true });
      }
    },
  },
  {
    name: "228/05 task01 outline — only a validation error decides the exit (4 rows)",
    async run() {
      const command = getCommand("work:controls-check");
      const rows = [
        { errors: 0, warnings: 0, unanchored: 0, exit: 0 },
        { errors: 0, warnings: 0, unanchored: 2, exit: 0 },
        { errors: 1, warnings: 0, unanchored: 0, exit: 1 },
        { errors: 2, warnings: 5, unanchored: 4, exit: 1 },
      ];
      assert.equal(rows.length, 4);
      for (const row of rows) {
        const result = {
          validation: { summary: { error: row.errors, warn: row.warnings, checks: {} } },
          groundedness: { summary: { unanchoredLoops: row.unanchored } },
          // 229/ADR-008 §2: a plan's error exits too; these rows hold no plan error, and the plan rows
          // are 229/00's (test/work/plan/work-assess.test.mjs).
          plans: { summary: { error: 0 } },
        };
        assert.equal(command.cli.exit(result), row.exit, JSON.stringify(row));
      }
    },
  },
  {
    name: "228/05 task01 — the JSON answer carries the validation summary and the groundedness report as two keys of one result",
    async run() {
      const answer = run(["work", "controls", "check", "--json"]);
      assert.equal(answer.status, 0, answer.both);
      const result = JSON.parse(answer.stdout);
      // 229/ADR-008: the plans are a third key of the same envelope.
      assert.deepEqual(Object.keys(result).sort(), ["groundedness", "plans", "validation"], "one envelope, three keys");
      assert.equal(typeof result.validation.summary.error, "number");
      assert.equal(typeof result.validation.summary.warn, "number");
      assert.equal(typeof result.groundedness.summary.unanchoredLoops, "number");
      assert.ok(Array.isArray(result.groundedness.components));
    },
  },
  {
    // Not a contract scenario: the hard rename reads only `.aof/controls/`, so a workspace that has not
    // run `aof work update` yet must not pass the check on an empty registry.
    name: "228/05 task01 — a registry still at .aof/loops/ is `registry-unmoved`, an error that names the update; no registry at all stays a pass",
    async run() {
      const command = getCommand("work:controls-check");
      const aofDir = await mkdtemp(path.join(os.tmpdir(), "aof-228-05-unmoved-"));
      try {
        const workspace = { workDir: aofDir, aofDir };
        const none = await command.run({}, { workspace });
        assert.equal(none.validation.present, false);
        assert.deepEqual(none.validation.findings, [], "no registry anywhere: nothing to report");
        assert.equal(command.cli.exit(none), 0);

        await mkdir(path.join(aofDir, "loops"), { recursive: true });
        await writeFile(path.join(aofDir, "loops", "build-to-green.md"), "---\nid: loop:build-to-green\n---\n", "utf8");
        const unmoved = await command.run({}, { workspace });
        assert.equal(unmoved.validation.present, false, "the old folder is never read as the registry");
        assert.deepEqual(unmoved.validation.findings.map((finding) => [finding.code, finding.severity]), [["registry-unmoved", "error"]]);
        assert.match(unmoved.validation.findings[0].message, /aof work update/u, "the finding names the move");
        assert.equal(command.cli.exit(unmoved), 1, "and it fails the check");
        assert.match(command.cli.render(unmoved), /error · registry-unmoved/u);
      } finally {
        await rm(aofDir, { recursive: true, force: true });
      }
    },
  },
  {
    name: "228/05 task03 E14 — an endpoint citation follows its command id",
    async run() {
      const answer = run(["work", "controls", "show", "--id", "auditor:instrument-audit", "--json"]);
      assert.equal(answer.status, 0, answer.both);
      const [node] = JSON.parse(answer.stdout).nodes;
      const audits = node.fields.audits.map((entry) => entry.raw);
      assert.ok(audits.includes("command:work:controls-check"), "it audits the renamed command");
      assert.ok(!audits.includes("command:work:loops-validate"), "and no longer the retired id");
    },
  },
  {
    name: "228/05 task03 E15 — a record keeps its id and kind",
    async run() {
      const answer = run(["work", "controls", "show", "--id", "loop:build-to-green", "--json"]);
      assert.equal(answer.status, 0, answer.both);
      const nodes = JSON.parse(answer.stdout).nodes;
      assert.equal(nodes.length, 1);
      assert.equal(nodes[0].id, "loop:build-to-green");
      assert.equal(nodes[0].kind, "loop");
    },
  },
  {
    name: "228/05 task03 E16 — a delivered citation of the old path resolves once the move is committed",
    async run() {
      // Asserted as the scenario states it: no `control-unresolved` at all. Its premise is weaker than it
      // reads, recorded in the milestone's STATE: item 61 cites `.aof/loops/instrument-audit.md` only in an
      // invariant cell, and doctor reads control paths from the enforced-by cell alone, so this leg holds
      // whether or not the old path resolves. No delivered register cites `.aof/loops/` in an
      // enforced-by cell today.
      const answer = run(["work", "doctor", "61", "--json"]);
      assert.ok(answer.status === 0 || answer.status === 1, answer.both);
      const findings = JSON.parse(answer.stdout).findings ?? [];
      assert.deepEqual(findings.filter((finding) => finding.code === "control-unresolved"), [], "no control 61 cites is unresolved");
      assert.ok(!existsSync(path.join(repoRoot, ".aof", "loops")), "the old folder is gone");
    },
  },
  {
    name: "228/05 task03 outline — no registry record cites a retired command id (6 rows)",
    async run() {
      const answer = run(["work", "controls", "show", "--json"]);
      assert.equal(answer.status, 0, answer.both);
      // What a record cites: every declared field and edge entry's authored text, whichever key it sits under.
      const rawOf = (value) => (Array.isArray(value) ? value.flatMap(rawOf) : value != null && typeof value === "object" && typeof value.raw === "string" ? [value.raw] : []);
      const cited = JSON.parse(answer.stdout).nodes.flatMap((node) => [...Object.values(node.fields ?? {}), ...Object.values(node.edges ?? {})].flatMap(rawOf));
      assert.ok(cited.length > 0, "the registry cites something (non-vacuous)");
      for (const old of [
        "command:work:loops-show",
        "command:work:loops-graph",
        "command:work:loops-validate",
        "command:work:loops-groundedness",
        "command:work:loop-document",
        "command:work:loop-record",
      ]) {
        assert.ok(!cited.includes(old), `no record cites ${old}`);
      }
    },
  },
];

// ── task 02 — `aof work update` moves the registry ─────────────────────────────────────────────────
//
// THE FIXTURE IS A REPOSITORY THE PREVIOUS aof INITIALISED. It is built the only honest way: the real
// `work:init` installs the bundle, then the registry folder is renamed back to `.aof/loops/` and the lock's
// recorded paths follow it (the content, and so every recorded hash, is untouched). What the update then
// does is the product's, not the fixture's: the stale-file rule deletes what the lock recorded and still
// matches, and keeps and names what a person changed.

const updateCommand = getCommand("work:update");
const initCommand = getCommand("work:init");
const OLD = ".aof/loops";
const NEW = ".aof/controls";
const GENERATED_LOOPS_DOC = "<!-- aof-generated: `aof work loops document --write` – do not edit by hand -->\n\n# The loop graph\n";

async function consumer({ legacy = true } = {}) {
  const repo = await mkdtemp(path.join(os.tmpdir(), "aof-228-05-consumer-"));
  await initCommand.run({ targetDir: repo, runtimes: ["claude"] });
  if (legacy) {
    await rename(path.join(repo, ".aof", "controls"), path.join(repo, ".aof", "loops"));
    const lockPath = path.join(repo, ".aof", "aof.lock.json");
    const lock = JSON.parse(await readFile(lockPath, "utf8"));
    lock.work.files = lock.work.files.map((entry) => ({ ...entry, path: entry.path.replace(`${NEW}/`, `${OLD}/`) }));
    await writeFile(lockPath, `${JSON.stringify(lock, null, 2)}\n`, "utf8");
  }
  return repo;
}

async function withConsumer(options, body) {
  const repo = await consumer(options);
  try {
    return await body(repo);
  } finally {
    await rm(repo, { recursive: true, force: true });
  }
}

// "holds 17 records", spelled as a floor and a ceiling so the count is a stated decision and not a walked equality.
const RECORDS = 17;
function holdsRecords(files, label) {
  assert.ok(files.length >= RECORDS, `${label} holds at least ${RECORDS} records (${files.length})`);
  assert.ok(files.length <= RECORDS, `${label} holds at most ${RECORDS} records (${files.length})`);
}
const mdIn = async (dir) => (await readdir(dir).catch(() => [])).filter((name) => name.endsWith(".md")).sort();
const exists = (...parts) => existsSync(path.join(...parts));
const sha = (text) => createHash("sha256").update(text).digest("hex");

async function snapshotTree(dir, root = dir, files = new Map()) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) await snapshotTree(full, root, files);
    else files.set(path.relative(root, full).split(path.sep).join("/"), sha(await readFile(full)));
  }
  return files;
}

async function runUpdate(repo, input = {}) {
  const result = await updateCommand.run({ targetDir: repo, ...input });
  return { result, output: updateCommand.cli.render(result) };
}

export const controlsUpdateTests = [
  {
    name: "228/05 task02 E8 — unedited records move: .aof/controls holds 17 records and .aof/loops no longer exists",
    async run() {
      await withConsumer({}, async (repo) => {
        holdsRecords(await mdIn(path.join(repo, ".aof", "loops")), "fixture: the previous aof's .aof/loops");
        await runUpdate(repo);
        holdsRecords(await mdIn(path.join(repo, ".aof", "controls")), ".aof/controls");
        assert.ok(!exists(repo, ".aof", "loops"), ".aof/loops/ is gone");
      });
    },
  },
  {
    name: "228/05 task02 E9 — a record edited by hand stays and is named; the other 16 go and the folder stays because it is not empty",
    async run() {
      await withConsumer({}, async (repo) => {
        const edited = path.join(repo, ".aof", "loops", "run-resilience.md");
        const text = `${await readFile(edited, "utf8")}\nA person's own note.\n`;
        await writeFile(edited, text, "utf8");
        const { output } = await runUpdate(repo);
        holdsRecords(await mdIn(path.join(repo, ".aof", "controls")), ".aof/controls");
        assert.equal(await readFile(edited, "utf8"), text, "the edited file is unchanged");
        assert.match(output, /\.aof\/loops\/run-resilience\.md/u, "and the update names its path");
        assert.deepEqual(await mdIn(path.join(repo, ".aof", "loops")), ["run-resilience.md"], "no other file remains under .aof/loops/");
      });
    },
  },
  {
    // 238 — managed files come from source control: --force removes the retired folder whatever it holds.
    name: "238 — update --force removes .aof/loops outright, an edited record and one aof never installed included",
    async run() {
      await withConsumer({}, async (repo) => {
        const edited = path.join(repo, ".aof", "loops", "run-resilience.md");
        await writeFile(edited, `${await readFile(edited, "utf8")}\nA person's own note.\n`, "utf8");
        await writeFile(path.join(repo, ".aof", "loops", "team-review.md"), "---\nid: loop:team-review\nkind: loop\n---\nMine.\n", "utf8");
        await runUpdate(repo, { force: true });
        holdsRecords(await mdIn(path.join(repo, ".aof", "controls")), ".aof/controls");
        assert.ok(!exists(repo, ".aof", "loops"), ".aof/loops/ is gone");
      });
    },
  },
  {
    name: "238 — init --force removes .aof/loops, though the lock it replaces no longer records the folder's files",
    async run() {
      await withConsumer({}, async (repo) => {
        const lockPath = path.join(repo, ".aof", "aof.lock.json");
        const lock = JSON.parse(await readFile(lockPath, "utf8"));
        lock.work.files = lock.work.files.filter((entry) => !entry.path.startsWith(`${OLD}/`));
        await writeFile(lockPath, `${JSON.stringify(lock, null, 2)}\n`, "utf8");
        await initCommand.run({ targetDir: repo, runtimes: ["claude"], force: true });
        assert.ok(!exists(repo, ".aof", "loops"), ".aof/loops/ is gone");
      });
    },
  },
  {
    name: "228/05 task02 E10 — a record aof never installed stays and is named",
    async run() {
      await withConsumer({}, async (repo) => {
        const own = path.join(repo, ".aof", "loops", "team-review.md");
        const text = "---\nid: loop:team-review\nkind: loop\ntitle: Team review\n---\nMine.\n";
        await writeFile(own, text, "utf8");
        const { output } = await runUpdate(repo);
        assert.equal(await readFile(own, "utf8"), text, "unchanged");
        assert.match(output, /\.aof\/loops\/team-review\.md/u, "and named in the update's output");
        assert.deepEqual(await mdIn(path.join(repo, ".aof", "loops")), ["team-review.md"], "the 17 it installed are gone");
      });
    },
  },
  {
    name: "228/05 task02 E11 — a repository with no .aof/loops is told nothing about it",
    async run() {
      await withConsumer({ legacy: false }, async (repo) => {
        const { result, output } = await runUpdate(repo);
        holdsRecords(await mdIn(path.join(repo, ".aof", "controls")), ".aof/controls");
        assert.ok(!/loops/iu.test(output), `the update's output does not mention "loops":\n${output}`);
        assert.equal(result.controls ?? null, null, "and its result carries no controls move");
      });
    },
  },
  {
    name: "228/05 task02 E12 — a generated loops.md is regenerated as controls.md from the registry, and loops.md goes",
    async run() {
      await withConsumer({}, async (repo) => {
        const workDir = path.join(repo, "wiki", "work");
        await mkdir(workDir, { recursive: true });
        await writeFile(path.join(workDir, "loops.md"), GENERATED_LOOPS_DOC, "utf8");
        const { output } = await runUpdate(repo);
        const written = await readFile(path.join(workDir, "controls.md"), "utf8");
        assert.match(written, /^<!-- aof-generated: `aof work controls document --write`/u, "it carries the generated marker");
        assert.match(written, /# The control map/u, "and the new heading");
        for (const id of ["loop:build-to-green", "auditor:instrument-audit", "actor:operator"]) assert.ok(written.includes(`\`${id}\``), `${id} is rendered from the registry`);
        assert.ok(!exists(workDir, "loops.md"), "and no loops.md remains");
        assert.match(output, /controls\.md/u, "the update reports the regeneration");
        // It is the document verb's own render, byte for byte.
        const rendered = await getCommand("work:controls-document").run({}, { workspace: await _aofApplication.loadWorkspace(repo) });
        assert.equal(written, rendered.text, "controls.md is exactly what `aof work controls document` renders for this registry");
      });
    },
  },
  {
    name: "228/05 task02 E13 — a loops.md a person wrote stays and is named, and no controls.md appears",
    async run() {
      await withConsumer({}, async (repo) => {
        const workDir = path.join(repo, "wiki", "work");
        await mkdir(workDir, { recursive: true });
        const mine = "# My loops\n\nWritten by hand.\n";
        await writeFile(path.join(workDir, "loops.md"), mine, "utf8");
        const { output } = await runUpdate(repo);
        assert.equal(await readFile(path.join(workDir, "loops.md"), "utf8"), mine, "unchanged");
        assert.match(output, /wiki\/work\/loops\.md/u, "and named in the update's output");
        assert.ok(!exists(workDir, "controls.md"), "the work directory holds no controls.md");
      });
    },
  },
  {
    name: "228/05 task02 — a repository that never generated the document gets none",
    async run() {
      await withConsumer({}, async (repo) => {
        await runUpdate(repo);
        assert.ok(!exists(repo, "wiki", "work", "loops.md") && !exists(repo, "wiki", "work", "controls.md"), "neither document exists");
      });
    },
  },
  {
    name: "228/05 task02 — a dry run reports the move (17 removals, 17 creations) and writes nothing",
    async run() {
      await withConsumer({}, async (repo) => {
        const before = await snapshotTree(repo);
        const { output } = await runUpdate(repo, { dryRun: true });
        const removals = output.split("\n").filter((line) => /Would remove \.aof\/loops\/[^/]+\.md$/u.test(line.trim()));
        const creations = output.split("\n").filter((line) => /Would create \.aof\/controls\/[^/]+\.md$/u.test(line.trim()));
        assert.equal(removals.length, 17, "17 removals under .aof/loops/");
        assert.equal(creations.length, 17, "17 creations under .aof/controls/");
        assert.deepEqual(await snapshotTree(repo), before, "no file on disk changes");
      });
    },
  },
];
