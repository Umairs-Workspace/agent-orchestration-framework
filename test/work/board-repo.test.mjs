// milestone 219 / story 07 — a product spans repos on one Linear workspace (219/ADR-008). Each
// product is an initiative holding its projects from every repo, every item carries its repo's
// label, and each repo's AOF reads and writes only the items carrying it. The CLI cases run in a
// scratch project named after its repo, whose board is the shipped Linear template over a recorded
// workspace that persists between processes (219/03's recording), shared with a second repo,
// voicevox-app. The adapter cases drive the template's adapter over the same recording. Nothing
// here reaches a real tracker; AOF_GLOBAL_HOME and HOME are the project's own.
import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";
import { spawnSyncHardened } from "../support/cli-spawn.mjs";
import { linearRecording } from "../golden/fixtures/work-stream/linear-adapter.test-support.mjs";
import { linearBoardState, scriptLinearBoard } from "../golden/fixtures/work-stream/linear-board.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const cliPath = path.join(repoRoot, "packages", "core", "bin", "aof.mjs");
const templatesDir = path.join(repoRoot, "packages", "work", "assets", "boards");
const support = new URL("../golden/fixtures/work-stream/linear-adapter.test-support.mjs", import.meta.url).href;

const REPO = "software-factory";
const OTHER = "voicevox-app";
const PRODUCT = { id: "initiative-software-factory", name: "software-factory" };
const MILESTONE = "wiki/work/00_milestone_ingest";

const front = fields => `---\n${Object.entries(fields).map(([key, value]) => `${key}: ${value}`).join("\n")}\n---\n`;
const feature = (title, scenario) => `@executable @cli @work\nFeature: ${title}\n  Scenario: ${scenario}\n    Given a feed\n    Then it is read\n`;
const story = (number, slug, title) => `${front({ type: "story", number, slug, title: `"${title}"`, parent: "00", depends: "[]", status: "not-started", schema: 1, created: "2026-12-06", updated: "2026-12-06" })}# 00/${number} · ${title}\n\n## User story\n\nAs an operator,\nI want ${title.toLowerCase()},\nso that no event is missed.\n\n## Tasks\n\n- [ ] [It works](tasks/00_works.feature)\n`;

// Milestone 00 · Ingest with its stories 00/01 · Event feed and 00/03 · Replay, one task each.
function seed(root) {
  const files = {
    [`${MILESTONE}/SPEC.md`]: `${front({ type: "milestone", number: "00", slug: "ingest", title: '"Ingest"', status: "in-progress", depends: "[]", schema: 1, created: "2026-12-06", updated: "2026-12-06" })}# 00 · Ingest\n\n## Objective\n\nEvents arrive once.\n`,
    [`${MILESTONE}/stories/01_story_event-feed/STORY.md`]: story("01", "event-feed", "Event feed"),
    [`${MILESTONE}/stories/01_story_event-feed/tasks/00_works.feature`]: feature("It works", "The feed is read"),
    [`${MILESTONE}/stories/03_story_replay/STORY.md`]: story("03", "replay", "Replay"),
    [`${MILESTONE}/stories/03_story_replay/tasks/00_works.feature`]: feature("It works", "The range is replayed"),
  };
  for (const [rel, text] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    writeFileSync(path.join(root, rel), text);
  }
}

// A scratch project named after its repo, whose board is the shipped Linear template over the
// persisted recording. `board` adds values to the definition's `board:`.
async function repoProject(run, { files = true, board = {}, initiatives = [PRODUCT], legacy = false } = {}) {
  const scratch = realpathSync(mkdtempSync(path.join(os.tmpdir(), "aof-219-07-")));
  const root = path.join(scratch, REPO);
  try {
    const home = path.join(root, "home");
    mkdirSync(home, { recursive: true });
    const boards = path.join(root, ".aof", "boards");
    mkdirSync(boards, { recursive: true });
    const definition = yaml.load(await readFile(path.join(templatesDir, "linear", "board.yaml"), "utf8"), { schema: yaml.JSON_SCHEMA });
    Object.assign(definition.board, { team: "ENG", repo: REPO }, board);
    // A definition from before identity was declared names its journal by every board: value.
    if (legacy) delete definition.identity;
    writeFileSync(path.join(boards, "board.yaml"), JSON.stringify({ ...definition, adapter: "./shim.mjs" }, null, 2));
    const stateFile = path.join(boards, "linear-board.json");
    const options = { home, stateFile, logBodies: true, board, initiatives };
    writeFileSync(path.join(boards, "shim.mjs"), `
      import { linearRecording } from ${JSON.stringify(support)};
      const recording = await linearRecording(${JSON.stringify(options)});
      export const readItems = input => recording.adapter.readItems(input);
      export const readChanges = input => recording.adapter.readChanges(input);
      export const applyChanges = input => recording.adapter.applyChanges(input);
      export const previewChanges = input => recording.adapter.dryRun(input);
      export const accessProbe = input => recording.adapter.accessProbe(input);
      export const readDocuments = input => recording.adapter.readDocuments(input);
      export const writeDocuments = input => recording.adapter.writeDocuments(input);
      export const setup = (input, context) => recording.setup(input, context.definition);
    `);
    writeFileSync(path.join(root, ".aof", "aof.config.json"), JSON.stringify({ name: REPO, work: { dir: "./wiki/work", store: { manifest: ".aof/boards/board.yaml" } } }, null, 2));
    cpSync(path.join(repoRoot, ".aof", "templates", "work"), path.join(root, ".aof", "templates", "work"), { recursive: true });
    mkdirSync(path.join(root, "wiki", "work"), { recursive: true });
    if (files) seed(root);
    const cli = (...args) => spawnSyncHardened(process.execPath, [cliPath, "work", ...args], {
      cwd: root, encoding: "utf8",
      env: { ...process.env, NODE_NO_WARNINGS: "1", AOF_GLOBAL_HOME: path.join(root, "global"), HOME: home, USERPROFILE: home, CLAUDE_CODE_SESSION_ID: "" },
    });
    const ok = (...args) => {
      const answer = cli(...args);
      assert.equal(answer.status, 0, `aof work ${args.join(" ")}\n${answer.stdout}\n${answer.stderr}`);
      return answer;
    };
    const fx = {
      root, home, stateFile, cli, ok,
      board: () => linearBoardState(stateFile),
      script: change => scriptLinearBoard(stateFile, change),
      requests: () => linearBoardState(stateFile).requests ?? [],
      project: (ref, repo = REPO) => fx.board().projects.find(raw => raw.name.startsWith(`${ref} · `) && raw.labelIds.includes(`project-repo-${repo}`)),
      issue: ref => fx.board().issues.find(raw => raw.title.startsWith(`${ref} · `)),
      publish: ref => ok("publish-board", ref, "--refinement-complete", "--descendants", "--json"),
      // The recording in this process, over the same persisted workspace, to seed it.
      async seed(body) {
        const recording = await linearRecording(options);
        await body(recording);
        await recording.save();
      },
    };
    return await run(fx);
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
}

async function recorded(run, options = {}) {
  const home = mkdtempSync(path.join(os.tmpdir(), "aof-219-07-home-"));
  try {
    return await run(await linearRecording({ home, ...options }));
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
}

const mutations = requests => requests.filter(entry => /Create|Update|Delete|Description|Content/u.test(entry.operation ?? ""));
const P00 = "a0000000-0000-4000-8000-000000000000";
const P03 = "a0000000-0000-4000-8000-000000000003";
const V00 = "b0000000-0000-4000-8000-000000000000";
const V03 = "b0000000-0000-4000-8000-000000000003";
const V0002 = "b0000000-0000-4000-8000-000000000002";
const projectChange = (key, ref, dependsIds) => ({ key, id: key, ref, type: "milestone", title: "Ingest", status: "in-progress", rank: Number(ref), membership: "active", parentId: null, dependsIds });

export const boardRepoTests = [
  // R1 · Each product is an initiative that holds its projects from every repo
  { name: "219/07 task00 E1 · Publishing a milestone adds its project to the product's initiative", run: () => repoProject(async fx => {
    fx.publish("00");
    assert.deepEqual(fx.project("00").initiativeIds, [PRODUCT.id]);
    const before = mutations(fx.requests()).length;
    fx.ok("status", "00/01", "in-progress", "--json");
    assert.ok(!fx.requests().slice(before).some(entry => entry.operation === "AofInitiativeToProjectCreate"), "an issue write files nothing under the initiative");
  }, { board: { initiative: PRODUCT.name } }) },
  { name: "219/07 task00 E3 · A teammate's other initiative is kept", run: () => repoProject(async fx => {
    fx.publish("00");
    fx.script(state => {
      state.initiatives.push({ id: "initiative-q1", name: "Q1 roadmap" });
      state.projects.find(raw => raw.name.startsWith("00 · ")).initiativeIds.push("initiative-q1");
    });
    fx.ok("status", "00", "in-review", "--json");
    const project = fx.project("00");
    assert.equal(project.statusId, "status-in-review");
    assert.deepEqual(project.initiativeIds, [PRODUCT.id, "initiative-q1"]);
    assert.ok(!fx.requests().some(entry => /Initiative\w*Delete|InitiativeToProjectDelete/u.test(entry.operation ?? "")), "nothing ever removes a project from an initiative");
  }, { board: { initiative: PRODUCT.name } }) },

  // R2 · Every item names its repo
  { name: "219/07 task01 E4 · Every project, issue and sub-issue AOF creates carries the Repo label", run: () => repoProject(async fx => {
    fx.publish("00");
    fx.ok("board", "push", "00", "--json");
    const state = fx.board();
    const story = fx.issue("00/01");
    const task = state.issues.find(raw => raw.parentId === story.id);
    assert.ok(task, "the task is a sub-issue of its story");
    for (const [raw, kind, type] of [[fx.project("00"), "project", "milestone"], [story, "issue", "story"], [task, "issue", "task"]]) {
      assert.ok(raw.labelIds.includes(`${kind}-repo-${REPO}`), `${raw.name ?? raw.title} carries Repo › ${REPO}`);
      assert.ok(raw.labelIds.includes(`${kind}-${type}`), `${raw.name ?? raw.title} carries its work type`);
    }
  }) },
  { name: "219/07 task01 E11 · A teammate's own label survives AOF's writes", run: () => repoProject(async fx => {
    fx.publish("00");
    fx.script(state => { state.issues.find(raw => raw.title.startsWith("00/03 · ")).labelIds.push("issue-customer"); });
    fx.ok("status", "00/03", "in-progress", "--json");
    fx.ok("status", "00/03", "in-review", "--json");
    const issue = fx.issue("00/03");
    assert.equal(issue.stateId, "state-in-review");
    assert.deepEqual([...issue.labelIds].sort(), ["issue-customer", `issue-repo-${REPO}`, "issue-story"]);
  }) },

  // R3 · Each repo reads and writes only its own items
  { name: "219/07 task02 E7 · Two repos' items with the same ref never mix", run: () => repoProject(async fx => {
    await fx.seed(recording => {
      recording.add.project({ id: P00, ref: "00", title: "Ingest" });
      recording.add.project({ id: V00, ref: "00", title: "Voice capture", repo: OTHER });
      recording.add.project({ id: V03, ref: "03", title: "Playback", repo: OTHER });
    });
    const answer = fx.cli("list", "--json");
    assert.equal(answer.status, 0, answer.stdout + answer.stderr);
    assert.doesNotMatch(answer.stdout + answer.stderr, /work-board-ambiguous-ref/u);
    const listed = JSON.stringify(JSON.parse(answer.stdout));
    assert.match(listed, /"ingest"/u);
    assert.doesNotMatch(listed, /voice-capture|playback/u, "no voicevox-app item is listed");
  }, { files: false }) },
  { name: "219/07 task02 E8 · A relation to another repo's item is not read, and is kept on write", run: () => recorded(async recording => {
    recording.add.project({ id: P00, ref: "00", title: "Ingest" });
    recording.add.project({ id: P03, ref: "03", title: "Replay" });
    recording.add.project({ id: V03, ref: "03", title: "Playback", repo: OTHER });
    recording.add.projectRelation({ project: P00, dependsOn: V03 });
    const [item] = (await recording.adapter.readItems({ ids: [P00] })).items;
    assert.deepEqual([item.depends, item.dependsIds], [[], []], "no dependency on software-factory's own 03");
    const { results } = await recording.adapter.applyChanges({ changes: [projectChange(P00, "00", [P03])] });
    assert.equal(results[0].outcome, "applied", JSON.stringify(results[0]));
    const live = recording.projectRelations.filter(relation => relation.projectId === P00 && relation.archivedAt == null).map(relation => relation.relatedProjectId);
    assert.deepEqual(live.sort(), [P03, V03].sort(), "voicevox-app's 03 still blocks 00, beside the new dependency");
    const [after] = (await recording.adapter.readItems({ ids: [P00] })).items;
    assert.deepEqual([after.depends, after.dependsIds], [["03"], [P03]]);
  }) },
  { name: "219/07 task02 E9 · An item whose Repo label was removed reads as missing", run: () => repoProject(async fx => {
    fx.publish("00");
    fx.script(state => {
      const project = state.projects.find(raw => raw.name.startsWith("00 · "));
      project.labelIds = project.labelIds.filter(id => id !== `project-repo-${REPO}`);
    });
    const [found] = JSON.parse(fx.ok("find", "00", "--json").stdout);
    assert.equal(found.fault?.code, "work-board-linked-item-missing", JSON.stringify(found));
    assert.match(found.fault.message, /linked to 00\b/u);
    const moved = fx.cli("status", "00", "in-review", "--json");
    assert.equal(moved.status, 1, "work on 00 stops");
    assert.equal(JSON.parse(moved.stdout).code, "work-board-conflict");
    assert.equal(fx.board().projects.find(raw => raw.name.startsWith("00 · ")).statusId, "status-in-progress", "nothing was written");
  }) },
  { name: "219/07 task02 E10 · Another repo's edits do not reach this repo's change feed", run: () => recorded(async recording => {
    recording.add.project({ id: P00, ref: "00", title: "Ingest" });
    recording.add.project({ id: V00, ref: "00", title: "Voice capture", repo: OTHER });
    recording.add.issue({ id: V0002, ref: "00/02", title: "Wake word", projectId: V00, repo: OTHER });
    const { cursor } = await recording.adapter.readChanges({});
    recording.advance(5);
    recording.teammate(V0002, { title: "00/02 · Wake word, tuned" });
    recording.add.label({ id: `repo-${OTHER}`, name: OTHER, group: "Repo" });
    const voicevox = await recording.adapterFor({ repo: OTHER });
    assert.deepEqual((await voicevox.readChanges({ cursor })).changes.map(change => change.id), [V0002], "voicevox-app sees its own edit");
    const next = await recording.adapter.readChanges({ cursor });
    assert.deepEqual(next.changes, [], "software-factory's poll reports no change");
    assert.equal(next.coverage, true);
  }) },

  // F-03 (verify, 2026-12-06): team VOI held four issues AOF never created, and two of them made
  // every verb in software-factory refuse with work-board-ambiguous-ref, naming ref undefined.
  { name: "219/07 task04 F-03 · A teammate's issues with no ref leave the work verbs working", run: () => repoProject(async fx => {
    fx.publish("00");
    fx.script(state => {
      const story = state.issues.find(raw => raw.title.startsWith("00/01 · "));
      for (const [suffix, title] of [["1", "Investigate webhook latency"], ["2", "Rotate the signing key"]]) {
        state.issues.push({ ...structuredClone(story), id: `c0000000-0000-4000-8000-00000000000${suffix}`, title, parentId: null });
      }
    });
    const listed = fx.cli("list", "--json");
    assert.equal(listed.status, 0, listed.stdout + listed.stderr);
    assert.doesNotMatch(listed.stdout + listed.stderr, /work-board-ambiguous-ref|webhook latency|signing key/u);
    assert.match(listed.stdout, /"event-feed"/u);
    const [found] = JSON.parse(fx.ok("find", "00", "--json").stdout);
    assert.equal(found.ref, "00");
    assert.equal(found.fault ?? null, null, JSON.stringify(found));
  }) },
  { name: "219/07 task04 F-03 · A linked item that lost its ref still reports its fault", run: () => repoProject(async fx => {
    fx.publish("00");
    let id;
    fx.script(state => {
      const story = state.issues.find(raw => raw.title.startsWith("00/03 · "));
      id = story.id;
      story.title = "Replay";
    });
    const [found] = JSON.parse(fx.ok("find", "00/03", "--json").stdout);
    assert.equal(found.fault?.code, "linear-board-record", JSON.stringify(found));
    assert.match(found.fault.message, new RegExp(`${id}.*missing ref`, "u"));
  }) },

  // F-06 (verify, 2026-12-06): init added repo and initiative to software-factory's board: block,
  // which named a new, empty journal, and publish planned to create all nine published items again.
  { name: "219/07 task04 F-06 · A value added to board: keeps the workspace's links", run: () => repoProject(async fx => {
    fx.publish("00");
    const dir = path.join(fx.root, ".aof", "board-state");
    const journals = () => readdirSync(dir).filter(name => name.endsWith(".json") && !name.endsWith(".documents.json")).sort();
    const [legacy] = journals();
    const file = path.join(fx.root, ".aof", "boards", "board.yaml");
    const definition = JSON.parse(readFileSync(file, "utf8"));
    writeFileSync(file, JSON.stringify({ ...definition, identity: ["workspace", "team"], board: { ...definition.board, initiative: PRODUCT.name } }, null, 2));
    const preview = fx.ok("board", "publish", "--dry-run", "--json").stdout;
    assert.doesNotMatch(preview, /"action": ?"create"/u, preview);
    assert.match(preview, /"action": ?"verify"/u);
    assert.deepEqual(journals(), [legacy], "a dry run renames nothing");
    fx.ok("status", "00/01", "in-progress", "--json");
    const [adopted] = journals();
    assert.equal(journals().length, 1);
    assert.notEqual(adopted, legacy, "the first write claim names the journal by the identity keys");
    assert.ok(Object.keys(JSON.parse(readFileSync(path.join(dir, adopted), "utf8")).links).length >= 3, "its links came with it");
    assert.doesNotMatch(fx.ok("board", "publish", "--dry-run", "--json").stdout, /"action": ?"create"/u);
  }, { legacy: true }) },

  // R4 · AOF leaves a team's own project milestones alone
  { name: "219/07 task02 E12 · A project milestone and its issues are kept as they are", run: () => repoProject(async fx => {
    fx.publish("00");
    fx.script(state => {
      const project = state.projects.find(raw => raw.name.startsWith("00 · "));
      project.projectMilestones = [{ id: "milestone-beta", name: "Beta" }];
      state.issues.find(raw => raw.title.startsWith("00/03 · ")).projectMilestoneId = "milestone-beta";
    });
    const before = fx.requests().length;
    fx.ok("status", "00/03", "in-progress", "--json");
    fx.ok("board", "push", "00", "--json");
    assert.deepEqual(fx.project("00").projectMilestones, [{ id: "milestone-beta", name: "Beta" }]);
    assert.equal(fx.issue("00/03").projectMilestoneId, "milestone-beta");
    const sent = fx.requests().slice(before).filter(entry => entry.variables?.input && Object.hasOwn(entry.variables.input, "projectMilestoneId"));
    assert.deepEqual(sent, [], "no request sets or clears an issue's project milestone");
  }) },
];
