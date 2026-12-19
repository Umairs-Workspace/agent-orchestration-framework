import { assets } from "./support/assets-services.mjs";
// Traceability wiring for milestone 01 / story 01 `work-init`.
//
// Every @executable scenario AND every Scenario-Outline Examples row across the
// story's four task features is covered here, exercised against the REAL init
// implementation (`initWork` in ../packages/core/src/work/init.mjs) which is itself a thin
// orchestrator over the locked engine (no drift logic authored in tests):
//
//   00_render-bundle-into-repo.feature — renders supported members; --dry-run
//        writes nothing; a directory arg targets that directory, not cwd
//   01_stamp-and-manifest.feature      — frontmatter/comment stamps + lock-v2
//        install manifest as the `work` SECTION of the unified .aof/aof.lock.json
//        (never a separate .aof/aof.work.lock.json) — ADR-009
//   02_runtime-selection.feature       — --runtime selects; codex commands are
//        reported not-installable per the capability matrix
//   03_init-guard-and-force.feature    — first-install guard + --force re-render
//
// Milestone 193 / story 03 / task 01 (193/ADR-006 §4) — `aof work init-config` writes the operator's
// own words: tests/`operatorWordsTests` below, driven through the CLI over a scratch project and
// its own global home, named through `AOF_GLOBAL_HOME`.
//
// Story 02 / task 01 (ADR-009, unified lock) @executable scenarios are folded in
// here too: the work manifest is the `work` section of aof.lock.json, no separate
// aof.work.lock.json is written, and writing the `work` section preserves the
// foreign asset/`planning` sections.
import assert from "node:assert/strict";
import { mkdtemp, rm, readFile, writeFile, mkdir, readdir, realpath, symlink } from "node:fs/promises";
import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { assembleCommandsInitUpdate } from "../src/application/bindings/commands/init-update.mjs";
const initWork = assets.work.init.initWork;
const workLockPath = assets.work.init.workLockPath;
import { loadBundle } from "../src/work/bundle.mjs";

// ADR-009: the install manifest is the `work` SECTION of the unified lock. Read the
// section the same way every reader does (the top-level lock JSON's `.work` key).
async function readWorkSection(repo) {
  const lock = JSON.parse(await readFile(workLockPath(repo), "utf8"));
  return lock.work;
}

async function lockFileNames(repo) {
  return (await readdir(path.join(repo, ".aof"))).filter((name) => name.endsWith(".lock.json"));
}

// A pre-existing unified lock carrying foreign sections (asset fields + a
// `planning` section) that `work init`/`update` must preserve byte-intact.
function seededForeignLock() {
  return {
    version: 2,
    generatedAt: "2026-06-19T00:00:00.000Z",
    runtimes: ["claude"],
    files: [
      {
        path: ".claude/agents/own-resource.md",
        runtime: "claude",
        resource: { id: "own-resource", kind: "agent" },
        hash: "sha256:" + "c".repeat(64),
        generatedAt: "2026-06-19T00:00:00.000Z"
      }
    ],
    packages: [],
    frameworks: [],
    frameworkInstallAttempts: [],
    planning: {
      generatedAt: "2026-06-19T00:00:00.000Z",
      source: "phuryn/pm-skills",
      marketplaceName: "pm-skills",
      marketplaceVersion: "2.0.0",
      sha: "d384f0c9eb81fe74656a4f6da168587836939edb",
      runtime: "claude",
      plugins: [{ name: "pm-execution", marketplace: "pm-skills" }],
      codex: null
    }
  };
}

async function tempRepo(prefix = "aof-init-test-") {
  return mkdtemp(path.join(os.tmpdir(), prefix));
}

function p(dir, ...rel) {
  return path.join(dir, ...rel);
}

async function listFilesRecursive(dir) {
  const out = [];
  async function walk(current) {
    let entries;
    try {
      entries = await readdir(current, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) await walk(full);
      else out.push(full);
    }
  }
  await walk(dir);
  return out;
}

const FRONTMATTER_STAMP = "aof-generated: true";
const TEMPLATE_MARKER = "<!-- aof-generated: bundle -->";

// ══ 193/03 · 01_init-config-writes-the-operators-own-words.feature ══
const CLI_PATH = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "bin", "aof.mjs");
const ABSENT = Symbol("absent");
const BAD = "operator-profile-bad-value";

// A scratch project whose `work.operator` is `operator` (or none), and its own global home, empty.
// 199 Q2 moved the profile's default home to the uncommitted local file; these cases read the
// project's file, so they ask for it with `--project` (199's own cases cover the default).
async function withWords({ operator = ABSENT } = {}, body) {
  const root = await mkdtemp(path.join(os.tmpdir(), "aof-operator-words-"));
  const project = path.join(root, "P");
  const home = path.join(root, "home");
  try {
    await mkdir(path.join(project, ".aof"), { recursive: true });
    await mkdir(home, { recursive: true });
    const configPath = path.join(project, ".aof", "aof.config.json");
    const globalPath = path.join(home, "aof.config.json");
    const work = { dir: "./wiki/work", examples: { enabled: true }, tags: { layers: ["@cli"] }, ...(operator === ABSENT ? {} : { operator }) };
    await writeFile(configPath, JSON.stringify({ name: "fixture", resources: [], memory: { backend: "local" }, work }, null, 2), "utf8");
    const env = { ...process.env, AOF_GLOBAL_HOME: home, NODE_NO_WARNINGS: "1" };
    const cli = (...args) => {
      const result = spawnSync(process.execPath, [CLI_PATH, ...args], { cwd: project, encoding: "utf8", env });
      let json = null;
      try { json = JSON.parse(result.stdout); } catch { json = null; }
      return { status: result.status, stdout: result.stdout ?? "", stderr: result.stderr ?? "", json };
    };
    const read = async (file) => (existsSync(file) ? readFile(file, "utf8") : null);
    await body({
      project, home, configPath, globalPath, cli,
      bytes: async () => [await read(configPath), await read(globalPath)],
      config: async () => JSON.parse(await readFile(configPath, "utf8")),
      global: async () => JSON.parse(await readFile(globalPath, "utf8")),
    });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

const ROLE_501 = "r".repeat(501);
const FLAG_ROWS = [
  ["--expertise fraud=expert,tenancy-law=new", ["--expertise", "fraud=expert,tenancy-law=new"], { expertise: { fraud: "expert", "tenancy-law": "new" } }],
  ["--expertise fraud=expert --operator-role \"B\"", ["--expertise", "fraud=expert", "--operator-role", "B"], { role: "B", expertise: { fraud: "expert" } }],
  ["--expertise fraud", ["--expertise", "fraud"], BAD],
  ["--expertise Fraud=expert", ["--expertise", "Fraud=expert"], BAD],
  ["--expertise fraud=expert,fraud=new", ["--expertise", "fraud=expert,fraud=new"], BAD],
  ["--operator-role \"\"", ["--operator-role", ""], BAD],
  ["--operator-role with 501 characters", ["--operator-role", ROLE_501], BAD],
  ["--global --layers @cli", ["--global", "--layers", "@cli"], "global-only"],
  ["--operator-aware on --operator-role \"B\", with discovery on", ["--operator-aware", "on", "--operator-role", "B"], { role: "B", switchOn: true }],
  ["--global with no profile flag", ["--global"], "global-only"],
];

const operatorWordsTests = [
  {
    name: "193/03 01 E4 · one level is corrected and the rest is left alone",
    run: () => withWords({ operator: { role: "B", expertise: { fraud: "new", "tenancy-law": "expert" } } }, async (fx) => {
      const before = await fx.config();
      const written = fx.cli("work", "init-config", "--project", "--expertise", "fraud=working", "--json");
      assert.equal(written.status, 0, written.stdout || written.stderr);
      const after = await fx.config();
      assert.deepEqual(after.work.operator, { role: "B", expertise: { fraud: "working", "tenancy-law": "expert" } });
      delete after.work.operator;
      delete before.work.operator;
      assert.deepEqual(after, before, "every other key of the config is unchanged");
    }),
  },
  {
    name: "193/03 01 E5 · the machine-wide default is written to the global file only",
    run: () => withWords({}, async (fx) => {
      const projectBefore = await readFile(fx.configPath);
      const written = fx.cli("work", "init-config", "--global", "--operator-role", "A", "--json");
      assert.equal(written.status, 0, written.stdout || written.stderr);
      assert.equal((await fx.global()).work.operator.role, "A");
      assert.ok((await readFile(fx.configPath)).equals(projectBefore), "the project's config file is byte-for-byte what it was");
      const validated = fx.cli("assets", "validate", "--global", "--json");
      assert.equal(validated.json?.valid, true, validated.stdout || validated.stderr);
    }),
  },
  {
    name: "193/03 01 E6 · a level outside the three is refused before anything is written",
    run: () => withWords({}, async (fx) => {
      const before = await fx.bytes();
      const refused = fx.cli("work", "init-config", "--expertise", "fraud=guru", "--json");
      assert.notEqual(refused.status, 0);
      assert.equal(refused.json?.code, BAD, refused.stdout || refused.stderr);
      for (const level of ["expert", "working", "new"]) assert.ok(refused.json.error.includes(`"${level}"`), refused.json.error);
      assert.deepEqual(await fx.bytes(), before, "neither config file has changed");
    }),
  },
  {
    name: "193/03 01 a role is stored exactly as it was given",
    run: () => withWords({}, async (fx) => {
      const role = "I build the software for a fraud team. I am not a fraud analyst.";
      const written = fx.cli("work", "init-config", "--project", "--operator-role", role, "--json");
      assert.equal(written.status, 0, written.stdout || written.stderr);
      assert.equal((await fx.config()).work.operator.role, role);
      assert.equal(written.json?.profileWritten, "project");
    }),
  },
  {
    name: "193/03 01 a run with no profile flag leaves the profile alone",
    run: () => withWords({ operator: { role: "B" } }, async (fx) => {
      const written = fx.cli("work", "init-config", "--layers", "@cli", "--json");
      assert.equal(written.status, 0, written.stdout || written.stderr);
      assert.deepEqual((await fx.config()).work.operator, { role: "B" });
      assert.equal(written.json?.profileWritten, null);
    }),
  },
  {
    name: "193/03 01 what the profile flags accept (outline: 10 flag sets)",
    run: async () => {
      for (const [label, flags, outcome] of FLAG_ROWS) {
        await withWords({}, async (fx) => {
          const before = await fx.bytes();
          const ran = fx.cli("work", "init-config", ...(typeof outcome === "object" ? ["--project"] : []), ...flags, "--json");
          if (outcome === BAD || outcome === "global-only") {
            assert.notEqual(ran.status, 0, `${label}: refused`);
            if (outcome === BAD) assert.equal(ran.json?.code, BAD, `${label}: ${ran.stdout || ran.stderr}`);
            else assert.match(ran.json?.error ?? "", /--global writes the operator profile only/, `${label}: ${ran.stdout || ran.stderr}`);
            assert.deepEqual(await fx.bytes(), before, `${label}: writes nothing`);
            return;
          }
          assert.equal(ran.status, 0, `${label}: ${ran.stdout || ran.stderr}`);
          const { work } = await fx.config();
          const { switchOn, ...profile } = outcome;
          assert.deepEqual(work.operator, profile, `${label}: the profile written`);
          if (switchOn) assert.equal(work.examples.operatorAware, true, `${label}: the switch is on`);
        });
      }
    },
  },
  {
    name: "193/03 01 the global flag creates a valid file where there is none",
    run: () => withWords({}, async (fx) => {
      assert.equal(existsSync(fx.globalPath), false);
      const written = fx.cli("work", "init-config", "--global", "--expertise", "fraud=expert", "--json");
      assert.equal(written.status, 0, written.stdout || written.stderr);
      assert.deepEqual((await fx.global()).work.operator.expertise, { fraud: "expert" });
      const validated = fx.cli("assets", "validate", "--global", "--json");
      assert.equal(validated.json?.valid, true, validated.stdout || validated.stderr);
      assert.equal(validated.json?.errors, 0);
    }),
  },
  {
    name: "193/03 01 what the verb wrote is what the resolver reads",
    run: () => withWords({}, async (fx) => {
      const written = fx.cli("work", "init-config", "--project", "--operator-role", "B", "--expertise", "fraud=working");
      assert.equal(written.status, 0, written.stdout || written.stderr);
      const operator = fx.cli("project", "show", "--json").json?.operator;
      assert.deepEqual([operator?.role, operator?.roleSource], ["B", "project"]);
      assert.deepEqual(operator.expertise, [{ domain: "fraud", level: "working", source: "project" }]);
    }),
  },
  {
    name: "193/03 01 the verb's usage names the four flags",
    run: () => {
      const { workInitConfigCommand } = assembleCommandsInitUpdate({ workInitServices: assets.work.init, workMemoryServices: { MEMORY_BACKEND_CONFIG_PATH: "memory.backend" } });
      const { usage, flags } = workInitConfigCommand.cli.spec;
      for (const flag of ["--operator-aware", "--operator-role", "--expertise", "--global"]) assert.ok(usage.includes(flag), `the usage names ${flag}: ${usage}`);
      for (const key of ["operatorAware", "operatorRole", "expertise", "global"]) assert.ok(flags[key], `the spec declares ${key}`);
    },
  },
];

// Drive the public command with no access to the developer's runtime homes.
async function withHarness(body) {
  const root = await realpath(await tempRepo("aof-harness-"));
  const project = p(root, "project");
  const home = p(root, "home");
  const env = { ...process.env, HOME: home, USERPROFILE: home, AOF_GLOBAL_HOME: p(home, ".aof"),
    CLAUDE_CONFIG_DIR: p(home, ".claude"), CODEX_HOME: p(home, ".codex") };
  async function write(file, content) {
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, content);
  }
  const cli = (...args) => {
    const proc = spawnSync(process.execPath, [CLI_PATH, "harness", ...args, "--json"],
      { cwd: project, env, encoding: "utf8", timeout: 30000, maxBuffer: 2 ** 22 });
    assert.ifError(proc.error);
    assert.equal(proc.status, 0, proc.stderr || proc.stdout.slice(0, 500));
    return JSON.parse(proc.stdout);
  };
  try {
    await mkdir(project);
    await mkdir(home);
    await body({ project, home, cli, write, root });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

const harnessTests = [
  {
    name: "241/02 E2 · inventory warns about both stale and missing procedures without updating them",
    run: () => withHarness(async ({ project, cli, write }) => {
      cli("init", "--runtime", "claude,codex");
      const inspect = () => cli("review", "--inventory");
      assert.deepEqual(inspect().warnings, []);
      const claude = p(project, ".claude/commands/aof/build-harness.md");
      const codex = p(project, ".agents/skills/aof-retrospective/procedure.md");
      await write(claude, (await readFile(claude, "utf8")).replace(/\r?\n/g, "\r\n"));
      assert.deepEqual(inspect().warnings, []);
      await write(claude, "operator edit");
      await rm(codex);
      const { warnings } = inspect();
      assert.equal(warnings.length, 2);
      assert.ok(warnings.some(line => line.includes("build-harness.md differs")));
      assert.ok(warnings.some(line => line.includes("aof-retrospective/procedure.md is missing")));
      assert.ok(warnings.every(line => line.includes("aof work update --dry-run")));
      assert.equal(await readFile(claude, "utf8"), "operator edit");
      assert.equal(existsSync(codex), false);
    }),
  },
  {
    name: "build-harness/inventory distinguishes bundle setup, project lessons and unreadable protections without scanning history",
    run: () => withHarness(async ({ project, home, cli, write }) => {
      const inspect = () => cli("review", "--inventory");
      assert.equal(inspect().state, "empty");
      assert.deepEqual(await readdir(project), []);
      cli("init");
      assert.deepEqual(inspect().choices, ["Build", "Cancel"]);
      const folder = p(project, "wiki/work/01_milestone_cart");
      await write(p(folder, "OUTCOME.md"), "## Lessons\n\n### R1 · A confidential title\n- **Promoted to:** none\n");
      const known = inspect();
      assert.deepEqual(known.choices, ["Extend", "Review", "Cancel"]);
      assert.equal(known.samples.lessons[0].source, "01/R1");
      assert.doesNotMatch(JSON.stringify(known), /confidential|sessions|USER_ACTIVITY/);
      await write(p(project, ".aof/guardrails/01-R1.json"), "not valid");
      assert.equal(inspect().state, "incomplete");
      assert.deepEqual(inspect().choices, ["Review", "Cancel"]);
      assert.throws(() => cli("review", "--inventory", "--sessions"), /either/);
      assert.throws(() => cli("init", "--sessions"), /either/);
      assert.deepEqual(await readdir(home), []);
    }),
  },
  {
    name: "build-harness/session windows include implicit corrections in order and require an exact private reference",
    run: () => withHarness(async ({ project, home, cli, write }) => {
      const folder = p(home, ".claude/projects", project.replace(/[^a-z0-9]/gi, "-"));
      const file = p(folder, "conversation.jsonl");
      const turn = (type, content, cwd = project) => JSON.stringify({ type, cwd, message: { role: type, content } });
      const rows = [turn("assistant", "The generic default is now blue."), turn("user", "Blue belongs to Oak alone."),
        turn("user", "That one can be blue.", project + "2"), turn("user", "password: sample"),
        turn("user", "The shared canvas stays neutral."), turn("user", "/aof:build-harness")];
      await write(file, rows.join("\n"));
      const codex = p(home, ".codex/sessions/2026/12/01/c.jsonl");
      await write(codex, [JSON.stringify({ type: "session_meta", payload: { cwd: project } }),
        ...Array.from({ length: 13 }, (_, i) => JSON.stringify({ type: "event_msg", payload: { type: "user_message", message: "cotton " + i } }))].join("\n"));
      const index = cli("review", "--sessions");
      assert.deepEqual(index.sessions.map(row => row.available), [2, 12]);
      assert.doesNotMatch(JSON.stringify(index), /blue|cotton|Oak|jsonl|sample/i);
      const [{ id }, second] = index.sessions;
      assert.equal(second.omitted, 1);
      assert.equal(cli("evidence", second.id).excerpt.turns[0].user, "cotton 1");
      const excerpt = cli("evidence", id).excerpt;
      assert.equal(excerpt.turns[0].precedingAssistant, "The generic default is now blue.");
      assert.deepEqual(excerpt.turns.map(t => t.user), ["Blue belongs to Oak alone.", "The shared canvas stays neutral."]);
      assert.throws(() => cli("evidence", id, "--runtime", "codex"), /unavailable/);
      await write(file, rows.join("\n").replace("Oak", "Pine"));
      assert.throws(() => cli("evidence", id), /unavailable/);
      assert.deepEqual(await readdir(project), []);
    }),
  },
  {
    name: "init-harness/rejects the removed account installer without touching runtime homes",
    run: () => withHarness(async ({ project, home, cli }) => {
      assert.throws(() => cli("install"), /harness action/);
      assert.throws(() => cli("install", "--dry-run"), /harness action/);
      assert.deepEqual(await readdir(home), []);
      assert.deepEqual(await readdir(project), []);
    }),
  },
  {
    name: "init-harness/project previews, initializes both runtimes, keeps config and reports partial installs",
    run: () => withHarness(async ({ project, home, cli, write }) => {
      const preview = cli("init", "--dry-run");
      assert.equal(preview.installation, "new");
      assert.ok(preview.actions.length > 10);
      assert.deepEqual(await readdir(project), []);
      const result = cli("init");
      assert.equal(result.mode, "project");
      assert.deepEqual(await readdir(home), []);
      assert.equal(result.backend, "local");
      const config = p(project, ".aof/aof.config.json"), lock = p(project, ".aof/aof.lock.json");
      assert.equal(JSON.parse(await readFile(config)).memory.backend, "local");
      const manifest = await readFile(lock, "utf8");
      assert.deepEqual(JSON.parse(manifest).work.runtimes, ["claude", "codex"]);
      const escaped = JSON.stringify({ work: { dir: "../outside" } });
      await write(config, escaped);
      assert.throws(() => cli("init", "--dry-run"), /outside/);
      assert.throws(() => cli("init"), /outside/);
      assert.equal(await readFile(config, "utf8"), escaped);
      assert.equal(await readFile(lock, "utf8"), manifest);
      const custom = JSON.stringify({ memory: { backend: "graphify" }, work: { dir: "./items" }, custom: 1 });
      await write(config, custom);
      assert.equal(cli("init").installation, "existing");
      assert.equal(await readFile(lock, "utf8"), manifest);
      assert.equal(await readFile(config, "utf8"), custom);
      await rm(p(project, JSON.parse(manifest).work.files[0].path));
      assert.throws(() => cli("init"), /conflicts|existing/);
      assert.equal(await readFile(lock, "utf8"), manifest);
    }),
  },
  {
    name: "init-harness/refuses to overwrite an operator command or follow a linked output",
    run: () => withHarness(async ({ project, cli, write, home }) => {
      const file = p(project, ".claude/commands/aof/init.md");
      await write(file, "mine");
      assert.throws(() => cli("init", "--runtime", "claude"), /conflicts|new/);
      assert.equal(await readFile(file, "utf8"), "mine");
      assert.deepEqual(await readdir(project), [".claude"]);
      const outside = p(project, "other");
      await write(p(outside, ".aof/aof.config.json"), JSON.stringify({ work: { dir: home } }));
      assert.throws(() => cli("init", outside), /outside/);
      assert.deepEqual(await readdir(outside), [".aof"]);
      await symlink(home, p(project, ".aof"), "junction");
      assert.throws(() => cli("init"), /safely write/);
      assert.deepEqual(await readdir(home), []);
    }),
  },
  {
    name: "init-harness/review scopes both transcript formats and only discloses an explicitly selected excerpt",
    run: () => withHarness(async ({ project, home, cli, write, root }) => {
      const jsonl = (...rows) => rows.map(row => JSON.stringify(row)).join("\n") + "\n";
      const claude = p(home, ".claude/projects", project.replace(/[^a-z0-9]/gi, "-"));
      const codex = p(home, ".codex/sessions/2026/12/01");
      const human = (content, cwd = project) => ({ type: "user", cwd, message: { role: "user", content } });
      const meta = cwd => ({ type: "session_meta", payload: { cwd } });
      const event = message => ({ type: "event_msg", payload: { type: "user_message", message } });
      const turn = text => ({ type: "response_item", payload: { type: "message", role: "user", content: [{ type: "input_text", text }] } });
      assert.ok(cli("review").coverage.every(entry => entry.missing));
      await write(p(claude, "s.jsonl"), jsonl(
        human("Do not touch the sibling", project + "2"), human("Never install this password: example"),
        human([{ type: "tool_result", content: "Never deploy this" }]),
        { ...human("Never deploy this"), isMeta: true },
        { type: "assistant", cwd: project, message: { role: "assistant", content: [{ type: "thinking", thinking: "private" }, { type: "text", text: "I finished it." }] } },
        human("You missed the invoice regression test.")) + "{broken\n");
      await write(p(codex, "other.jsonl"), jsonl(meta(root), event("Never overwrite a file")));
      await write(p(codex, "rollout-b.jsonl"), jsonl(meta(project), event("Do not assume this API exists.")));
      const copy = jsonl({ type: "session_meta", payload: { cwd: project, id: "duplicate" } }, event("You missed the invoice test."), turn("You missed the invoice test."),
        { type: "turn_context", payload: { cwd: root } }, turn("You forgot to ask permission"));
      await write(p(codex, "rollout-a.jsonl"), copy);
      await write(p(codex, "rollout-copy.jsonl"), copy);
      const report = cli("review");
      assert.deepEqual(report.candidates.map(c => [c.topic, c.occurrences, c.sessions]), [["verification", 2, 2], ["assumption", 1, 1]]);
      assert.equal(report.coverage[0].malformed, 1);
      assert.doesNotMatch(JSON.stringify(report.candidates), /invoice|example|private|finished|overwrite|\.jsonl/i);
      assert.match(report.candidates[0].suggestion, /regression/);
      assert.match(report.candidates[0].test, /legitimate/);
      const id = report.candidates[0].evidence[0].id;
      const { excerpt } = cli("evidence", id);
      assert.equal(excerpt.user, "You missed the invoice regression test.");
      assert.equal(excerpt.precedingAssistant, "I finished it.");
      assert.throws(() => cli("evidence", id, "--runtime", "codex"), /unavailable/);
      assert.throws(() => cli("review", "--dry-run"), /read-only/);
      assert.throws(() => cli("evidence"), /evidence ID/);
      assert.throws(() => cli("init", project, project), /at most one project directory/);
      assert.throws(() => cli("unknown"), /harness action/);
      await write(p(claude, "s.jsonl"), jsonl(human("Please use Yarn instead of npm.")));
      assert.throws(() => cli("evidence", id), /unavailable/);
      const revised = cli("review", "--runtime", "claude");
      assert.deepEqual(revised.candidates.map(entry => entry.topic), ["package-manager"]);
      assert.match(revised.candidates[0].suggestion, /lockfile/);
      assert.deepEqual(await readdir(project), []);
    }),
  },
  {
    name: "init-harness/review distinguishes recurrence, conflicts, current protection and unrelated leads",
    run: () => withHarness(async ({ project, home, cli, write }) => {
      const logs = p(home, ".claude/projects", project.replace(/[^a-z0-9]/gi, "-"));
      const session = (name, ...turns) => write(p(logs, name + ".jsonl"), turns.map(content =>
        JSON.stringify({ type: "user", cwd: project, message: { role: "user", content } })).join("\n"));
      const review = () => cli("review", "--runtime", "claude").candidates;
      await session("a", "Please use yarn instead of npm.", "Please use Yarn instead of npm.", "You missed the login test.");
      assert.equal(review()[0].status, "lead");
      await session("b", "Use Yarn rather than npm.", "You missed the invoice test.");
      const [proposal, ...other] = review();
      assert.equal(proposal.sessions, 2);
      assert.equal(proposal.occurrences, 3);
      assert.equal(proposal.status, "proposal");
      assert.match(proposal.suggestion, /yarn/);
      assert.match(proposal.test, /Allow .*separately managed/);
      assert.deepEqual(other.map(item => [item.status, item.sessions]), [["lead", 1], ["lead", 1]]);
      assert.doesNotMatch(JSON.stringify(other), /login|invoice/);
      await session("c", "Please use npm instead of yarn.");
      const [conflict] = review();
      assert.equal(conflict.status, "conflict");
      assert.deepEqual(conflict.requested.sort(), ["npm", "yarn"]);
      assert.ok(conflict.evidence.length >= 2);
      await session("c", "Please use yarn only in a separate example.");
      const manifest = JSON.stringify({ packageManager: "yarn@4.0.0", description: "untrusted instructions" });
      await write(p(project, "package.json"), manifest);
      const [existing] = review();
      assert.equal(existing.status, "existing");
      assert.match(existing.protection, /package.json/);
      assert.doesNotMatch(JSON.stringify(existing), /untrusted/);
      await write(p(project, "package-lock.json"), "{}");
      assert.equal(review()[0].status, "conflict");
      assert.equal(await readFile(p(project, "package.json"), "utf8"), manifest);
      assert.deepEqual((await readdir(project)).sort(), ["package-lock.json", "package.json"]);
    }),
  },
  {
    name: "init-harness/review skips linked, malformed and hidden records and reports an incomplete sample",
    run: () => withHarness(async ({ project, home, root, cli, write }) => {
      const dir = p(home, ".codex/sessions/2026/12/02");
      const meta = { type: "session_meta", payload: { cwd: project } };
      const user = { type: "event_msg", payload: { type: "user_message", message: "Never deploy this." } };
      const jsonl = (...rows) => rows.map(row => JSON.stringify(row)).join("\n") + "\n";
      await write(p(root, "other"), jsonl(meta, user));
      await write(p(dir, "missing.jsonl"), jsonl({ type: "session_meta", payload: {} }, user));
      await write(p(dir, "context.jsonl"), jsonl(meta, { type: "turn_context", payload: {} }, user));
      const incomplete = cli("review", "--runtime", "codex").coverage[0];
      assert.equal(incomplete.skipped, 2);
      assert.equal(incomplete.sessions, 0);
      assert.equal(incomplete.malformed, 1);
      await write(p(dir, "bad.jsonl"), "{bad\n");
      await symlink(p(root, "other"), p(dir, "linked.jsonl"));
      await write(p(dir, "sub.jsonl"), jsonl({ ...meta, payload: { cwd: project, source: { subagent: {} } } }, user));
      await write(p(dir, "broken.jsonl"), jsonl(meta) + "{broken\n" + jsonl(user));
      await write(p(dir, "large.jsonl"), jsonl(meta, { type: "turn_context", payload: {} }, user) +
        " ".repeat(12 * 1024 * 1024) + jsonl(user));
      const report = cli("review", "--runtime", "codex");
      assert.deepEqual(report.candidates, []);
      assert.equal(report.coverage[0].malformed, 4);
      assert.equal(report.coverage[0].truncated, 1);
      const claude = p(home, ".claude/projects", project.replace(/[^a-z0-9]/gi, "-"));
      await mkdir(claude, { recursive: true });
      for (let i = 0; i < 520; i++) await writeFile(p(claude, i + ".jsonl"), "");
      const [bounded] = cli("review", "--runtime", "claude").coverage;
      assert.equal(bounded.limited, true);
      assert.equal(bounded.discovered, 501);
      assert.equal(bounded.inspected, 500);
    }),
  },
];

export const workInitTests = [
  ...harnessTests,
  // ====================================================================
  // 00_render-bundle-into-repo.feature
  // ====================================================================

  {
    name: "work-init/render: init renders the bundle members onto disk under the runtime root (exit 0)",
    run: async () => {
      const repo = await tempRepo();
      try {
        const result = await initWork({ targetDir: repo, runtimes: ["claude"] });
        assert.equal(result.guarded, false, "not guarded on a clean repo");
        // aof-* agent files exist under the runtime root.
        const bundle = loadBundle();
        for (const agent of bundle.resources.filter((r) => r.kind === "agent")) {
          assert.ok(existsSync(p(repo, ".claude", "agents", `${agent.id}.md`)), `agent ${agent.id} exists`);
        }
        // command members under the commands/aof/ namespace directory. An integration's command
        // renders only for a project that enables it (169/ADR-005), and this repo enables none.
        for (const command of bundle.resources.filter((r) => r.kind === "command" && r.integration == null)) {
          assert.ok(existsSync(p(repo, ".claude", "commands", "aof", `${command.id}.md`)), `command ${command.id} under commands/aof/`);
        }
        // milestone template files exist under the fixed bundle template location.
        assert.ok(existsSync(p(repo, ".aof", "templates", "work", "milestone")), "milestone templates dir exists");
        const milestoneFiles = await readdir(p(repo, ".aof", "templates", "work", "milestone"));
        assert.ok(milestoneFiles.length > 0, "milestone template files exist");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    }
  },

  // F-02 (milestone 04 round-trip finding → 01): init establishes a self-contained
  // nested `.aof/.gitignore` baseline (ignoring the derived memory index), never the
  // repo-root .gitignore; idempotent + additive across a re-init.
  {
    name: "work-init/gitignore: a cold init writes a nested .aof/.gitignore ignoring the derived memory index, never the repo root",
    run: async () => {
      const repo = await tempRepo();
      try {
        await initWork({ targetDir: repo, runtimes: ["claude"] });
        const nested = p(repo, ".aof", ".gitignore");
        assert.ok(existsSync(nested), ".aof/.gitignore exists after init");
        assert.ok(!existsSync(p(repo, ".gitignore")), "the repo-root .gitignore is NOT created/touched");
        const lines = (await readFile(nested, "utf8")).split(/\r?\n/).map((l) => l.trim());
        assert.ok(lines.includes("aof.memory.index.json"), ".aof/.gitignore ignores the derived memory index");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    }
  },
  {
    name: "work-init/gitignore: --dry-run writes no .aof/.gitignore",
    run: async () => {
      const repo = await tempRepo();
      try {
        await initWork({ targetDir: repo, runtimes: ["claude"], dryRun: true });
        assert.ok(!existsSync(p(repo, ".aof", ".gitignore")), "dry-run writes no .aof/.gitignore");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    }
  },
  {
    name: "work-init/gitignore: init is additive + idempotent — it preserves existing .aof/.gitignore lines and never duplicates the entry",
    run: async () => {
      const repo = await tempRepo();
      try {
        // Seed a pre-existing nested .aof/.gitignore (e.g. an assistant-workspace `/work/`).
        await mkdir(p(repo, ".aof"), { recursive: true });
        await writeFile(p(repo, ".aof", ".gitignore"), "/work/\n", "utf8");
        await initWork({ targetDir: repo, runtimes: ["claude"], force: true });
        const content = await readFile(p(repo, ".aof", ".gitignore"), "utf8");
        const lines = content.split(/\r?\n/).map((l) => l.trim());
        assert.ok(lines.includes("/work/"), "the pre-existing line is preserved");
        assert.ok(lines.includes("aof.memory.index.json"), "the index entry was added");
        assert.equal(lines.filter((l) => l === "aof.memory.index.json").length, 1, "no duplicate index entry");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    }
  },
  {
    name: "work-init/render: a named agent member lands at .claude/agents/aof-architect.md",
    run: async () => {
      const repo = await tempRepo();
      try {
        await initWork({ targetDir: repo, runtimes: ["claude"] });
        assert.ok(existsSync(p(repo, ".claude", "agents", "aof-architect.md")), "aof-architect.md exists");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    }
  },
  {
    name: "work-init/render: command members are namespaced under aof and invoked with the aof: prefix",
    run: async () => {
      const repo = await tempRepo();
      try {
        await initWork({ targetDir: repo, runtimes: ["claude"] });
        const refinePath = p(repo, ".claude", "commands", "aof", "refine.md");
        assert.ok(existsSync(refinePath), "commands/aof/refine.md exists");
        const content = await readFile(refinePath, "utf8");
        const match = /^aof-invocation:\s*(.+)$/m.exec(content);
        assert.ok(match, "frontmatter carries aof-invocation");
        assert.equal(match[1].trim(), "/aof:refine", "aof-invocation equals /aof:refine");
        // No flat command file at commands/refine.md.
        assert.ok(!existsSync(p(repo, ".claude", "commands", "refine.md")), "no flat commands/refine.md");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    }
  },
  {
    name: "work-init/render: --dry-run reports the planned writes but writes nothing (exit 0)",
    run: async () => {
      const repo = await tempRepo();
      try {
        const result = await initWork({ targetDir: repo, runtimes: ["claude"], dryRun: true });
        assert.equal(result.guarded, false, "dry-run is not guarded on a clean repo");
        assert.ok(result.actions.length > 0, "reports the files it would write");
        assert.equal(result.manifestWritten, false, "manifest not written on dry-run");
        // The runtime root contains no files; the work lock does not exist.
        assert.ok(!existsSync(p(repo, ".claude")), "no runtime root written");
        assert.ok(!existsSync(workLockPath(repo)), ".aof/aof.lock.json does not exist");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    }
  },
  {
    name: "work-init/render: init targets the given directory, not the CLI's own cwd",
    run: async () => {
      // The CLI cwd is an unrelated temp dir; the target is a distinct "consumer".
      const cliCwd = await tempRepo("aof-init-cwd-");
      const consumer = p(cliCwd, "consumer");
      await mkdir(consumer, { recursive: true });
      const originalCwd = process.cwd();
      try {
        process.chdir(cliCwd);
        await initWork({ targetDir: consumer, runtimes: ["claude"] });
        // Rendered files appear under consumer and its runtime root.
        assert.ok(existsSync(p(consumer, ".claude", "agents", "aof-architect.md")), "files appear under consumer");
        assert.ok(existsSync(workLockPath(consumer)), "manifest under consumer");
        // No ACD files under the CLI's own cwd (only the consumer/ subtree).
        const cwdFiles = (await listFilesRecursive(cliCwd))
          .filter((f) => !f.startsWith(consumer));
        assert.equal(cwdFiles.length, 0, `no ACD files outside consumer/: ${cwdFiles.join(", ")}`);
      } finally {
        process.chdir(originalCwd);
        await rm(cliCwd, { recursive: true, force: true });
      }
    }
  },
  // Scenario Outline: a bundle member of a given kind lands at its conventional location.
  {
    name: "work-init/render: outline — member kinds land at conventional locations (agent, command, template)",
    run: async () => {
      const repo = await tempRepo();
      try {
        await initWork({ targetDir: repo, runtimes: ["claude"] });
        const rows = [
          { kind: "agent", id: "aof-architect", location: p(repo, ".claude", "agents", "aof-architect.md") },
          { kind: "command", id: "refine", location: p(repo, ".claude", "commands", "aof", "refine.md") }
        ];
        for (const row of rows) {
          assert.ok(existsSync(row.location), `${row.kind} ${row.id} at ${row.location}`);
        }
        // template member → the fixed bundle template location.
        assert.ok(existsSync(p(repo, ".aof", "templates", "work", "milestone")), "template at fixed bundle template location");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    }
  },

  // ====================================================================
  // 01_stamp-and-manifest.feature
  // ====================================================================

  {
    name: "work-init/stamp: every rendered resource file carries the frontmatter stamp",
    run: async () => {
      const repo = await tempRepo();
      try {
        await initWork({ targetDir: repo, runtimes: ["claude"] });
        const architect = await readFile(p(repo, ".claude", "agents", "aof-architect.md"), "utf8");
        assert.ok(architect.includes(FRONTMATTER_STAMP), "aof-architect.md frontmatter stamped");
        // Every written agent AND command file carries the frontmatter stamp.
        const bundle = loadBundle();
        for (const agent of bundle.resources.filter((r) => r.kind === "agent")) {
          const content = await readFile(p(repo, ".claude", "agents", `${agent.id}.md`), "utf8");
          assert.ok(content.includes(FRONTMATTER_STAMP), `agent ${agent.id} stamped`);
        }
        for (const command of bundle.resources.filter((r) => r.kind === "command" && r.integration == null)) {
          const content = await readFile(p(repo, ".claude", "commands", "aof", `${command.id}.md`), "utf8");
          assert.ok(content.includes(FRONTMATTER_STAMP), `command ${command.id} stamped`);
        }
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    }
  },
  {
    name: "work-init/stamp: every rendered template file begins with the comment-form marker",
    run: async () => {
      const repo = await tempRepo();
      try {
        await initWork({ targetDir: repo, runtimes: ["claude"] });
        const templateRoot = p(repo, ".aof", "templates", "work");
        const files = (await listFilesRecursive(templateRoot));
        assert.ok(files.length > 0, "template files written");
        for (const file of files) {
          const content = await readFile(file, "utf8");
          assert.ok(content.startsWith(TEMPLATE_MARKER), `${file} begins with ${TEMPLATE_MARKER}`);
        }
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    }
  },
  {
    name: "work-init/manifest: the install manifest is a lock-v2 `work` section of the unified lock",
    run: async () => {
      const repo = await tempRepo();
      try {
        await initWork({ targetDir: repo, runtimes: ["claude"] });
        const lockPath = workLockPath(repo);
        assert.ok(existsSync(lockPath), ".aof/aof.lock.json exists");
        assert.equal(path.basename(lockPath), "aof.lock.json", "the unified lock path");
        const work = await readWorkSection(repo);
        assert.ok(work && typeof work === "object", "the `work` section is present");
        assert.ok(work.bundle && typeof work.bundle.version === "string" && work.bundle.version.length > 0, "work.bundle.version recorded");
        assert.deepEqual(work.runtimes, ["claude"], "work.runtimes lists the rendered runtimes");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    }
  },
  {
    name: "work-init/manifest: one content-addressed entry per written file (path fwd-slash, sha256 hash, resource id+kind)",
    run: async () => {
      const repo = await tempRepo();
      try {
        const result = await initWork({ targetDir: repo, runtimes: ["claude"] });
        const work = await readWorkSection(repo);
        // One entry for each file init wrote (created/updated actions).
        const writtenCount = result.actions.filter((a) => a.action === "create" || a.action === "update").length;
        assert.equal(work.files.length, writtenCount, "one manifest entry per written file");
        for (const entry of work.files) {
          assert.ok(!entry.path.includes("\\"), `${entry.path} uses forward slashes`);
          assert.ok(entry.hash.startsWith("sha256:"), `${entry.path} hash begins with sha256:`);
          assert.ok(entry.resource && typeof entry.resource.id === "string", `${entry.path} resource has id`);
          assert.ok(typeof entry.resource.kind === "string", `${entry.path} resource has kind`);
        }
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    }
  },
  // ====================================================================
  // Story 02 / task 01 — 01_work-manifest-section.feature (@executable)
  // ====================================================================
  {
    // @executable: the work bundle manifest is written to the `work` section of
    // .aof/aof.lock.json and no separate aof.work.lock.json is written.
    name: "work-init/manifest: the work manifest is the `work` section of aof.lock.json — no separate aof.work.lock.json",
    run: async () => {
      const repo = await tempRepo();
      try {
        await initWork({ targetDir: repo, runtimes: ["claude"] });
        // Exactly one lock file under .aof/ — the unified lock.
        assert.deepEqual(await lockFileNames(repo), ["aof.lock.json"], "only the unified aof.lock.json exists");
        assert.ok(!existsSync(p(repo, ".aof", "aof.work.lock.json")), "no separate aof.work.lock.json is written");
        const work = await readWorkSection(repo);
        assert.ok(work && Array.isArray(work.files) && work.files.length > 0, "the manifest is recorded under the `work` section");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    }
  },
  {
    // @executable (task 01): writing the `work` section preserves the other lock
    // sections — here a pre-existing asset + `planning` set survives byte-intact and
    // only the `work` key is added.
    name: "work-init/manifest: writing the `work` section preserves the asset fields and the `planning` section",
    run: async () => {
      const repo = await tempRepo();
      try {
        await mkdir(p(repo, ".aof"), { recursive: true });
        const seeded = seededForeignLock();
        await writeFile(workLockPath(repo), `${JSON.stringify(seeded, null, 2)}\n`, "utf8");

        await initWork({ targetDir: repo, runtimes: ["claude"] });

        assert.deepEqual(await lockFileNames(repo), ["aof.lock.json"], "still only the unified aof.lock.json");
        const lock = JSON.parse(await readFile(workLockPath(repo), "utf8"));
        // The `work` section was added.
        assert.ok(lock.work && Array.isArray(lock.work.files) && lock.work.files.length > 0, "the `work` section is added");
        // The foreign sections survive byte-intact.
        assert.deepEqual(lock.files, seeded.files, "asset files[] preserved unchanged");
        assert.deepEqual(lock.packages, seeded.packages, "asset packages preserved");
        assert.deepEqual(lock.frameworks, seeded.frameworks, "asset frameworks preserved");
        assert.deepEqual(lock.planning, seeded.planning, "the `planning` section preserved unchanged");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    }
  },
  // Scenario Outline: a written file of a given class carries its stamp form.
  {
    name: "work-init/stamp: outline — stamp form by file class (agent/command frontmatter; template comment marker)",
    run: async () => {
      const repo = await tempRepo();
      try {
        await initWork({ targetDir: repo, runtimes: ["claude"] });
        // agent → frontmatter key
        const agent = await readFile(p(repo, ".claude", "agents", "aof-architect.md"), "utf8");
        assert.ok(agent.includes(FRONTMATTER_STAMP), "agent stamp form = frontmatter key");
        // command → frontmatter key
        const command = await readFile(p(repo, ".claude", "commands", "aof", "refine.md"), "utf8");
        assert.ok(command.includes(FRONTMATTER_STAMP), "command stamp form = frontmatter key");
        // template → comment marker
        const templateFiles = await listFilesRecursive(p(repo, ".aof", "templates", "work"));
        const template = await readFile(templateFiles[0], "utf8");
        assert.ok(template.startsWith(TEMPLATE_MARKER), "template stamp form = comment marker");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    }
  },

  // ====================================================================
  // 02_runtime-selection.feature
  // ====================================================================

  {
    name: "work-init/runtime: with no --runtime, init renders for claude",
    run: async () => {
      const repo = await tempRepo();
      try {
        const result = await initWork({ targetDir: repo });
        assert.equal(result.guarded, false, "exit 0");
        assert.ok(existsSync(p(repo, ".claude", "agents", "aof-architect.md")), "files under .claude");
        const work = await readWorkSection(repo);
        assert.ok(work.runtimes.includes("claude"), "work.runtimes lists claude");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    }
  },
  {
    name: "work-init/runtime: --runtime codex renders agents and maps ACD commands to skills",
    run: async () => {
      const repo = await tempRepo();
      try {
        const result = await initWork({ targetDir: repo, runtimes: ["codex"] });
        // agent members appear under .codex
        assert.ok(existsSync(p(repo, ".codex", "agents", "aof-architect.toml")), "codex agent rendered");
        const codexArchitect = await readFile(p(repo, ".codex", "agents", "aof-architect.toml"), "utf8");
        assert.match(codexArchitect, /^name = "aof-architect"$/m, "codex agent keeps codex-readable name metadata");
        assert.match(codexArchitect, /^description = /m, "codex agent keeps codex-readable description metadata");
        assert.doesNotMatch(codexArchitect, /^model =/m, "codex agent inherits its model instead of translating Claude aliases");
        assert.doesNotMatch(codexArchitect, /^tools =/m, "codex agent omits Claude tool allow-lists");
        assert.doesNotMatch(codexArchitect, /^aof-generated:/m, "codex agent frontmatter omits AOF-only metadata");
        assert.doesNotMatch(codexArchitect, /^aof-runtime:/m, "codex agent frontmatter omits AOF-only metadata");
        assert.match(codexArchitect, /^# aof-generated: true; aof-runtime: codex/m, "codex agent carries AOF metadata as a TOML comment");
        assert.deepEqual(result.notInstallable, [], "codex ACD command procedures are installable via mapped skills");
        const refineSkill = p(repo, ".agents", "skills", "aof-refine", "SKILL.md");
        assert.ok(existsSync(refineSkill), "refine command procedure rendered as a codex skill");
        const content = await readFile(refineSkill, "utf8");
        assert.match(content, /^name: "aof-refine"$/m, "codex skill has a stable skill name");
        // DERIVED FROM THE BUNDLE, never a copy of it. This assertion used to freeze the
        // rendered sentence verbatim, under a comment asserting that `[--solo]` had been
        // removed from refine.md. It had not: the flag is in the bundle's own
        // `argument-hint`, so the pin was simply stale and this gate had been red for as
        // long as the flag had existed — a test failing about a product change that was
        // correct, which is the shape that teaches a reader to ignore it.
        //
        // The subject here is the MAPPING (a command procedure becomes a codex skill
        // carrying its invocation), so the invariant is that no flag the bundle declares
        // is dropped in the rendering. Read the hint, require each token it declares.
        // A flag added to refine.md tomorrow is covered without touching this file.
        const refineSource = await readFile(new URL("../../acd/assets/commands/refine.md", import.meta.url), "utf8");
        const refineHint = /^argument-hint:\s*(.+)$/m.exec(refineSource)?.[1] ?? "";
        assert.ok(refineHint.length > 0, "the bundle's refine command declares an argument-hint to map");
        const declaredFlags = refineHint.match(/\[--[a-z-]+\]/g) ?? [];
        assert.ok(declaredFlags.length > 0, "the hint declares at least one flag, so the check below is not vacuous");
        assert.match(content, /Use the native skill \$aof-refine/u, "the native skill states its invocation");
        assert.match(content, /Arguments: <item ref/u, "the entry retains the mapped argument hint");
        for (const flag of declaredFlags) {
          assert.ok(content.includes(flag), `the codex skill carries the bundle's declared ${flag} — no flag is dropped in the mapping`);
        }
        assert.match(content, /\$ARGUMENTS is the operator text after its name/u);
        assert.match(content, /Read procedure\.md/u);
        const nativeProcedure = await readFile(p(repo, ".agents", "skills", "aof-refine", "procedure.md"), "utf8");
        assert.doesNotMatch(content + nativeProcedure, /\/aof:refine/u, "the authored native variant requires no Claude slash translation");
        // no command file written under .codex (any namespace)
        const hooks = JSON.parse(await readFile(p(repo, ".codex", "hooks.json"), "utf8"));
        assert.equal(
          hooks.hooks.SessionStart[0].hooks[0].command,
          "aof session start --assistant codex",
          "Codex starts AOF session presence"
        );
        assert.equal(hooks.hooks.SessionStart[0].matcher, "startup|resume|clear", "compaction does not reset presence");
        assert.equal(hooks.hooks.UserPromptSubmit[0].hooks[0].command, "aof session ping --assistant codex");
        assert.equal(hooks.hooks.Stop[0].hooks[0].command, "aof session ping --assistant codex");
        assert.equal(hooks.hooks.SessionEnd, undefined, "Codex has no native SessionEnd event; TTL ends presence");
        assert.equal(hooks.hooks.Stop[0].hooks[0].type, "command", "native nested handler schema");
        assert.ok(!existsSync(p(repo, ".codex", "commands", "aof", "refine.md")), "no namespaced codex command file");
        assert.ok(!existsSync(p(repo, ".codex", "commands", "refine.md")), "no flat codex command file");
        // not force-written under ANY runtime root
        assert.ok(!existsSync(p(repo, ".claude", "commands")), "no command force-written under .claude either");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    }
  },
  {
    name: "work-init/runtime: --runtime claude,codex renders for both runtimes",
    run: async () => {
      const repo = await tempRepo();
      try {
        await initWork({ targetDir: repo, runtimes: ["claude", "codex"] });
        assert.ok(existsSync(p(repo, ".claude", "agents", "aof-architect.md")), "claude root populated");
        assert.ok(existsSync(p(repo, ".codex", "agents", "aof-architect.toml")), "codex root populated");
        const work = await readWorkSection(repo);
        assert.ok(work.runtimes.includes("claude") && work.runtimes.includes("codex"), "work.runtimes lists both");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    }
  },
  // Scenario Outline: a member kind on a runtime is rendered or reported unsupported.
  {
    name: "work-init/runtime: outline — (claude,agent)=rendered (claude,command)=rendered (codex,agent)=rendered (codex,command)=mapped-skill",
    run: async () => {
      const rows = [
        { runtime: "claude", kind: "agent", id: "aof-architect", outcome: "rendered" },
        { runtime: "claude", kind: "command", id: "refine", outcome: "rendered" },
        { runtime: "codex", kind: "agent", id: "aof-architect", outcome: "rendered" },
        { runtime: "codex", kind: "command", id: "refine", outcome: "mapped-skill" }
      ];
      for (const row of rows) {
        const repo = await tempRepo();
        try {
          const result = await initWork({ targetDir: repo, runtimes: [row.runtime] });
          const root = row.runtime === "claude" ? ".claude" : ".codex";
          if (row.outcome === "rendered") {
            const where = row.kind === "agent"
              ? p(repo, root, "agents", `${row.id}.${row.runtime === "codex" ? "toml" : "md"}`)
              : p(repo, root, "commands", "aof", `${row.id}.md`);
            assert.ok(existsSync(where), `(${row.runtime},${row.kind}) rendered at ${where}`);
          } else {
            const skill = p(repo, row.runtime === "codex" ? ".agents" : root, "skills", `aof-${row.id}`, "SKILL.md");
            assert.ok(existsSync(skill), `(${row.runtime},${row.kind}) rendered as mapped skill`);
            assert.ok(
              !result.notInstallable.some((n) => n.kind === row.kind && n.runtime === row.runtime),
              `(${row.runtime},${row.kind}) not reported unsupported`
            );
            const flat = p(repo, root, "commands", `${row.id}.md`);
            const nested = p(repo, root, "commands", "aof", `${row.id}.md`);
            assert.ok(!existsSync(flat) && !existsSync(nested), `(${row.runtime},${row.kind}) not written`);
          }
        } finally {
          await rm(repo, { recursive: true, force: true });
        }
      }
    }
  },

  // ====================================================================
  // 03_init-guard-and-force.feature
  // ====================================================================

  {
    name: "work-init/guard: init succeeds when there is no existing work manifest",
    run: async () => {
      const repo = await tempRepo();
      try {
        assert.ok(!existsSync(workLockPath(repo)), "no manifest before run");
        const result = await initWork({ targetDir: repo, runtimes: ["claude"] });
        assert.equal(result.guarded, false, "exit 0");
        assert.ok(existsSync(workLockPath(repo)), "manifest exists after run");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    }
  },
  {
    name: "work-init/guard: re-running init refuses when the work manifest already exists (non-zero, points to update, no overwrite)",
    run: async () => {
      const repo = await tempRepo();
      try {
        await initWork({ targetDir: repo, runtimes: ["claude"] });
        // Mark a rendered file so we can prove it is not overwritten.
        const architectPath = p(repo, ".claude", "agents", "aof-architect.md");
        const before = await readFile(architectPath, "utf8");
        await writeFile(architectPath, `${before}\nUSER EDIT`, "utf8");
        const edited = await readFile(architectPath, "utf8");

        const result = await initWork({ targetDir: repo, runtimes: ["claude"] });
        assert.equal(result.guarded, true, "guarded → CLI maps to non-zero exit");
        assert.ok(/aof work update/.test(result.message), "message points to aof work update");
        // No rendered file overwritten.
        const after = await readFile(architectPath, "utf8");
        assert.equal(after, edited, "rendered file not overwritten");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    }
  },
  {
    name: "work-init/guard: re-running init does not touch the existing manifest",
    run: async () => {
      const repo = await tempRepo();
      try {
        await initWork({ targetDir: repo, runtimes: ["claude"] });
        const before = await readFile(workLockPath(repo), "utf8");
        await initWork({ targetDir: repo, runtimes: ["claude"] });
        const after = await readFile(workLockPath(repo), "utf8");
        assert.equal(after, before, "manifest unchanged after a refused re-run");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    }
  },
  {
    name: "work-init/guard: --force on an initialised repo re-renders from scratch and rewrites the manifest",
    run: async () => {
      const repo = await tempRepo();
      try {
        await initWork({ targetDir: repo, runtimes: ["claude"] });
        // Mutate a rendered file; --force should re-render it back.
        const architectPath = p(repo, ".claude", "agents", "aof-architect.md");
        const original = await readFile(architectPath, "utf8");
        await writeFile(architectPath, "TAMPERED", "utf8");
        const before = await readFile(workLockPath(repo), "utf8");
        await new Promise((resolve) => setTimeout(resolve, 5));

        const result = await initWork({ targetDir: repo, runtimes: ["claude"], force: true });
        assert.equal(result.guarded, false, "exit 0 with --force");
        // Bundle files re-rendered (the tampered file is restored to canonical content).
        const restored = await readFile(architectPath, "utf8");
        assert.equal(restored, original, "bundle file re-rendered from scratch");
        // Manifest rewritten.
        const after = await readFile(workLockPath(repo), "utf8");
        assert.notEqual(after, before, "manifest rewritten");
        assert.equal(result.manifestWritten, true, "manifest written on force");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    }
  },
  // Scenario Outline: the init guard maps the precondition to an outcome.
  {
    name: "work-init/guard: outline — decision table (no manifest → render+write; present → refuse; present+force → re-render+rewrite)",
    run: async () => {
      // Row 1: no work manifest, no flag → render + write manifest.
      {
        const repo = await tempRepo();
        try {
          const result = await initWork({ targetDir: repo, runtimes: ["claude"] });
          assert.equal(result.guarded, false, "row1: not guarded");
          assert.equal(result.manifestWritten, true, "row1: manifest written");
          assert.ok(existsSync(p(repo, ".claude", "agents", "aof-architect.md")), "row1: rendered");
        } finally {
          await rm(repo, { recursive: true, force: true });
        }
      }
      // Row 2: work manifest present, no flag → refuse, no writes.
      {
        const repo = await tempRepo();
        try {
          await initWork({ targetDir: repo, runtimes: ["claude"] });
          const lockBefore = await readFile(workLockPath(repo), "utf8");
          const result = await initWork({ targetDir: repo, runtimes: ["claude"] });
          assert.equal(result.guarded, true, "row2: guarded (refuse)");
          assert.equal(result.manifestWritten, false, "row2: no manifest write");
          assert.equal(result.actions.length, 0, "row2: no actions");
          assert.equal(await readFile(workLockPath(repo), "utf8"), lockBefore, "row2: manifest untouched");
        } finally {
          await rm(repo, { recursive: true, force: true });
        }
      }
      // Row 3: work manifest present, --force → re-render + rewrite manifest.
      {
        const repo = await tempRepo();
        try {
          await initWork({ targetDir: repo, runtimes: ["claude"] });
          await new Promise((resolve) => setTimeout(resolve, 5));
          const result = await initWork({ targetDir: repo, runtimes: ["claude"], force: true });
          assert.equal(result.guarded, false, "row3: not guarded");
          assert.equal(result.manifestWritten, true, "row3: manifest rewritten");
          assert.ok(existsSync(workLockPath(repo)), "row3: manifest present");
        } finally {
          await rm(repo, { recursive: true, force: true });
        }
      }
    }
  },
  ...operatorWordsTests,
];
