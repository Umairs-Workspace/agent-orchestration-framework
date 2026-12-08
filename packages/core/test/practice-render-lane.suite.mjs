// Traceability wiring for milestone 192 / story 03 — a project sees its practices and hears of a
// stale render (192/ADR-006, ADR-007). Every @executable scenario and Examples row of
//   tasks/00_update-lists-the-optional-practices.feature
//   tasks/01_the-doctor-reports-a-key-changed-since-the-render.feature
//   tasks/02_an-install-with-no-record-is-told-once-to-update.feature
// is a case here, named by its task and scenario. So is every @executable scenario and Examples row
// of milestone 198 / story 00's
//   tasks/02_the-list-and-the-doctor-say-where-a-scoped-practice-lands.feature
// on its own fixture, "NOTES" (below).
//
// THE FIXTURES are the features' own. "NEW" is a scratch project initialised from this checkout's
// shipped bundle (Claude, the cheapest render) with a config naming neither key; it is initialised
// ONCE and copied for every case, each copy with its own `AOF_GLOBAL_HOME`. "OFF" is NEW updated;
// "ON" is NEW with `work.examples.enabled` true, updated; "OLD" is NEW whose lock's `work` section
// has no `practices`. "runs" is this tree's own CLI entry, spawned in the project, so every case
// reads the faces an operator reads. A case that names a fixture practice (two keys, no practice)
// drives `updateWork` through its bundle seam and the update command's own render, or the lane's
// judgement directly, as the scenario says.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createWorkDoctor } from "@aof/work/doctor";
import { readAssetText } from "../src/asset-base.mjs";
import { applyPromptVersion, loadBundle, readDescriptor } from "../src/work/bundle.mjs";
import { PRACTICE_BRIEF_ONLY, PRACTICE_NO_EFFECT, PRACTICE_RENDER_STALE, PRACTICE_RENDER_UNRECORDED, practiceList, practiceRenderFindings, practiceRuntimes, practiceStates } from "../src/work/bundle-compose.mjs";
import { updateWork } from "../src/work/update.mjs";
import { PRACTICES } from "../src/practices.mjs";
import { practiceLines } from "../src/application/bindings/commands/init-update.mjs";
import { assembleWorkDoctorPractices } from "../src/application/bindings/work/doctor-practices.mjs";
import { FIRST, SCOPED_FILES, baseFixture, contribution, demoMember, fragment, notesPractice, only, practiceOn, variantMember } from "./bundle-compose.suite.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const CLI = path.join(repoRoot, "packages", "core", "bin", "aof.mjs");
const HEADER = "Optional practices (set every key to true in .aof/aof.config.json, then run `aof work update`):";
const RUN_UPDATE = "Run `aof work update`.";
const DISCOVERY_KEY = "work.examples.enabled";
const BRIEF_KEY = "work.plan.enabled";
const REFINE = ".claude/commands/aof/refine.md";
const LANE_CODES = new Set([PRACTICE_RENDER_STALE, PRACTICE_RENDER_UNRECORDED]);

// ── the scratch projects ───────────────────────────────────────────────────────────────────────

const scratchRoots = [];
process.once("exit", () => { for (const root of scratchRoots) rmSync(root, { recursive: true, force: true }); });

function scratch(prefix) {
  const root = mkdtempSync(path.join(os.tmpdir(), `aof-192-03-${prefix}-`));
  scratchRoots.push(root);
  const project = path.join(root, "project");
  const home = path.join(root, "home");
  mkdirSync(project);
  mkdirSync(home);
  return { root, project, home };
}

// maxBuffer: the doctor's report on this checkout passed spawnSync's 1 MiB default as the stream
// grew (1,061,431 bytes at 224, PR #30), so its JSON arrived cut short; an overflow now says so.
function aof(where, args, { cwd = where.project } = {}) {
  const result = spawnSync(process.execPath, [CLI, ...args], {
    cwd, encoding: "utf8", windowsHide: true, maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, AOF_GLOBAL_HOME: where.home, NODE_NO_WARNINGS: "1" },
  });
  assert.ifError(result.error);
  return { status: result.status, stdout: result.stdout ?? "", stderr: result.stderr ?? "" };
}

function ok(where, args) {
  const result = aof(where, args);
  assert.equal(result.status, 0, `aof ${args.join(" ")} failed: ${result.stderr || result.stdout}`);
  return result;
}

const configPath = (where) => path.join(where.project, ".aof", "aof.config.json");
const lockPath = (where) => path.join(where.project, ".aof", "aof.lock.json");
const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));
const writeJson = (file, value) => { mkdirSync(path.dirname(file), { recursive: true }); writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`); };
// The project's config with `work` as given (undefined: no `work` at all).
const setWork = (where, work) => writeJson(configPath(where), { name: "p", resources: [], ...(work === undefined ? {} : { work }) });
const examplesSetTo = (value) => ({ examples: { enabled: value } });

let template = null;
function newTemplate() {
  if (template) return template;
  template = scratch("template");
  ok(template, ["work", "init", "--runtime", "claude", "--json"]);
  setWork(template);
  return template;
}

// NEW: a fresh copy of the initialised project, under its own home.
function NEW() {
  const where = scratch("new");
  cpSync(newTemplate().project, where.project, { recursive: true });
  return where;
}
function OFF() {
  const where = NEW();
  ok(where, ["work", "update"]);
  return where;
}
function ON() {
  const where = NEW();
  setWork(where, examplesSetTo(true));
  ok(where, ["work", "update"]);
  return where;
}
function OLD() {
  const where = NEW();
  const lock = readJson(lockPath(where));
  delete lock.work.practices;
  writeJson(lockPath(where), lock);
  return where;
}

function updateText(where, extra = []) {
  return ok(where, ["work", "update", ...extra]).stdout;
}
function updateJson(where, extra = []) {
  return JSON.parse(ok(where, ["work", "update", ...extra, "--json"]).stdout);
}
// The doctor's findings for the render. The doctor exits non-zero on any error, its own or another
// lane's (an empty stream is one), so its JSON is read whatever its status.
function doctor(where, scope = null, { cwd } = {}) {
  const result = aof(where, ["work", "doctor", ...(scope ? [scope] : []), "--json"], { cwd });
  let parsed;
  try {
    parsed = JSON.parse(result.stdout);
  } catch {
    throw new Error(`aof work doctor printed no JSON: ${result.stderr || result.stdout}`);
  }
  return parsed.findings.filter((finding) => LANE_CODES.has(finding.code));
}
const stale = (findings) => findings.filter((finding) => finding.code === PRACTICE_RENDER_STALE);
const unrecorded = (findings) => findings.filter((finding) => finding.code === PRACTICE_RENDER_UNRECORDED);

// The listed row of one practice: `{ state, line }`, read from the text face.
function listed(text, id) {
  const lines = text.split("\n");
  const start = lines.indexOf(HEADER);
  assert.ok(start !== -1, `the output holds the list:\n${text}`);
  const line = lines.slice(start + 1).find((row) => new RegExp(`^  (on|off) +${id} `, "u").test(row));
  assert.ok(line, `the list holds a row for "${id}":\n${text}`);
  return { state: /^ {2}(on|off) /u.exec(line)[1], line };
}

const declared = () => readDescriptor().practices;
const refineHoldsDiscovery = (where) => readFileSync(path.join(where.project, REFINE), "utf8").includes("example map");

// ── task 00 — update lists the optional practices ───────────────────────────────────────────────

const t00 = (name, run) => ({ name: `192/03 task 00 · ${name}`, run });

const listTests = [
  t00("E1 · this checkout sees both of its practices on", () => {
    const text = ok({ project: repoRoot, home: scratch("checkout").home }, ["work", "update", "--dry-run"]).stdout;
    const discovery = listed(text, "discovery");
    assert.equal(discovery.state, "on");
    assert.ok(discovery.line.endsWith(DISCOVERY_KEY), discovery.line);
    const brief = listed(text, "build-brief");
    assert.equal(brief.state, "on");
    assert.ok(brief.line.endsWith(BRIEF_KEY), brief.line);
  }),
  t00("E2 · a new project sees what it could turn on, and how", () => {
    const text = updateText(NEW());
    const lines = text.split("\n");
    const at = lines.indexOf(HEADER);
    assert.ok(at !== -1, "the line above the list says to set every key to true and run the update");
    for (const practice of declared()) {
      const row = listed(text, practice.id);
      assert.equal(row.state, "off", `${practice.id} is listed off`);
      assert.ok(row.line.includes(practice.summary), `${practice.id} is listed with its one-line summary`);
      // 198/03 — design-system's DESIGN.md variant reaches every runtime, so no practice lists runtimes.
      assert.ok(row.line.endsWith(practice.keys.join(" + ")), `${practice.id} is listed with its key`);
    }
    assert.deepEqual(declared().map((practice) => practice.id).sort(), ["build-brief", "design-system", "discovery", "operator-aware"]); // 198/01 adds design-system
  }),
  t00("E3 · the list is in the JSON output", () => {
    const { practices } = updateJson(NEW());
    assert.deepEqual(practices.map((practice) => practice.id).sort(), ["build-brief", "design-system", "discovery", "operator-aware"]); // 198/01 adds design-system
    for (const practice of practices) {
      assert.deepEqual(Object.keys(practice).sort(), ["id", "keys", "on", "summary", "title"]);
      assert.equal(practice.on, false);
      assert.ok(practice.title && practice.summary && practice.keys.length > 0);
    }
  }),
  t00("the list follows the project's config", () => {
    const where = NEW();
    setWork(where, examplesSetTo(true));
    const text = updateText(where);
    assert.equal(listed(text, "discovery").state, "on");
    assert.equal(listed(text, "build-brief").state, "off");
  }),
  ...[
    ["true", true, "on", true],
    ["false", false, "off", false],
    ['"true"', "true", "off", false],
    ["1", 1, "off", false],
  ].map(([label, value, state, holds]) => t00(`the list and the render agree on what is on — ${label} is listed ${state}, and the refine command ${holds ? "holds" : "does not hold"} the discovery beat`, () => {
    const where = NEW();
    setWork(where, examplesSetTo(value));
    const text = updateText(where);
    assert.equal(listed(text, "discovery").state, state);
    assert.equal(refineHoldsDiscovery(where), holds);
  })),
  t00("a key set for the whole machine is not listed as on", () => {
    const where = NEW();
    writeJson(path.join(where.home, "aof.config.json"), { work: examplesSetTo(true) });
    setWork(where);
    assert.equal(listed(updateText(where), "discovery").state, "off");
  }),
  t00("a practice with two keys lists both", async () => {
    const where = scratch("two-keys");
    // The fixture practice "notes", re-keyed on two keys, through the update's bundle seam.
    const bundleOverride = (config) => {
      const bundle = only(baseFixture().load(config), "demo");
      const practices = bundle.practices.map((practice) => (practice.id === "notes" ? { ...practice, keys: ["work.notes.enabled", "work.notes.strict"] } : practice));
      return { ...bundle, practices };
    };
    setWork(where, { notes: { enabled: true } });
    writeJson(lockPath(where), { work: { runtimes: ["claude"], files: [] } });
    const result = await updateWork({ targetDir: where.project, bundleOverride, dryRun: true });
    const text = practiceLines(result.practices).join("\n");
    const row = listed(text, "notes");
    assert.equal(row.state, "off");
    assert.ok(row.line.endsWith("work.notes.enabled + work.notes.strict"), row.line);
  }),
  t00("the practices are listed in the order they are declared", () => {
    const { practices } = updateJson(NEW());
    const descriptor = declared();
    assert.deepEqual(practices.map((practice) => practice.id), descriptor.map((practice) => practice.id));
    // Core's come first, then each practice package's in registry order.
    const rank = (contributor) => (contributor === "core" ? -1 : PRACTICES.findIndex((entry) => entry.name === contributor));
    for (const practice of descriptor) {
      assert.ok(practice.contributor === "core" || rank(practice.contributor) !== -1, `${practice.id} comes from core or a registered practice package`);
    }
    const ranks = descriptor.map((practice) => rank(practice.contributor));
    assert.deepEqual(ranks, [...ranks].sort((a, b) => a - b), "core first, then registry order");
    assert.equal(descriptor[0].contributor, "core");
  }),
  t00("the list comes after the summary and before any warning", () => {
    const where = NEW();
    // A pre-190 test declaration over a staged suite its roots leave out: the update warns about it.
    writeJson(configPath(where), {
      name: "p", resources: [],
      work: { test: { command: "node", args: ["scripts/test.mjs"], selectArgs: ["--only", "{file}"], roots: ["test"], deadlineMs: 60000, report: { format: "tap" }, gate: { args: ["scripts/test-sharded.mjs"], jobsArgs: ["--jobs", "{jobs}"] } } },
    });
    const suite = path.join(where.project, "packages", "work", "test", "a.suite.mjs");
    mkdirSync(path.dirname(suite), { recursive: true });
    writeFileSync(suite, "// fixture\n");
    for (const args of [["init", "-q"], ["add", "--", "packages/work/test/a.suite.mjs"]]) {
      const git = spawnSync("git", args, { cwd: where.project, encoding: "utf8", windowsHide: true });
      assert.equal(git.status, 0, git.stderr);
    }
    const lines = updateText(where).split("\n");
    const summary = lines.findIndex((line) => line.startsWith("Updated ACD:"));
    const list = lines.indexOf(HEADER);
    const warning = lines.findIndex((line) => line.startsWith("warning:"));
    assert.ok(summary !== -1 && list !== -1 && warning !== -1, lines.join("\n"));
    assert.ok(summary < list && list < warning, `summary ${summary}, list ${list}, warning ${warning}`);
  }),
  t00("a bundle that declares no practice prints no list", async () => {
    const where = scratch("no-practice");
    setWork(where);
    writeJson(lockPath(where), { work: { runtimes: ["claude"], files: [] } });
    const bundleOverride = (config) => ({ ...only(baseFixture().load(config), "demo"), practices: [] });
    const result = await updateWork({ targetDir: where.project, bundleOverride, dryRun: true });
    assert.deepEqual(result.practices, []);
    assert.ok(!practiceLines(result.practices).some((line) => line.includes("Optional practices")));
  }),
  t00("a project that was never initialised is told to initialise, and nothing else", () => {
    const where = scratch("empty-update");
    const result = aof(where, ["work", "update"]);
    assert.notEqual(result.status, 0);
    assert.match(result.stdout, /Run `aof work init` first/u);
    assert.ok(!result.stdout.includes("Optional practices"), result.stdout);
  }),
  t00("init does not print the list", () => {
    const where = scratch("empty-init");
    const text = ok(where, ["work", "init", "--runtime", "claude"]).stdout;
    assert.ok(text.includes("Initialised ACD:"), text);
    assert.ok(!text.includes("Optional practices"), text);
  }),
  t00("the reference says where a project sees its practices", () => {
    const text = readFileSync(path.join(repoRoot, "wiki", "reference", "practice-prose.md"), "utf8").replace(/\s+/gu, " ");
    assert.match(text, /`aof work update` lists each optional practice, whether it is on, and its keys/u);
    assert.match(text, /`aof work doctor` compares that record with the project's config and reports a key changed since the last update/u);
  }),
];

// ── task 01 — the doctor reports a key changed since the render ────────────────────────────────

const t01 = (name, run) => ({ name: `192/03 task 01 · ${name}`, run });

function E4() {
  const where = OFF();
  setWork(where, examplesSetTo(true));
  return where;
}

const staleTests = [
  t01("E4 · a practice turned on and not yet rendered is an error", () => {
    const findings = doctor(E4());
    assert.equal(findings.length, 1, JSON.stringify(findings));
    const [finding] = findings;
    assert.equal(finding.code, PRACTICE_RENDER_STALE);
    assert.equal(finding.severity, "error");
    assert.ok(finding.message.includes(DISCOVERY_KEY), finding.message);
    for (const named of ["the refine command", "aof-product-owner", "aof-architect", "aof-qa briefs"]) {
      assert.ok(finding.message.includes(named), `names ${named}: ${finding.message}`);
    }
    assert.ok(finding.message.endsWith(RUN_UPDATE), finding.message);
  }),
  t01("E5 · the update clears it", () => {
    const where = E4();
    ok(where, ["work", "update"]);
    assert.deepEqual(stale(doctor(where)), []);
  }),
  t01("E6 · a practice turned off and still rendered is a warning", () => {
    const where = ON();
    setWork(where);
    const findings = doctor(where);
    assert.equal(findings.length, 1, JSON.stringify(findings));
    const [finding] = findings;
    assert.equal(finding.code, PRACTICE_RENDER_STALE);
    assert.equal(finding.severity, "warn");
    assert.match(finding.message, /the commands still hold its prose/u);
    assert.ok(finding.message.includes(DISCOVERY_KEY), finding.message);
  }),
  t01('each practice is judged by itself — "work.plan.enabled" alone is one finding naming its key and the refine command', () => {
    const where = OFF();
    setWork(where, { plan: { enabled: true } });
    const findings = stale(doctor(where));
    assert.equal(findings.length, 1, JSON.stringify(findings));
    assert.ok(findings[0].message.includes(BRIEF_KEY));
    assert.ok(findings[0].message.includes("the refine command"));
    assert.ok(!findings[0].message.includes(DISCOVERY_KEY));
  }),
  t01("each practice is judged by itself — both keys are two findings, each key in its own", () => {
    const where = OFF();
    setWork(where, { examples: { enabled: true }, plan: { enabled: true } });
    const findings = stale(doctor(where));
    assert.equal(findings.length, 2, JSON.stringify(findings));
    assert.equal(findings.filter((finding) => finding.message.includes(DISCOVERY_KEY)).length, 1);
    assert.equal(findings.filter((finding) => finding.message.includes(BRIEF_KEY)).length, 1);
    assert.ok(findings.every((finding) => finding.severity === "error"));
  }),
  ...[["false", false], ['"true"', "true"], ["1", 1]].map(([label, value]) => t01(`a value that does not turn a key on is not a change — ${label}`, () => {
    const where = OFF();
    setWork(where, examplesSetTo(value));
    assert.deepEqual(stale(doctor(where)), []);
  })),
  t01("a key set for the whole machine is not a change", () => {
    const where = OFF();
    writeJson(path.join(where.home, "aof.config.json"), { work: examplesSetTo(true) });
    setWork(where);
    assert.deepEqual(stale(doctor(where)), []);
  }),
  t01("the finding is reported once, whatever the scope", () => {
    const where = E4();
    for (const [number, slug] of [["01", "first"], ["02", "second"]]) {
      const dir = path.join(where.project, "wiki", "work", `${number}_milestone_${slug}`);
      mkdirSync(dir, { recursive: true });
      writeFileSync(path.join(dir, "SPEC.md"), `---\ntype: milestone\nnumber: ${number}\nslug: ${slug}\ntitle: ${slug}\nstatus: not-started\ncreated: 2026-11-13\nupdated: 2026-11-13\n---\n# ${slug}\n`);
    }
    assert.equal(stale(doctor(where)).length, 1, "the whole stream reports it once");
    assert.equal(stale(doctor(where, "01")).length, 1, "one milestone's scope reports it once");
  }),
  t01("a dry run neither records nor clears", () => {
    const where = E4();
    const before = readFileSync(lockPath(where), "utf8");
    ok(where, ["work", "update", "--dry-run"]);
    assert.equal(readFileSync(lockPath(where), "utf8"), before, "the lock's record is unchanged");
    assert.equal(stale(doctor(where)).length, 1, "the doctor still reports the finding");
  }),
  t01("each render records what it was built with", () => {
    const ids = declared().map((practice) => practice.id).sort();
    const off = readJson(lockPath(OFF())).work.practices;
    const on = readJson(lockPath(ON())).work.practices;
    for (const record of [off, on]) {
      assert.deepEqual(Object.keys(record).sort(), ids, "one entry for every declared practice");
      assert.ok(Object.values(record).every((value) => typeof value === "boolean"), "each a boolean");
    }
    assert.ok(Object.values(off).every((value) => value === false), "OFF's are all false");
    assert.deepEqual(Object.entries(on).filter(([, value]) => value).map(([id]) => id), ["discovery"], "ON's is true for discovery alone");
  }),
  t01("a project freshly initialised has a record and nothing to report", () => {
    const where = scratch("fresh");
    ok(where, ["work", "init", "--runtime", "claude"]);
    assert.ok(readJson(lockPath(where)).work.practices, "the lock's work section holds practices");
    assert.deepEqual(doctor(where), []);
  }),
  t01("a practice with two keys names both", () => {
    const practices = [notesPractice(["work.notes.enabled", "work.notes.strict"])];
    const config = { work: { notes: { enabled: true, strict: true } } };
    const facts = {
      installed: true,
      recorded: { notes: false },
      practices: practiceList(practices, practiceStates(practices, config)).map(({ id, keys, on }) => ({ id, keys, on, targets: ["command:demo"] })),
    };
    const findings = practiceRenderFindings(facts, "wiki/work");
    assert.equal(findings.length, 1);
    assert.ok(findings[0].message.includes("work.notes.enabled + work.notes.strict"), findings[0].message);
    assert.equal(findings[0].severity, "error");
  }),
];

// ── task 02 — an install with no record is told once to update ─────────────────────────────────

const t02 = (name, run) => ({ name: `192/03 task 02 · ${name}`, run });

const unrecordedTests = [
  t02("E7 · an install with no record gets one warning, and the update clears it", () => {
    const where = OLD();
    const findings = doctor(where);
    assert.equal(findings.length, 1, JSON.stringify(findings));
    const [finding] = findings;
    assert.equal(finding.code, PRACTICE_RENDER_UNRECORDED);
    assert.equal(finding.severity, "warn");
    assert.match(finding.message, /does not record which practices its commands were rendered with/u);
    assert.ok(finding.message.endsWith(RUN_UPDATE), finding.message);
    ok(where, ["work", "update"]);
    assert.deepEqual(unrecorded(doctor(where)), []);
  }),
  ...[["true", examplesSetTo(true)], ["absent", undefined]].map(([label, work]) => t02(`with no record, nothing is called stale — ${label}`, () => {
    const where = OLD();
    setWork(where, work);
    const findings = doctor(where);
    assert.equal(unrecorded(findings).length, 1);
    assert.deepEqual(stale(findings), []);
  })),
  t02("the warning does not fail the doctor", () => {
    const where = OLD();
    setWork(where, examplesSetTo(true));
    const findings = doctor(where);
    assert.ok(findings.length > 0);
    assert.deepEqual(findings.filter((finding) => finding.severity === "error"), []);
  }),
  t02("a project that never installed the bundle gets nothing", async () => {
    const where = scratch("never-installed");
    setWork(where, examplesSetTo(true));
    writeJson(lockPath(where), { planning: { runtime: "claude", plugins: [] } });
    assert.deepEqual(doctor(where), []);
    const facts = await assembleWorkDoctorPractices().readPracticeRenderFacts(where.project);
    assert.equal(facts.installed, false, "the lane had facts, and they say there is no install");
  }),
  t02("a record that names a practice the bundle no longer declares is ignored", () => {
    const where = OFF();
    const lock = readJson(lockPath(where));
    lock.work.practices = { ...lock.work.practices, retired: true };
    writeJson(lockPath(where), lock);
    assert.deepEqual(doctor(where).filter((finding) => finding.message.includes("retired")), []);
    assert.deepEqual(doctor(where), []);
  }),
  t02("a practice declared since the last render counts as rendered off", () => {
    const where = OFF();
    const lock = readJson(lockPath(where));
    lock.work.practices = { discovery: false };
    writeJson(lockPath(where), lock);
    setWork(where, { plan: { enabled: true } });
    const findings = doctor(where);
    assert.equal(findings.length, 1, JSON.stringify(findings));
    assert.equal(findings[0].code, PRACTICE_RENDER_STALE);
    assert.equal(findings[0].severity, "error");
    assert.ok(findings[0].message.includes(BRIEF_KEY));
  }),
  t02("this checkout has a record and nothing to report", () => {
    const lock = readJson(path.join(repoRoot, ".aof", "aof.lock.json"));
    assert.ok(lock.work?.practices, "this checkout's lock records its practices");
    assert.deepEqual(doctor({ project: repoRoot, home: scratch("checkout-doctor").home }), []);
  }),
];

// The lane's group, as the engine calls it: silent with no facts, anchored at the work directory.
const groupTests = [
  t01("the lane is silent when its facts are absent, and anchors every finding at the work directory", () => {
    const { practiceRenderGroup } = assembleWorkDoctorPractices();
    assert.deepEqual(practiceRenderGroup({ workDir: "/w" }, {}), []);
    assert.deepEqual(practiceRenderGroup({ workDir: "/w" }, { extensions: { practiceRender: null } }), []);
    const findings = practiceRenderGroup({ workDir: "/w" }, { extensions: { practiceRender: { installed: true, recorded: null, practices: [] } } });
    assert.deepEqual(findings.map((finding) => [finding.code, finding.path]), [[PRACTICE_RENDER_UNRECORDED, "/w"]]);
  }),
];

// ── 198/00 task 02 — the list and the doctor say where a scoped practice lands ───────────────────
//
// "NOTES" is a scratch project whose bundle is the shipped one with the fixture package FIRST
// registered beside the shipped practice packages: the command "demo" and the practice "notes",
// whose every fragment declares "runtimes": ["claude"]. Its lock records the runtimes it was
// installed for. The update runs through its bundle seam; the doctor runs the work-doctor engine
// over the project's work tree with the practice lane's own facts, read from the project.

const scopedNote = (id, runtimes) => fragment(id, "notes", "demo.notes", { file: "fragments/notes/claude.md" }, { runtimes });
const notesMembers = () => [demoMember(), scopedNote("notes-demo", ["claude"])];
const NOTES_FILES = { ...SCOPED_FILES, "templates/notes/EXAMPLES.md": "# Notes map\n" };
const FIRST_CLASS = `package:${FIRST}`;

function notesDescriptor(members = notesMembers()) {
  const doc = { practices: [notesPractice()], members };
  const readFragment = (assetClass) => (assetClass === FIRST_CLASS ? structuredClone(doc) : JSON.parse(readAssetText(assetClass, "bundle.json")));
  return readDescriptor({ practices: [...PRACTICES, contribution(FIRST)], readFragment });
}
function notesReadText(assetClass, file) {
  if (assetClass !== FIRST_CLASS) return readAssetText(assetClass, file);
  if (!Object.hasOwn(NOTES_FILES, file)) throw Object.assign(new Error(`ENOENT: ${file}`), { code: "ENOENT" });
  return NOTES_FILES[file];
}

// NOTES, installed for `runtimes`, with `work` as its config's work section.
function NOTES(runtimes = ["claude"], work = undefined) {
  const where = scratch("notes");
  setWork(where, work);
  writeJson(lockPath(where), { work: { runtimes, files: [], practices: {} } });
  return where;
}
const notesOn = { notes: { enabled: true } };

async function notesUpdate(where, members) {
  const descriptor = notesDescriptor(members);
  const bundleOverride = (config) => only(loadBundle({ descriptor, config, readText: notesReadText }), "demo");
  return updateWork({ targetDir: where.project, bundleOverride, dryRun: true });
}

// The work tree NOTES's scoped doctor runs walk: one milestone with one story.
function notesWorkTree(where) {
  const milestone = path.join(where.project, "wiki", "work", "01_milestone_first");
  const story = path.join(milestone, "stories", "00_story_one");
  mkdirSync(path.join(story, "tasks"), { recursive: true });
  writeFileSync(path.join(milestone, "SPEC.md"), "---\ntype: milestone\nnumber: 01\nslug: first\ntitle: first\nstatus: not-started\ncreated: 2026-11-26\nupdated: 2026-11-26\n---\n# first\n");
  writeFileSync(path.join(story, "STORY.md"), "---\ntype: story\nnumber: 00\nslug: one\ntitle: one\nparent: 01\nstatus: not-started\ncreated: 2026-11-26\nupdated: 2026-11-26\n---\n# one\n");
  return path.join(where.project, "wiki", "work");
}

// The "practice-no-effect" findings of the doctor in NOTES, for the whole stream or `scope`.
async function notesNoEffect(where, { scope = null, members } = {}) {
  const descriptor = notesDescriptor(members);
  const { readPracticeRenderFacts, practiceRenderGroup } = assembleWorkDoctorPractices({ descriptor: () => descriptor });
  const facts = await readPracticeRenderFacts(where.project);
  const { doctorWork } = createWorkDoctor({ projectExecution: () => ({}), readRuns: async () => [], diagramsGroup: () => [] });
  const findings = await doctorWork(notesWorkTree(where), {}, scope, { groups: [practiceRenderGroup], extensions: { practiceRender: facts } });
  return findings.filter((finding) => finding.code === PRACTICE_NO_EFFECT);
}

const t198 = (name, run) => ({ name: `198/00 task 02 · ${name}`, run });

const scopedPracticeTests = [
  t198("E9 · the list names the runtimes a scoped practice is for", async () => {
    const { practices } = await notesUpdate(NOTES());
    const text = practiceLines(practices).join("\n");
    assert.ok(listed(text, "notes").line.endsWith("for claude"), listed(text, "notes").line);
    assert.ok(listed(text, "discovery").line.endsWith(DISCOVERY_KEY), listed(text, "discovery").line);
    const byId = new Map(practices.map((practice) => [practice.id, practice]));
    assert.deepEqual(byId.get("notes").runtimes, ["claude"]);
    assert.ok(!Object.hasOwn(byId.get("discovery"), "runtimes"), "the entry for discovery holds no runtimes");
  }),
  t198("E10 · the doctor says once that an on practice reaches none of the project's runtimes", async () => {
    const findings = await notesNoEffect(NOTES(["codex"], notesOn));
    assert.equal(findings.length, 1, JSON.stringify(findings));
    const [finding] = findings;
    assert.equal(finding.severity, "warn");
    for (const named of ['"notes"', "claude", "codex", "reaches none of the runtimes this project renders"]) assert.ok(finding.message.includes(named), `names ${named}: ${finding.message}`);
  }),
  t198("E11 · a project that renders one of the practice's runtimes hears nothing", async () => {
    assert.deepEqual(await notesNoEffect(NOTES(["claude", "codex"], notesOn)), []);
  }),
  ...[
    ['one fragment for "claude" and one for "opencode"', () => [demoMember(), scopedNote("notes-demo", ["claude"]), scopedNote("notes-demo-oc", ["opencode"])], ["claude", "opencode"]],
    ['one fragment for "opencode" and one for "claude", declared in that order', () => [demoMember(), scopedNote("notes-demo-oc", ["opencode"]), scopedNote("notes-demo", ["claude"])], ["claude", "opencode"]],
    ["one Claude-only fragment and one unscoped fragment", () => [demoMember(), scopedNote("notes-demo", ["claude"]), fragment("notes-all", "notes", "demo.notes", { file: "one.md", variants: { codex: { file: "one.md" } } })], null],
    ["one Claude-only fragment and a template variant", () => [demoMember(), scopedNote("notes-demo", ["claude"]), variantMember("notes")], null],
  ].map(([members, declare, runtimes]) => t198(`which practices the list names runtimes for — ${members}`, async () => {
    const { practices } = await notesUpdate(NOTES(), declare());
    const notes = practices.find((practice) => practice.id === "notes");
    if (runtimes) assert.deepEqual(notes.runtimes, runtimes);
    else assert.ok(!Object.hasOwn(notes, "runtimes"), JSON.stringify(notes));
  })),
  ...[
    [["codex"], false, 0],
    [["codex", "opencode"], true, 1],
    [["opencode"], true, 1],
    [["claude"], true, 0],
  ].map(([installed, state, count]) => t198(`the doctor stays quiet unless the practice is on and reaches none of the project's runtimes — installed for ${installed.join(", ")}, ${state}`, async () => {
    assert.equal((await notesNoEffect(NOTES(installed, { notes: { enabled: state } }))).length, count);
  })),
  t198("the finding is told once for a scoped doctor run", async () => {
    const where = NOTES(["codex"], notesOn);
    assert.equal((await notesNoEffect(where, { scope: "01/00" })).length, 1, "a story's scope reports it once");
    assert.equal((await notesNoEffect(where, { scope: "01" })).length, 1, "a milestone's scope reports it once");
  }),
  t198("an unscoped practice is never reported as having no effect", async () => {
    const findings = await notesNoEffect(NOTES(["codex"], examplesSetTo(true)));
    assert.deepEqual(findings.filter((finding) => finding.message.includes("discovery")), []);
    assert.deepEqual(findings, []);
  }),
];

// ── 225/01 task 02 — the doctor reports a practice whose role prose reaches no version 2 session ──
//
// Covers the @executable scenarios of milestone 225 / story 01's
//   tasks/02_doctor-reports-brief-only-prose.feature
// and task 01's "a twin does not widen the runtimes a practice reaches". "PLANTED" is a scratch
// project whose bundle is the shipped one with the fixture package FIRST registered beside the
// shipped practice packages: the practice "planted", whose brief fragment fills the aof-architect
// brief and which may declare a version 2 fragment. Its lock records the runtimes it renders and its
// own config sets "version". The doctor runs the work-doctor engine with the lane's own facts.

const PLANTED_KEY = "work.planted.enabled";
const plantedPractice = () => notesPractice([PLANTED_KEY], "planted");
const plantedBrief = (runtimes) => ({ id: "planted-architect", kind: "fragment", practice: "planted", target: "agent:aof-architect", slot: "ownership.examples", file: "planted.md", ...(runtimes ? { runtimes } : {}) });
const plantedTwin = (runtimes) => ({ id: "planted-v2", kind: "fragment", practice: "planted", target: "command:refine", slot: "contract.discovery", promptVersions: [2], runtimes, file: "planted-v2.md" });

function plantedDescriptor(members) {
  const doc = { practices: [plantedPractice()], members };
  const readFragment = (assetClass) => (assetClass === FIRST_CLASS ? structuredClone(doc) : JSON.parse(readAssetText(assetClass, "bundle.json")));
  return readDescriptor({ practices: [...PRACTICES, contribution(FIRST)], readFragment });
}

// A scratch project at prompt `version` that renders `runtimes`, with `work` as its config's work.
function versioned(version, runtimes, work = {}) {
  const where = scratch("v2");
  writeJson(configPath(where), { name: "p", resources: [], version: String(version), work });
  writeJson(lockPath(where), { work: { runtimes, files: [], practices: {} } });
  return where;
}

// The doctor's findings of `code` in `where`, with `descriptor` as the declared bundle.
async function laneFindings(where, descriptor = readDescriptor(), code = PRACTICE_BRIEF_ONLY) {
  const { readPracticeRenderFacts, practiceRenderGroup } = assembleWorkDoctorPractices({ descriptor: () => descriptor });
  const facts = await readPracticeRenderFacts(where.project);
  const { doctorWork } = createWorkDoctor({ projectExecution: () => ({}), readRuns: async () => [], diagramsGroup: () => [] });
  const findings = await doctorWork(notesWorkTree(where), {}, null, { groups: [practiceRenderGroup], extensions: { practiceRender: facts } });
  return findings.filter((finding) => finding.code === code);
}
const plantedOn = (state = true) => ({ planted: { enabled: state } });
const RUNTIME_SETS = { "Claude Code": ["claude"], OpenCode: ["opencode"], "Claude, Codex": ["claude", "codex"], Codex: ["codex"], "Claude, OpenCode": ["claude", "opencode"] };
const t225 = (task, name, run) => ({ name: `225/01 task ${task} · ${name}`, run });

const briefOnlyTests = [
  t225("02", "a practice package with a brief fragment and no version 2 fragment is reported", async () => {
    const findings = await laneFindings(versioned(2, ["claude"], plantedOn()), plantedDescriptor([plantedBrief()]));
    assert.equal(findings.length, 1, JSON.stringify(findings));
    const [finding] = findings;
    assert.equal(finding.code, "practice-brief-only");
    assert.equal(finding.severity, "warn");
    for (const named of ['"planted"', "the aof-architect brief", "Claude Code", "a version 2 session reads no brief"]) assert.ok(finding.message.includes(named), `names ${named}: ${finding.message}`);
  }),
  ...[
    [2, "Claude Code", true, null, null, ["Claude Code"]],
    [2, "OpenCode", true, null, null, ["OpenCode"]],
    [2, "Claude, Codex", true, null, null, ["Claude Code"]],
    [2, "Codex", true, null, null, []],
    [2, "Claude Code", false, null, null, []],
    [1, "Claude Code", true, null, null, []],
    [2, "Claude Code", true, null, ["claude"], []],
    [2, "Claude, OpenCode", true, null, ["claude"], ["OpenCode"]],
    [2, "OpenCode", true, ["claude"], null, []],
  ].map(([version, runtimes, state, briefRuntimes, twinRuntimes, reported]) => t225("02", `when practice-brief-only is reported — version ${version}, ${runtimes}, ${state ? "on" : "off"}, a brief for ${briefRuntimes ? "Claude only" : "every runtime"}, ${twinRuntimes ? "a version 2 fragment for Claude Code" : "no version 2 fragment"}: ${reported.length > 0 ? `reported, naming ${reported.join(", ")} only` : "not reported"}`, async () => {
    const members = [plantedBrief(briefRuntimes ?? undefined), ...(twinRuntimes ? [plantedTwin(twinRuntimes)] : [])];
    const findings = await laneFindings(versioned(version, RUNTIME_SETS[runtimes], plantedOn(state)), plantedDescriptor(members));
    const named = Object.keys(RUNTIME_SETS).filter((name) => !name.includes(",")).filter((name) => name !== "Codex");
    assert.equal(findings.length, reported.length, JSON.stringify(findings));
    for (const [index, runtime] of reported.entries()) {
      assert.ok(findings[index].message.includes(runtime), `names ${runtime}: ${findings[index].message}`);
      for (const other of named.filter((name) => name !== runtime)) assert.ok(!findings[index].message.includes(other), `names ${runtime} only: ${findings[index].message}`);
    }
  })),
  t225("02", "the bundled practices report nothing once their twins ship", async () => {
    const descriptor = readDescriptor();
    const every = practiceOn(descriptor.practices).work;
    assert.deepEqual(await laneFindings(versioned(2, ["claude", "opencode"], every)), []);
    // The same project without the twins is told, which is what makes the empty answer mean something.
    const withoutTwins = { ...descriptor, members: descriptor.members.filter((member) => member.promptVersions === undefined) };
    const told = await laneFindings(versioned(2, ["claude", "opencode"], every), withoutTwins);
    assert.deepEqual([...new Set(told.map((finding) => finding.message.match(/^practice "([^"]+)"/u)[1]))].sort(), ["design-system", "discovery", "operator-aware"]);
  }),
  t225("02", "a version 1 project's doctor output is unchanged", async () => {
    const descriptor = readDescriptor();
    const where = versioned(1, ["claude", "opencode"], practiceOn(descriptor.practices).work);
    const { readPracticeRenderFacts } = assembleWorkDoctorPractices({ descriptor: () => descriptor });
    const facts = await readPracticeRenderFacts(where.project);
    // The facts as the lane read them before this change: no version, and no briefs or twins.
    const { promptVersion: _version, runtimeNames: _names, ...before } = facts;
    before.practices = facts.practices.map(({ briefs: _briefs, twins: _twins, ...practice }) => practice);
    assert.deepEqual(practiceRenderFindings(facts, "/w"), practiceRenderFindings(before, "/w"));
    assert.ok(!practiceRenderFindings(facts, "/w").some((finding) => finding.code === PRACTICE_BRIEF_ONLY));
  }),
  t225("02", "the lane stays pure, reading the prompt version from the project's own config", async () => {
    const { readPracticeRenderFacts } = assembleWorkDoctorPractices({ descriptor: () => plantedDescriptor([plantedBrief()]) });
    for (const [version, read] of [["2", 2], [2, 2], ["1", 1], ["v2", 1]]) {
      const where = versioned(1, ["claude"], plantedOn());
      writeJson(configPath(where), { name: "p", resources: [], version, work: plantedOn() });
      assert.equal((await readPracticeRenderFacts(where.project)).promptVersion, read, `"version": ${JSON.stringify(version)} reads as ${read}`);
    }
    const facts = await readPracticeRenderFacts(versioned(2, ["claude"], plantedOn()).project);
    const frozen = structuredClone(facts);
    const findings = practiceRenderFindings(frozen, "/w");
    assert.deepEqual(findings.filter((finding) => finding.code === PRACTICE_BRIEF_ONLY).length, 1, "decided from the facts alone");
    assert.deepEqual(frozen, facts, "the judgement changes nothing it was handed");
    const source = readFileSync(path.join(repoRoot, "packages", "core", "src", "work", "bundle-compose.mjs"), "utf8");
    assert.doesNotMatch(source, /^import /mu, "the judgement's module imports nothing, so it reads no disk");
    const binding = readFileSync(path.join(repoRoot, "packages", "core", "src", "application", "bindings", "work", "doctor-practices.mjs"), "utf8");
    assert.match(binding, /promptVersion: promptVersionFromConfig\(config\)/u, "the version is read through promptVersionFromConfig");
  }),
  // task 01 — a twin does not widen the runtimes a practice reaches. The scenario's own example is
  // design-system, but design-system ships a template variant, which reaches every runtime, so no
  // shipped practice reports runtimes and none is told "practice-no-effect" (flagged in STATE.md).
  // The shipped leg holds that the twins change that answer at neither version; the scoped leg is
  // 198's Claude-only "notes" practice, given a Claude-only twin.
  t225("01", "a twin does not widen the runtimes a practice reaches", async () => {
    const descriptor = readDescriptor();
    const order = ["claude", "codex", "opencode"];
    const withoutTwins = descriptor.members.filter((member) => member.promptVersions === undefined);
    for (const members of [descriptor.members, applyPromptVersion(descriptor, { version: "2" }).members]) {
      assert.deepEqual([...practiceRuntimes(members, order)], [...practiceRuntimes(withoutTwins, order)], "the twins change no shipped practice's runtimes");
    }
    const where = versioned(1, ["opencode"], { ui: { designSystem: { enabled: true } } });
    const told = async (declared) => (await laneFindings(where, declared, PRACTICE_NO_EFFECT)).map((finding) => finding.message);
    assert.deepEqual(await told(descriptor), await told({ ...descriptor, members: withoutTwins }), "an OpenCode-only version 1 project with design-system on is told what it was told before the twins");
    const twin = { id: "notes-v2", kind: "fragment", practice: "notes", target: "command:refine", slot: "contract.discovery", promptVersions: [2], runtimes: ["claude"], file: "fragments/notes/claude.md" };
    const scoped = [...notesMembers(), twin];
    assert.deepEqual(practiceRuntimes(scoped, order).get("notes"), ["claude"], "a Claude-only twin leaves a Claude-only practice Claude-only");
    assert.equal((await notesNoEffect(NOTES(["opencode"], notesOn), { members: scoped })).length, 1, "an OpenCode-only project with that practice on is still told practice-no-effect");
  }),
];

export const practiceRenderLaneTests = [...listTests, ...staleTests, ...unrecordedTests, ...groupTests, ...scopedPracticeTests, ...briefOnlyTests];

