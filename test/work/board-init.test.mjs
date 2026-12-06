// milestone 219 / story 05 — `aof work board init <template>` (219/ADR-006): templates chosen by
// name, installed and selected; the template's setup signs the node in, picks the team and
// prepares the board, keeping what exists; and the board verbs grouped under `aof work board`.
// Linear cases run in process over the recorded workspace (219/01's transport), through a path
// template whose adapter hands every operation to that recording. Nothing reaches a real tracker.
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { chmod, cp, mkdir, mkdtemp, readFile, realpath, rm, stat, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSyncHardened } from "../support/cli-spawn.mjs";
import { createBoardInitCommand } from "../../packages/work/src/commands.mjs";
import { createTerminalIo, initBoard } from "../../packages/work/src/commands/board-init.mjs";
import { FIXTURE_CLIENT, FIXTURE_SECRET, linearRecording } from "../golden/fixtures/work-stream/linear-adapter.test-support.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const cliPath = path.join(repoRoot, "packages", "core", "bin", "aof.mjs");
const templatesDir = path.join(repoRoot, "packages", "work", "assets", "boards");
const WORK_TYPES = ["Epic", "Story", "Task", "Chore", "Research", "Acceptance", "Prototype"];
const VOICEVOX_MISSING = ["label:Work type", ...WORK_TYPES.map(name => `label:Work type/${name}`)];

async function project() {
  const root = await realpath(await mkdtemp(path.join(os.tmpdir(), "aof-219-05-")));
  await mkdir(path.join(root, ".aof"), { recursive: true });
  await mkdir(path.join(root, "wiki", "work"), { recursive: true });
  const configPath = path.join(root, ".aof", "aof.config.json");
  await writeFile(configPath, `${JSON.stringify({ name: "orchard", work: { dir: "./wiki/work" } }, null, 2)}\n`);
  const home = path.join(root, "home");
  await mkdir(home);
  return { root, home, configPath, workspace: { projectRoot: root, configPath, aofDir: path.join(root, ".aof"), config: {} } };
}

async function withProject(body) {
  const fx = await project();
  try {
    return await body(fx);
  } finally {
    delete globalThis.__aof21905;
    await rm(fx.root, { recursive: true, force: true });
  }
}

// The shipped Linear template, with an adapter that answers from the recorded workspace.
async function recordedTemplate(root) {
  const dir = path.join(root, "templates", "linear");
  await cp(path.join(templatesDir, "linear"), dir, { recursive: true });
  await writeFile(path.join(dir, "adapter.mjs"), [
    "const recording = () => globalThis.__aof21905;",
    "export const readItems = input => recording().adapter.readItems(input);",
    "export const readChanges = input => recording().adapter.readChanges(input);",
    "export const applyChanges = input => recording().adapter.applyChanges(input);",
    "export const previewChanges = input => recording().adapter.dryRun(input);",
    "export const accessProbe = input => recording().adapter.accessProbe(input);",
    "export const setup = (input, context) => recording().setup(input, context.definition);",
    "export const readDocuments = input => recording().adapter.readDocuments(input);",
    "export const writeDocuments = input => recording().adapter.writeDocuments(input);",
    "",
  ].join("\n"));
  return dir;
}

// An I/O port that answers from a script and records every question.
function scriptedIo({ interactive = true, answers = [], secrets = [], choices = [] } = {}) {
  const calls = [];
  const said = [];
  const needs = question => Object.assign(new Error(`"${question}" needs an answer: run it in a terminal.`), { code: "board-init-needs-terminal", needsTerminal: true });
  return {
    interactive, calls, said,
    say: text => said.push(text),
    async ask(question, options) { calls.push(["ask", question, options?.key]); if (!interactive) throw needs(question); return answers.shift() ?? ""; },
    async askSecret(question) { calls.push(["askSecret", question]); if (!interactive) throw needs(question); return secrets.shift() ?? ""; },
    async choose(question, options, extra) { calls.push(["choose", question, options.map(option => option.value), extra?.key]); if (!interactive) throw needs(question); return choices.shift() ?? options[0].value; },
  };
}

async function linear(fx, options = {}) {
  globalThis.__aof21905 = await linearRecording({ home: fx.home, ...options });
  return globalThis.__aof21905;
}

const init = (fx, input, io, cwd = fx.root) => initBoard(input, { workspace: fx.workspace, templatesDir, io, cwd });
const linearInit = async (fx, io, extra = {}) => init(fx, { template: await recordedTemplate(fx.root), ...extra }, io);
const mutations = recording => recording.requests.filter(entry => /Aof(?:Setup)?\w*(?:Create|Update|Delete)$/u.test(entry.operation ?? ""));
const command = createBoardInitCommand({ templatesDir: async () => templatesDir });

function cli(fx, args, env = {}) {
  return spawnSyncHardened(process.execPath, [cliPath, "work", ...args], {
    cwd: fx.root, encoding: "utf8",
    env: { ...process.env, NODE_NO_WARNINGS: "1", AOF_GLOBAL_HOME: path.join(fx.root, "global"), HOME: fx.home, USERPROFILE: fx.home, ...env },
  });
}

export const boardInitTests = [
  // R1 · Board templates ship with AOF and are chosen by name
  { name: "219/05 task00 E1 · With no name, init lists the shipped templates and writes nothing", run: () => withProject(async fx => {
    const before = await readFile(fx.configPath, "utf8");
    const answer = cli(fx, ["board", "init", "--json"]);
    assert.equal(answer.status, 0, answer.stderr);
    const listed = JSON.parse(answer.stdout).listed;
    assert.deepEqual(listed.map(entry => entry.name), ["azure-devops", "linear"]);
    assert.ok(listed.every(entry => entry.description.length > 0));
    const human = cli(fx, ["board", "init"]);
    assert.match(human.stdout, /linear\s+Linear — /u);
    assert.equal(await readFile(fx.configPath, "utf8"), before);
    assert.equal(existsSync(path.join(fx.root, ".aof", "boards")), false);
    assert.equal(existsSync(path.join(fx.home, ".aof")), false);
  }) },
  { name: "219/05 task00 E2 · An unknown template is refused, naming those available", run: () => withProject(async fx => {
    const answer = cli(fx, ["board", "init", "jira", "--json"]);
    assert.equal(answer.status, 1);
    const refusal = JSON.parse(answer.stdout);
    assert.equal(refusal.code, "board-template-unknown");
    assert.match(refusal.error, /linear/u);
    assert.match(refusal.error, /azure-devops/u);
    assert.equal(existsSync(path.join(fx.root, ".aof", "boards")), false);
  }) },
  { name: "219/05 task00 E3 · A team's own template is installed from a path", run: () => withProject(async fx => {
    const dir = path.join(fx.root, "our-board");
    await mkdir(dir);
    await writeFile(path.join(dir, "template.yaml"), "description: Our own board.\n");
    await writeFile(path.join(dir, "board.yaml"), [
      "version: 1", "board:", "  project: orchard", "adapter: ./board.mjs",
      "mappings:", "  types: { story: Card }", "  states: { story: { not-started: Todo } }",
      "  fields: { ref: ref, title: title, correlation: key, membership: lane }", "  relations: { parent: parent, depends: after }", "  order: rank",
      "operations: { readItems: readItems, readChanges: readChanges, applyChanges: applyChanges }", "",
    ].join("\n"));
    await writeFile(path.join(dir, "board.mjs"), "export const readItems = () => ({ items: [] });\nexport const readChanges = () => ({ changes: [], cursor: null });\nexport const applyChanges = () => ({ results: [] });\n");
    const answer = cli(fx, ["board", "init", "./our-board", "--json"]);
    assert.equal(answer.status, 0, answer.stderr + answer.stdout);
    const result = JSON.parse(answer.stdout);
    assert.deepEqual(result.install.copied.sort(), ["board.mjs", "board.yaml", "template.yaml"]);
    assert.equal(JSON.parse(await readFile(fx.configPath, "utf8")).work.store.manifest, ".aof/boards/our-board/board.yaml");
  }) },
  { name: "219/05 task00 The Linear template uses product terms, and describes everything it needs", async run() {
    const yamlText = await readFile(path.join(templatesDir, "linear", "board.yaml"), "utf8");
    assert.match(yamlText, /labelGroup: Work type/u);
    const block = yamlText.slice(yamlText.indexOf("  types:"), yamlText.indexOf("  fields:"));
    const types = Object.fromEntries([...block.matchAll(/^ {4}(milestone|story|task|chore|spike|uat|prototype): (\S+)$/gmu)].map(match => [match[1], match[2]]));
    assert.deepEqual(types, { milestone: "Epic", story: "Story", task: "Task", chore: "Chore", spike: "Research", uat: "Acceptance", prototype: "Prototype" });
    const spec = JSON.parse(await readFile(path.join(templatesDir, "linear", "setup.json"), "utf8"));
    for (const name of ["Backlog", "Todo", "In Progress", "Blocked", "In Review", "Done"]) assert.ok(spec.states[name]?.description, `state ${name}`);
    for (const name of ["Backlog", "Planned", "In Progress", "Blocked", "In Review", "Completed", "Paused", "Canceled"]) assert.ok(spec.projectStatuses[name]?.description, `status ${name}`);
    assert.ok(spec.labelGroup.description);
    for (const name of WORK_TYPES) assert.ok(spec.labels[name]?.description, `label ${name}`);
  } },

  // R2 · Init installs the template into the project and selects it
  { name: "219/05 task01 E4 · A project with no board gets the template and selects it", run: () => withProject(async fx => {
    await linear(fx);
    const result = await linearInit(fx, scriptedIo());
    assert.ok(result.install.copied.includes("board.yaml") && result.install.copied.includes("setup.mjs"));
    assert.ok(existsSync(path.join(fx.root, ".aof", "boards", "linear", "board.yaml")));
    const config = JSON.parse(await readFile(fx.configPath, "utf8"));
    assert.equal(config.work.store.manifest, ".aof/boards/linear/board.yaml");
    assert.equal(config.name, "orchard", "the rest of the config is kept");
    assert.equal(result.access.ok, true);
  }) },
  { name: "219/05 task01 E5 · A project on another board is refused, and nothing is written", run: () => withProject(async fx => {
    await writeFile(fx.configPath, `${JSON.stringify({ work: { dir: "./wiki/work", store: { manifest: ".aof/boards/azure-devops/board.yaml" } } }, null, 2)}\n`);
    const before = await readFile(fx.configPath, "utf8");
    const answer = cli(fx, ["board", "init", "linear", "--json"]);
    assert.equal(answer.status, 1);
    const refusal = JSON.parse(answer.stdout);
    assert.equal(refusal.code, "board-init-other-board");
    assert.match(refusal.error, /azure-devops\/board\.yaml/u);
    assert.equal(await readFile(fx.configPath, "utf8"), before);
    assert.equal(existsSync(path.join(fx.root, ".aof", "boards", "linear")), false);
  }) },
  { name: "219/05 task01 E6 · An installed, edited copy is adopted and kept", run: () => withProject(async fx => {
    await linear(fx);
    await linearInit(fx, scriptedIo());
    const file = path.join(fx.root, ".aof", "boards", "linear", "board.yaml");
    const edited = `${await readFile(file, "utf8")}# edited by the team\n`;
    await writeFile(file, edited);
    const again = await linearInit(fx, scriptedIo());
    assert.equal(await readFile(file, "utf8"), edited);
    assert.deepEqual(again.install.copied, []);
    assert.equal(again.selected, false);
  }) },
  { name: "219/05 task01 Values the adapter chooses are written into the project's copy only", run: () => withProject(async fx => {
    await linear(fx);
    const result = await linearInit(fx, scriptedIo());
    assert.equal(result.values["board.team"], "ENG");
    const installed = await readFile(path.join(fx.root, ".aof", "boards", "linear", "board.yaml"), "utf8");
    assert.match(installed, /^ {2}team: "ENG"$/mu);
    assert.match(installed, /^ {2}workspace: "fixture"$/mu);
    assert.match(installed, /milestone: &governed/u, "anchors and comments are kept");
    assert.match(await readFile(path.join(templatesDir, "linear", "board.yaml"), "utf8"), /team: your-team-key/u);
  }) },

  // R3 · Init signs this node in through the template's adapter
  { name: "219/05 task02 E7 · Missing credentials are asked for, hidden, written owner-only and checked", run: () => withProject(async fx => {
    const recording = await linear(fx, { credentials: false });
    const io = scriptedIo({ answers: [FIXTURE_CLIENT], secrets: [FIXTURE_SECRET] });
    const result = await linearInit(fx, io);
    assert.equal(result.signIn, "signed-in");
    assert.deepEqual(io.calls.slice(0, 2).map(call => call[0]), ["ask", "askSecret"], "the secret is asked for without echo");
    const file = path.join(fx.home, ".aof", "credentials", "linear.json");
    assert.equal((await stat(file)).mode & 0o777, 0o600);
    assert.equal((await stat(path.dirname(file))).mode & 0o777, 0o700);
    assert.deepEqual(JSON.parse(await readFile(file, "utf8")), { clientId: FIXTURE_CLIENT, clientSecret: FIXTURE_SECRET });
    assert.equal(recording.requests[0].endpoint, "oauth/token", "a token is minted before init goes on");
  }) },
  { name: "219/05 task02 E8 · Accepted credentials are not asked for again", run: () => withProject(async fx => {
    await linear(fx);
    const io = scriptedIo();
    const result = await linearInit(fx, io);
    assert.equal(result.signIn, "accepted");
    assert.deepEqual(io.calls, []);
  }) },
  { name: "219/05 task02 E9 · A refused secret is asked for again and not kept", run: () => withProject(async fx => {
    await linear(fx, { credentials: false });
    const io = scriptedIo({ answers: [FIXTURE_CLIENT, FIXTURE_CLIENT], secrets: ["not-the-secret", FIXTURE_SECRET] });
    const result = await linearInit(fx, io);
    assert.equal(result.signIn, "signed-in");
    assert.ok(io.said.some(text => /refused those credentials/u.test(text)));
    assert.equal(io.calls.filter(call => call[0] === "askSecret").length, 2);
    const saved = await readFile(path.join(fx.home, ".aof", "credentials", "linear.json"), "utf8");
    assert.ok(!saved.includes("not-the-secret"));
    assert.equal(JSON.parse(saved).clientSecret, FIXTURE_SECRET);
  }) },
  { name: "219/05 task02 E10 · Without a terminal nothing is prompted, and init names the file and the fix", run: () => withProject(async fx => {
    const answer = cli(fx, ["board", "init", "linear", "--json"]);
    assert.equal(answer.status, 1);
    const refusal = JSON.parse(answer.stdout);
    assert.equal(refusal.code, "board-init-needs-terminal");
    assert.match(refusal.error, /credentials[\\/]linear\.json/u);
    assert.match(refusal.error, /aof work board init linear" in a terminal/u);
    assert.doesNotMatch(answer.stderr, /client ID|hidden/u, "no prompt was written");
    assert.equal(JSON.parse(await readFile(fx.configPath, "utf8")).work.store, undefined, "a failed sign-in leaves the project on its files");
  }) },
  ...[
    ["signed in", 0, "accepted"],
    ["signed out", 1, null],
  ].map(([state, code, signIn]) => ({
    name: `219/05 task02 E11 [outline] the Azure template with az ${state}`,
    run: () => withProject(async fx => {
      const bin = path.join(fx.root, "bin");
      await mkdir(bin);
      // `account show` answers by the state; a token is never issued, so no request leaves the machine.
      await writeFile(path.join(bin, "az"), `#!/bin/sh\nif [ "$2" = "show" ]; then exit ${code}; fi\nexit 1\n`);
      await chmod(path.join(bin, "az"), 0o755);
      const saved = process.env.PATH;
      process.env.PATH = `${bin}${path.delimiter}${saved}`;
      try {
        const input = { template: "azure-devops", set: { "board.organization": "contoso", "board.project": "Orchard" } };
        if (signIn) {
          const result = await init(fx, input, scriptedIo({ interactive: false }));
          assert.equal(result.signIn, signIn);
          assert.deepEqual(result.values, { "board.organization": "contoso", "board.project": "Orchard", "board.area": "Orchard\\AOF" });
        } else {
          await assert.rejects(init(fx, input, scriptedIo({ interactive: false })), { code: "azure-board-auth", message: /az login/u });
        }
      } finally {
        process.env.PATH = saved;
      }
    }),
  })),
  { name: "219/05 task02 E22 · Init's answer and messages carry no credential", run: () => withProject(async fx => {
    const recording = await linear(fx, { credentials: false, missing: VOICEVOX_MISSING });
    const io = scriptedIo({ answers: [FIXTURE_CLIENT], secrets: [FIXTURE_SECRET] });
    const result = await linearInit(fx, io);
    const texts = [JSON.stringify(result), command.cli.render(result), ...io.said];
    for (const text of texts) {
      assert.ok(!text.includes(FIXTURE_SECRET), "no client secret");
      for (const token of recording.tokenValues()) assert.ok(!text.includes(token), "no token");
      assert.doesNotMatch(text, /authorization|bearer/iu);
    }
  }) },

  // R4 · Init picks the team
  { name: "219/05 task03 E12 · A single team is chosen without asking", run: () => withProject(async fx => {
    await linear(fx);
    const io = scriptedIo();
    const result = await linearInit(fx, io);
    assert.equal(result.values["board.team"], "ENG");
    assert.deepEqual(io.calls, []);
  }) },
  { name: "219/05 task03 E13 · Several teams are asked about, unless one is set", run: () => withProject(async fx => {
    const teams = [{ id: "team-eng", key: "ENG", name: "Engineering" }, { id: "team-ops", key: "OPS", name: "Operations" }];
    await linear(fx, { teams });
    const io = scriptedIo({ choices: ["ENG"] });
    const asked = await linearInit(fx, io);
    assert.deepEqual(io.calls, [["choose", "Which Linear team keeps this project's work?", ["ENG", "OPS"], "board.team"]]);
    assert.equal(asked.values["board.team"], "ENG");
    await rm(path.join(fx.root, ".aof", "boards"), { recursive: true, force: true });
    const quiet = scriptedIo({ interactive: false });
    const set = await linearInit(fx, quiet, { set: { "board.team": "ENG" } });
    assert.deepEqual(quiet.calls, []);
    assert.equal(set.values["board.team"], "ENG");
  }) },

  // R5 · Init prepares the board and keeps what exists
  { name: "219/05 task03 E14 · On a VoiceVox-shaped workspace, states are adopted and the Work type labels created", run: () => withProject(async fx => {
    const recording = await linear(fx, { missing: VOICEVOX_MISSING });
    const result = await linearInit(fx, scriptedIo());
    for (const name of ["Backlog", "Todo", "In Progress", "Blocked", "In Review", "Done"]) assert.ok(recording.team.states.some(state => state.name === name));
    assert.equal(recording.team.states.length, 7, "no state was created");
    for (const labels of [recording.team.issueLabels, recording.team.projectLabels]) {
      const group = labels.find(label => label.isGroup && label.name === "Work type");
      assert.ok(group?.description, "the group is created with its description");
      for (const name of WORK_TYPES) {
        const label = labels.find(entry => entry.name === name && entry.parent?.name === "Work type");
        assert.ok(label?.description, `${name} is created under Work type with its description`);
      }
    }
    assert.equal(result.created.length, 16);
    assert.ok(result.adopted.includes("state In Review") || result.described.some(name => name.includes("In Review")));
    assert.equal(result.access.ok, true);
  }) },
  { name: "219/05 task03 E15 · An empty description is filled, and written text is kept", run: () => withProject(async fx => {
    const kept = "All work is built and waiting for review or acceptance";
    const recording = await linear(fx, { descriptions: { "status:In Review": kept } });
    const result = await linearInit(fx, scriptedIo());
    assert.equal(recording.team.statuses.find(status => status.name === "In Review").description, kept);
    assert.equal(recording.team.statuses.find(status => status.name === "Paused").description, "A prototype set aside, to be picked up again.");
    assert.ok(result.described.includes('project status "Paused"'));
    assert.ok(!result.described.includes('project status "In Review"'));
  }) },
  { name: "219/05 task03 E16 · A second run changes nothing and reports the board ready", run: () => withProject(async fx => {
    const recording = await linear(fx, { missing: VOICEVOX_MISSING });
    await linearInit(fx, scriptedIo());
    const writes = mutations(recording).length;
    const again = await linearInit(fx, scriptedIo());
    assert.equal(mutations(recording).length, writes, "no create or update is sent");
    assert.deepEqual([again.created, again.described], [[], []]);
    assert.match(command.cli.render(again), /Board ready; nothing needed changing\./u);
  }) },
  { name: "219/05 task03 E17 · What Linear refuses the app is listed for an administrator, the rest is done, and init exits 1", run: () => withProject(async fx => {
    const forbid = ["AofSetupStateUpdate", "AofSetupStatusUpdate", "AofSetupStatusCreate"];
    const recording = await linear(fx, { missing: [...VOICEVOX_MISSING, "status:Paused"], forbid });
    const result = await linearInit(fx, scriptedIo());
    assert.equal(result.created.length, 16, "every label is created with the app's own access");
    assert.ok(result.missing.includes('create project status "Paused" in Linear → Settings → Projects → Statuses (Linear: You do not have permission to perform this action)'));
    assert.ok(!result.missing.some(step => step.startsWith("describe")), "a refused description is not missing work");
    assert.match(result.note, /Descriptions not added to .*Backlog.*: Linear lets only an admin edit statuses/u);
    assert.ok(result.missing.every(step => / in Linear → Settings → /u.test(step)), "each names where to do it");
    assert.match(result.permission, /Each line says why and where/u);
    assert.ok(!recording.team.statuses.some(status => status.name === "Paused"));
    assert.equal(command.cli.exit(result), 1);
  }) },
  { name: "219/05 task03 E17 · A refused label group leaves its labels listed, not orphaned", run: () => withProject(async fx => {
    const recording = await linear(fx, { missing: VOICEVOX_MISSING, forbid: ["AofSetupIssueLabelCreate"] });
    const result = await linearInit(fx, scriptedIo());
    assert.ok(result.missing.includes('create issue label "Work type" in Linear → Settings → Issue labels (Linear: You do not have permission to perform this action)'));
    assert.ok(result.missing.includes('create issue label "Work type/Epic" in Linear → Settings → Issue labels (its group could not be created)'));
    assert.ok(result.created.includes('project label "Work type/Epic"'), "project labels still go through");
    assert.equal(recording.requests.filter(entry => entry.operation === "AofSetupIssueLabelCreate").length, 1, "no child create is tried without its group");
  }) },
  // Found by the live run: Linear label names are unique whatever their group or case.
  { name: "219/05 task05 A label name another group already holds is listed, and the rest is still done", run: () => withProject(async fx => {
    const recording = await linear(fx, { missing: VOICEVOX_MISSING });
    recording.team.projectLabels.push({ id: "old-group", name: "AOF type", isGroup: true, parent: null, description: "" },
      { id: "old-story", name: "story", isGroup: false, parent: { id: "old-group", name: "AOF type" }, description: "" });
    const result = await linearInit(fx, scriptedIo());
    assert.ok(result.missing.includes('create project label "Work type/Story" in Linear → Settings → Projects → Labels (Linear already has a label "AOF type/story"; label names are unique whatever their group or case, so rename or remove it)'));
    assert.ok(result.created.includes('project label "Work type/Epic"') && result.created.includes('issue label "Work type/Story"'));
    assert.equal(recording.requests.filter(entry => entry.operation === "AofSetupProjectLabelCreate" && entry.variables?.input?.name === "Story").length, 0, "the clash is never sent");
  }) },
  { name: "219/05 task05 Issue labels are created workspace-wide, which Linear allows the app", run: () => withProject(async fx => {
    const recording = await linear(fx, { missing: VOICEVOX_MISSING });
    await linearInit(fx, scriptedIo());
    const creates = recording.requests.filter(entry => entry.operation === "AofSetupIssueLabelCreate");
    assert.equal(creates.length, 8);
    assert.ok(creates.every(entry => entry.variables.input.teamId === undefined), "no issue label is created on a team");
  }) },
  { name: "219/05 task03 E18 · A dry run writes nothing anywhere", run: () => withProject(async fx => {
    const before = await readFile(fx.configPath, "utf8");
    const answer = cli(fx, ["board", "init", "linear", "--dry-run", "--json"]);
    assert.equal(answer.status, 0, answer.stderr + answer.stdout);
    const result = JSON.parse(answer.stdout);
    assert.ok(result.install.copied.includes("board.yaml"));
    assert.equal(result.selected, true);
    assert.equal(result.signIn, "needed");
    assert.ok(result.planned.some(step => /^sign in as the Linear OAuth app/u.test(step)));
    assert.equal(await readFile(fx.configPath, "utf8"), before);
    assert.equal(existsSync(path.join(fx.root, ".aof", "boards")), false);
    assert.equal(existsSync(path.join(fx.home, ".aof")), false);
    // Signed in, the dry run names each item it would create, and sends no write.
    const recording = await linear(fx, { missing: VOICEVOX_MISSING });
    const planned = await linearInit(fx, scriptedIo(), { dryRun: true });
    assert.ok(planned.planned.includes('create issue label "Work type"'));
    assert.ok(planned.planned.includes('create project label "Work type/Research"'));
    assert.deepEqual(mutations(recording), []);
    assert.equal(existsSync(path.join(fx.root, ".aof", "boards")), false);
  }) },
  { name: "219/05 task03 Setup asks Linear for no admin scope, and stores no token", run: () => withProject(async fx => {
    const recording = await linear(fx, { missing: VOICEVOX_MISSING });
    await linearInit(fx, scriptedIo());
    const grants = recording.requests.filter(entry => entry.endpoint === "oauth/token");
    assert.ok(grants.length > 0 && grants.every(entry => !entry.scope.split(",").includes("admin")));
    assert.ok(mutations(recording).length > 0);
    const stored = [await readFile(path.join(fx.home, ".aof", "credentials", "linear.json"), "utf8"), await readFile(path.join(fx.root, ".aof", "boards", "linear", "board.yaml"), "utf8")].join("\n");
    for (const token of recording.tokenValues()) assert.ok(!stored.includes(token));
  }) },

  // R6 · The board verbs live under "aof work board"
  { name: "219/05 task04 E19 · Publish previews under its new name, and publish-stream is gone", run: () => withProject(async fx => {
    const answer = cli(fx, ["board", "publish", "--dry-run", "--json"]);
    assert.equal(answer.status, 0, answer.stderr);
    assert.equal(JSON.parse(answer.stdout).skipped, "local-file-mode");
    const old = cli(fx, ["publish-stream", "--json"]);
    assert.equal(old.status, 1);
  }) },
  ...[
    [["board-access", "--json"], ["board", "access", "--json"], "aof work board access"],
    [["resync-board", "17/02", "--json"], ["board", "resync", "17/02", "--json"], "aof work board resync"],
  ].map(([old, renamed, replacement]) => ({
    name: `219/05 task04 E20 [outline] "aof work ${old[0]}" still runs and names "${replacement}"`,
    run: () => withProject(async fx => {
      const before = cli(fx, old);
      const after = cli(fx, renamed);
      assert.equal(before.status, after.status);
      assert.equal(before.stdout, after.stdout);
      assert.match(before.stderr, new RegExp(`renamed: ${replacement}`, "u"));
      assert.doesNotMatch(after.stderr, /renamed:/u);
    }),
  })),

  // Found by the live run (task 05): Linear refuses an over-complex query with HTTP 400 and says why.
  { name: "219/05 task05 A query Linear refuses names Linear's reason, not just the status", async run() {
    const { createLinearGraphql } = await import("../../packages/work/assets/boards/linear/graphql.mjs");
    const reply = (body, status) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
    const request = async url => String(url).endsWith("/oauth/token")
      ? reply({ access_token: "fixture-token", expires_in: 3600 }, 200)
      : reply({ errors: [{ message: "Query too complex" }] }, 400);
    const graphql = createLinearGraphql({ request, credentials: { clientId: "id", clientSecret: "secret" } });
    await assert.rejects(graphql.send("query { teams { nodes { id } } }"), { code: "linear-board-http", message: "Linear answered HTTP 400: Query too complex." });
  } },
  // The terminal port the CLI hands the adapter.
  { name: "219/05 task02 The terminal port hides the secret and asks nothing without a terminal", async run() {
    const input = Object.assign(new EventEmitter(), { isTTY: true, raw: [], setRawMode(on) { this.raw.push(on); }, resume() {}, pause() {} });
    const output = { isTTY: true, text: "", write(chunk) { this.text += chunk; } };
    const io = createTerminalIo({ input, output, template: "linear" });
    const pending = io.askSecret("Linear client secret");
    input.emit("data", Buffer.from("s3cr"));
    input.emit("data", Buffer.from("x\u007fet\r"));
    assert.equal(await pending, "s3cret");
    assert.deepEqual(input.raw, [true, false]);
    assert.ok(!output.text.includes("s3c"), "no character of the secret reaches the screen");
    const offline = createTerminalIo({ input: { isTTY: false }, output: { isTTY: false, write() {} }, template: "linear" });
    await assert.rejects(offline.ask("Azure DevOps project", { key: "board.project" }), { code: "board-init-needs-terminal", message: /--set board\.project=<value>.*aof work board init linear" in a terminal/u });
    await assert.rejects(offline.askSecret("Linear client secret"), { code: "board-init-needs-terminal" });
  } },
];
