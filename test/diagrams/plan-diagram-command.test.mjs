import { defaultApplication as _aofApplication } from "aof/default-application";
// Traceability wiring for milestone 229 / story 01 — wiki/work/229_milestone_work-execute-front-door/
// stories/01_story_assess-adds-judgement-and-draws-the-plan/tasks/:
//   01_assess-replaces-loop-diagram-on-every-runtime.feature  (R2, E6-E8, the rendered command)
//   02_the-plan-is-drawn-beside-it.feature                    (R3, E9-E11, waves, no generator)
//
// `/aof:assess` replaces `/aof:loop-diagram` on every runtime, and `aof diagram plan|export <ref|range>
// plan` draws the plan `aof work assess` wrote into its own folder (229/ADR-002 §4-§5, ADR-005 §3).
// It replaces 145's loop-diagram suite: the `loop` subject is gone, and its fixture and fake browser
// are carried over. The plan rows run through the real CLI; the rows that reach the PNG step run
// `diagram:export` in-process with a fake browser, as 133's export suite does (a CLI child cannot
// spawn a fake browser script on Windows).
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { generatorIds } from "@aof/diagrams/generators";
import { hashContent } from "../../packages/core/src/lock.mjs";
import { loadBundle, renderBundleOutputs } from "../../packages/core/src/work/bundle.mjs";
const invoke = _aofApplication.invoke;
const getCommand = _aofApplication.getCommand;
const loadWorkspace = _aofApplication.loadWorkspace;

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const cliPath = path.join(repoRoot, "packages", "core", "bin", "aof.mjs");
const ID = generatorIds()[0];
const MILESTONE = "wiki/work/07_milestone_m";
const EXECUTION = `${MILESTONE}/execution`;
const PLAN = `${EXECUTION}/plan.json`;
const SOURCE_PATH = `${EXECUTION}/plan.html`;
const PNG_PATH = `${EXECUTION}/plan.png`;
const RANGE = "wiki/work/execution/07-09";
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 7, 7, 7]);
const DRAWN = '<!doctype html><html><body><svg viewBox="0 0 1200 600"><title>Plan</title><rect/></svg></body></html>';

const step = (name, extra = {}) => ({ step: name, required: true, source: "default", reason: null, budget: { attempts: 3 }, ...extra });
const MILESTONE_PLAN = {
  schema: 1, item: "07", type: "milestone", assessed: { at: "2026-12-12T00:00:00.000Z", stage: "refined", judgement: "done" }, range: null,
  steps: [step("refine"), step("build"), step("security-review", { source: "model", reason: "ADR-002 changes how the session token is signed" }), step("verify")],
};
const RANGE_PLAN = {
  schema: 1, range: "07-09",
  nodes: [
    { id: "n1", kind: "item", ref: "07", after: [], reason: "the spike's own run" },
    { id: "n2", kind: "decision", after: ["n1"], reason: "go or no-go on the spike's finding" },
    { id: "n3", kind: "join", after: ["n2"], reason: "both branches finish" },
    { id: "n4", kind: "gate", after: ["n3"], reason: "the operator approves the set" },
  ],
};

const story = ({ number, files, depends = null }) => [
  "---", "type: story", `number: ${number}`, `slug: s${number}`, `title: s${number}`, "status: not-started", "schema: 1",
  `files: ${files}`, ...(depends == null ? [] : [`depends: ${depends}`]), "---", `# ${number}`, "",
].join("\n");

// `diagrams`: "on" (the generator, a stand-in browser) or "none". `registry: false` leaves the
// generator uninstalled. `stories`: number → { files, depends }, each with one task.
async function fixture({ diagrams = "on", registry = true, stories = { "01": { files: "[src/a.mjs]" }, "02": { files: "[src/b.mjs]" } }, plan = MILESTONE_PLAN } = {}) {
  const root = await mkdtemp(path.join(os.tmpdir(), "aof-plan-diagram-"));
  const project = path.join(root, "P");
  const home = path.join(root, "H");
  const globalHome = path.join(root, "G");
  const browser = path.join(root, "bin", "chrome.exe");
  await mkdir(path.dirname(browser), { recursive: true });
  await writeFile(browser, "stand-in", "utf8");
  await mkdir(home, { recursive: true });
  await mkdir(globalHome, { recursive: true });
  const work = { dir: "./wiki/work", ...(diagrams === "on" ? { diagrams: { generator: ID, browser } } : {}) };
  await mkdir(path.join(project, ".aof"), { recursive: true });
  await writeFile(path.join(project, ".aof", "aof.config.json"), `${JSON.stringify({ name: "fixture", resources: [], work }, null, 2)}\n`, "utf8");
  const milestone = path.join(project, MILESTONE);
  await mkdir(milestone, { recursive: true });
  await writeFile(path.join(milestone, "SPEC.md"), "---\ntype: milestone\nnumber: 07\nslug: m\ntitle: m\nstatus: in-progress\nschema: 1\n---\n# 07 · m\n", "utf8");
  for (const [number, options] of Object.entries(stories)) {
    const dir = path.join(milestone, "stories", `${number}_story_s${number}`);
    await mkdir(path.join(dir, "tasks"), { recursive: true });
    await writeFile(path.join(dir, "STORY.md"), story({ number, ...options }), "utf8");
    await writeFile(path.join(dir, "tasks", "00_t.feature"), "@executable\nFeature: t\n\n  Scenario: s\n    Given a\n", "utf8");
  }
  if (plan != null) {
    await mkdir(path.join(project, EXECUTION), { recursive: true });
    await writeFile(path.join(project, PLAN), `${JSON.stringify(plan, null, 2)}\n`, "utf8");
  }
  if (registry) {
    const install = path.join(home, "cache", "install");
    const skill = path.join(install, "skills", ID, "SKILL.md");
    await mkdir(path.dirname(skill), { recursive: true });
    await writeFile(skill, "# skill\n", "utf8");
    await mkdir(path.join(home, ".claude", "plugins"), { recursive: true });
    await writeFile(
      path.join(home, ".claude", "plugins", "installed_plugins.json"),
      JSON.stringify({ version: 2, plugins: { [`${ID}@${ID}`]: [{ scope: "project", installPath: install, lastUpdated: "2026-09-01T00:00:00Z" }] } }),
      "utf8",
    );
  }
  return { root, project, home, globalHome };
}

async function withFixture(options, fn) {
  const fx = await fixture(options);
  const previous = process.env.AOF_GLOBAL_HOME;
  process.env.AOF_GLOBAL_HOME = fx.globalHome;
  try {
    return await fn(fx);
  } finally {
    if (previous === undefined) delete process.env.AOF_GLOBAL_HOME;
    else process.env.AOF_GLOBAL_HOME = previous;
    await rm(fx.root, { recursive: true, force: true });
  }
}

function aof(fx, ...argv) {
  const result = spawnSync(process.execPath, [cliPath, ...argv], {
    cwd: fx.project,
    encoding: "utf8",
    env: { ...process.env, AOF_GLOBAL_HOME: fx.globalHome, HOME: fx.home, USERPROFILE: fx.home, NODE_NO_WARNINGS: "1" },
  });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

const json = (result) => JSON.parse(result.stdout);
const at = (fx, rel) => path.join(fx.project, rel);
const exists = (fx, rel) => existsSync(at(fx, rel));

function refusal(result) {
  assert.notEqual(result.status, 0, `refused non-zero: ${result.stdout}`);
  const envelope = json(result);
  return { code: envelope.code, message: String(envelope.error ?? envelope.message ?? "") };
}

// A fake browser + clock handed to the rasterizer through the command context.
function rasterizer(behaviour) {
  let clock = 0;
  const acts = [];
  const spawned = [];
  const spawn = (file, args) => {
    const child = new EventEmitter();
    child.stderr = new EventEmitter();
    child.kill = () => {};
    const out = args.find((arg) => arg.startsWith("--screenshot=")).slice("--screenshot=".length);
    spawned.push({ file, args });
    behaviour({ child, out, at: (ms, fn) => acts.push({ at: ms, fn, done: false }) });
    return child;
  };
  const sleep = async (ms) => {
    clock += ms;
    for (const act of acts) if (!act.done && act.at <= clock) { act.done = true; act.fn(); }
  };
  return { injected: { spawn, now: () => clock, sleep }, spawned };
}

const WRITES = ({ child, out, at: when }) => when(0, () => { writeFileSync(out, PNG); child.emit("exit", 0); });

// The rendered `/aof:assess` for one runtime, read from the bundle the installer renders.
function renderedAssess(runtime) {
  const file = { claude: ".claude/commands/aof/assess.md", opencode: ".opencode/commands/aof/assess.md", codex: ".agents/skills/aof-assess/SKILL.md" }[runtime];
  const outputs = renderBundleOutputs(loadBundle(), { runtimes: [runtime] });
  const rendered = outputs.find((output) => String(output.path).replaceAll("\\", "/") === file);
  assert.ok(rendered, `${runtime} renders ${file}`);
  // Codex's skill points at its procedure; the command's text is the whole rendered member.
  return outputs.filter((output) => String(output.path).replaceAll("\\", "/").startsWith(path.posix.dirname(file))).map((output) => output.content).join("\n").replace(/\s+/gu, " ");
}

// A consumer repository initialised by this aof, then put back to how the previous aof left it: the
// four generated loop-diagram files on disk and in the lock, and no assess command.
const LOOP_FILES = [
  [".claude/commands/aof/loop-diagram.md", "claude", { id: "loop-diagram", kind: "command" }],
  [".opencode/commands/aof/loop-diagram.md", "opencode", { id: "loop-diagram", kind: "command" }],
  [".agents/skills/aof-loop-diagram/SKILL.md", "codex", { id: "aof-loop-diagram", kind: "skill" }],
  [".agents/skills/aof-loop-diagram/agents/openai.yaml", "codex", { id: "aof-loop-diagram", kind: "skill", artifact: "associated-file", file: "agents/openai.yaml", sourceFile: "agents/openai.yaml" }],
];
const ASSESS_FILES = [".claude/commands/aof/assess.md", ".opencode/commands/aof/assess.md", ".agents/skills/aof-assess/SKILL.md", ".agents/skills/aof-assess/agents/openai.yaml"];

async function withPreviousInstall(fn) {
  const root = await mkdtemp(path.join(os.tmpdir(), "aof-assess-update-"));
  const project = path.join(root, "P");
  const fx = { root, project, home: path.join(root, "H"), globalHome: path.join(root, "G") };
  try {
    await mkdir(project, { recursive: true });
    await mkdir(fx.home, { recursive: true });
    const init = aof(fx, "work", "init", "--runtime", "claude,opencode,codex", "--json");
    assert.equal(init.status, 0, init.stderr || init.stdout);
    const lockPath = at(fx, ".aof/aof.lock.json");
    const lock = JSON.parse(await readFile(lockPath, "utf8"));
    lock.work.files = lock.work.files.filter((entry) => !ASSESS_FILES.includes(entry.path));
    for (const file of ASSESS_FILES) await rm(at(fx, file), { force: true });
    for (const [file, runtime, resource] of LOOP_FILES) {
      const content = `# ${resource.id} (rendered by the previous aof)\n`;
      await mkdir(path.dirname(at(fx, file)), { recursive: true });
      await writeFile(at(fx, file), content, "utf8");
      lock.work.files.push({ path: file, runtime, resource, hash: hashContent(content), generatedAt: "2026-12-01T00:00:00.000Z" });
    }
    await writeFile(lockPath, `${JSON.stringify(lock, null, 2)}\n`, "utf8");
    return await fn(fx);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

const T01 = "229/01 task01";
const T02 = "229/01 task02";

export const planDiagramCommandTests = [
  // ── task 01 · /aof:assess replaces aof:loop-diagram on every runtime ──────────────────────────
  {
    name: `${T01} E6 — an update installs /aof:assess for every runtime`,
    run: () => withPreviousInstall(async (fx) => {
      const update = aof(fx, "work", "update");
      assert.equal(update.status, 0, update.stderr || update.stdout);
      for (const file of [".claude/commands/aof/assess.md", ".opencode/commands/aof/assess.md", ".agents/skills/aof-assess/SKILL.md"]) {
        assert.ok(exists(fx, file), `${file} exists`);
      }
    }),
  },
  {
    name: `${T01} E7 — an update removes the generated loop-diagram command and keeps an edited one`,
    run: () => withPreviousInstall(async (fx) => {
      await writeFile(at(fx, ".opencode/commands/aof/loop-diagram.md"), "# loop-diagram, edited by hand\n", "utf8");
      const update = aof(fx, "work", "update");
      assert.equal(update.status, 0, update.stderr || update.stdout);
      assert.equal(exists(fx, ".claude/commands/aof/loop-diagram.md"), false, "the claude render is removed");
      assert.equal(exists(fx, ".agents/skills/aof-loop-diagram"), false, `the codex skill is removed: ${update.stdout}`);
      assert.ok(exists(fx, ".opencode/commands/aof/loop-diagram.md"), "the edited render stays");
      const kept = update.stdout.split("\n").find((line) => line.includes(".opencode/commands/aof/loop-diagram.md"));
      assert.ok(kept, update.stdout);
      assert.match(kept, /kept|keep/iu, `the update names it as kept: ${kept}`);
    }),
  },
  {
    name: `${T01} E8 — loop is no longer a diagram subject`,
    run: () => withFixture({}, async (fx) => {
      const result = aof(fx, "diagram", "plan", "07", "loop", "--json");
      assert.equal(result.status, 1);
      const { code, message } = refusal(result);
      assert.equal(code, "diagram-subject-retired");
      assert.match(message, /aof diagram plan 07 plan/u, "it names plan as the subject that draws an item's plan");
    }),
  },
  ...["claude", "opencode", "codex"].map((runtime) => ({
    name: `${T01} outline — the installed command runs the mechanical half first, then adds, then draws: ${runtime}`,
    run: () => {
      const text = renderedAssess(runtime);
      const mechanical = text.indexOf("aof work assess <ref> --json");
      const firstDocument = text.indexOf("Read the item's `SPEC.md`");
      const add = text.indexOf("aof work assess <ref> --add <file>");
      const plan = text.indexOf("aof diagram plan <ref> plan --json");
      const exported = text.indexOf("aof diagram export <ref> plan --json");
      assert.ok(mechanical >= 0 && firstDocument > mechanical, "the mechanical half runs before any item document is read");
      assert.ok(add > firstDocument, "additions are handed back with --add");
      assert.match(text, /every one needs a `reason`/u, "each with a reason");
      assert.ok(plan > add && exported > plan, "then it plans and exports the diagram");
      assert.match(text, /Never edit `execution\/plan\.json` by hand/u);
    },
  })),
  ...[
    ['"judgement": "not-needed"', /\*\*`"judgement": "not-needed"`\*\* means there is nothing to add[^.]*\. Go on to draw/u],
    ['a refusal from "assess"', /\*\*A refusal from `assess`\*\* \(a non-zero exit\) writes nothing\. Report its code and message, and stop/u],
    ['"available": false', /\*\*`"available": false`\*\*[^:]*: the plan stays written and nothing is drawn/u],
  ].map(([answer, outcome]) => ({
    name: `${T01} outline — the command stops on what the mechanical half answers: ${answer}`,
    run: () => assert.match(renderedAssess("claude"), outcome),
  })),

  // ── task 02 · the plan is drawn beside it ────────────────────────────────────────────────────
  {
    name: `${T02} E9 — an item's plan is drawn and exported beside the plan`,
    run: () => withFixture({}, async (fx) => {
      const before = await readFile(at(fx, PLAN), "utf8");
      const answer = json(aof(fx, "diagram", "plan", "07", "plan", "--json"));
      assert.equal(answer.available, true);
      assert.equal(answer.paths.source, SOURCE_PATH, "execution/plan.html is the one file to write");
      for (const name of ["refine", "build", "security-review", "verify"]) assert.match(answer.brief, new RegExp(`: ${name} \\(`, "u"), name);
      assert.match(answer.brief, /security-review \(model\) — ADR-002 changes how the session token is signed/u, "a non-default step carries its reason");
      assert.equal(await readFile(at(fx, PLAN), "utf8"), before, "planning the drawing writes nothing");

      await writeFile(at(fx, SOURCE_PATH), DRAWN, "utf8");
      const workspace = await loadWorkspace(fx.project);
      const result = await invoke("diagram:export", { ref: "07", adr: "plan" }, { workspace, diagramRasterizer: rasterizer(WRITES).injected, env: {} });
      assert.equal(getCommand("diagram:export").cli.exit(result), 0);
      assert.deepEqual(result.written, [PNG_PATH]);
      assert.ok(exists(fx, PNG_PATH), "execution/plan.png is written beside execution/plan.json");
    }),
  },
  {
    name: `${T02} E10 — a range's plan is drawn in the range's own folder`,
    run: () => withFixture({}, async (fx) => {
      await mkdir(at(fx, RANGE), { recursive: true });
      await writeFile(at(fx, `${RANGE}/plan.json`), `${JSON.stringify(RANGE_PLAN, null, 2)}\n`, "utf8");
      const answer = json(aof(fx, "diagram", "plan", "07-09", "plan", "--json"));
      assert.equal(answer.available, true);
      assert.equal(answer.paths.source, `${RANGE}/plan.html`);
      for (const node of RANGE_PLAN.nodes) {
        const line = answer.brief.split("\n").find((text) => text.startsWith(`Node ${node.id} (${node.kind}`));
        assert.ok(line, `${node.id} is named with its kind`);
        assert.ok(line.includes(node.reason), `${node.id} carries its reason`);
        for (const edge of node.after) assert.ok(line.includes(edge), `${node.id} names its edge from ${edge}`);
      }
    }),
  },
  {
    name: `${T02} E11 — an item with no plan is refused and the remedy is named`,
    run: () => withFixture({}, async (fx) => {
      const result = aof(fx, "diagram", "plan", "07/02", "plan", "--json");
      assert.equal(result.status, 1);
      const { code, message } = refusal(result);
      assert.equal(code, "plan-not-assessed");
      assert.match(message, /aof work assess 07\/02/u);
    }),
  },
  {
    name: `${T02} — a milestone's diagram draws its build waves inside the item`,
    run: () => withFixture({
      stories: {
        "01": { files: "[src/a.mjs]" },
        "02": { files: "[src/b.mjs]" },
        "03": { files: "[src/c.mjs]", depends: "[01]" },
        "04": { files: "[src/d.mjs]", depends: "[02]" },
      },
    }, async (fx) => {
      const { brief } = json(aof(fx, "diagram", "plan", "07", "plan", "--json"));
      const lines = brief.split("\n");
      const build = lines.findIndex((line) => /: build \(/u.test(line));
      const next = lines.findIndex((line, index) => index > build && /^Step \d+:/u.test(line));
      const inside = lines.slice(build + 1, next).join("\n");
      assert.match(inside, /Wave 1: 07\/01 s01, 07\/02 s02/u);
      assert.match(inside, /Wave 2: 07\/03 s03, 07\/04 s04/u);
    }),
  },
  {
    name: `${T02} — a hand-edited plan that is not a valid plan is refused by name, never drawn half-read`,
    run: () => withFixture({ plan: { schema: 1, item: "07", type: "milestone", assessed: { at: "2026-12-12T00:00:00.000Z", stage: "intake" }, range: null, steps: [step("build"), step("deploy")] } }, async (fx) => {
      const result = aof(fx, "diagram", "plan", "07", "plan", "--json");
      assert.equal(result.status, 1);
      assert.equal(refusal(result).code, "plan-invalid");
    }),
  },
  {
    name: `${T02} — a story the build waves never reach is named in the brief, never dropped`,
    run: () => withFixture({ stories: { "01": { files: "[src/a.mjs]" }, "02": { files: "[src/b.mjs]", depends: "[03]" }, "03": { files: "[src/c.mjs]", depends: "[02]" } } }, async (fx) => {
      const { brief } = json(aof(fx, "diagram", "plan", "07", "plan", "--json"));
      assert.match(brief, /Never reached \(a depends cycle\): .*07\/02.*07\/03|Never reached \(a depends cycle\): .*07\/03.*07\/02/u);
    }),
  },
  {
    name: `${T02} — with no generator, the plan stays and the fix is named`,
    run: () => withFixture({ registry: false }, async (fx) => {
      const before = await readFile(at(fx, PLAN), "utf8");
      const result = aof(fx, "diagram", "plan", "07", "plan", "--json");
      assert.equal(result.status, 0, result.stderr);
      const answer = json(result);
      assert.equal(answer.available, false);
      assert.ok(typeof answer.fix === "string" && answer.fix.length > 0, "the generator's fix is named");
      assert.equal(await readFile(at(fx, PLAN), "utf8"), before, "execution/plan.json is unchanged");
      assert.equal(exists(fx, SOURCE_PATH), false, "no plan.html is written");
    }),
  },
];
