// milestone 219 / story 06 — the board is the only copy of the work: a board definition that
// declares `documents: board` holds each item's documents, its tasks as sub-issues and its ADR
// diagrams, and AOF pulls them when a phase starts and pushes them when it ends (219/ADR-007).
// Every case runs the public CLI in a scratch project whose board is the shipped Linear template over
// a recorded Linear workspace that persists between processes (219/03's recording). The template's
// adapter is wrapped by a shim that only hands each operation to that recording, so nothing here
// reaches a real tracker. AOF_GLOBAL_HOME and HOME are the project's own.
import assert from "node:assert/strict";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";
import { spawnSyncHardened } from "../support/cli-spawn.mjs";
import { loadBoardDefinition } from "../../packages/work/src/store/board-definition.mjs";
import { inAofStyle, sameInAofTerms } from "../../packages/work/src/store/board-documents.mjs";
import { linearBoardState, scriptLinearBoard } from "../golden/fixtures/work-stream/linear-board.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const cliPath = path.join(repoRoot, "packages", "core", "bin", "aof.mjs");
const templatesDir = path.join(repoRoot, "packages", "work", "assets", "boards");
const support = new URL("../golden/fixtures/work-stream/linear-adapter.test-support.mjs", import.meta.url).href;

const MILESTONE = "wiki/work/00_milestone_ingest";
const FEED = `${MILESTONE}/stories/01_story_event-feed`;
const REPLAY = `${MILESTONE}/stories/03_story_replay`;
const RECORDS = ["ARCHITECTURE", "RESEARCH", "DESIGN", "SECURITY", "REGRESSION", "VERIFICATION", "STATE"];
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"><rect width="4" height="4"/></svg>\n';

const front = fields => `---\n${Object.entries(fields).map(([key, value]) => `${key}: ${value}`).join("\n")}\n---\n`;
const feature = (title, scenario) => `@executable @cli @work\nFeature: ${title}\n  Scenario: ${scenario}\n    Given a feed\n    Then it is read\n`;

// The files of milestone 00 · Ingest, its stories 00/01 · Event feed and 00/03 · Replay, and the
// work dir's own TESTING.md. Every file AOF must leave in wiki/work carries a marker of its own.
function seed(root) {
  const files = {
    [`${MILESTONE}/SPEC.md`]: `${front({ type: "milestone", number: "00", slug: "ingest", title: '"Ingest"', status: "in-progress", depends: "[]", schema: 1, created: "2026-12-05", updated: "2026-12-05" })}# 00 · Ingest\n\n## Objective\n\nEvents arrive once and in order.\n\n## Scope\n\nThe feed and its replay.\n`,
    [`${MILESTONE}/ARCHITECTURE.md`]: `---\ndoc: architecture\n---\n# 00 · Ingest\n\n## ADR-001 · Read the feed in pages\n\nThe feed is read fifty events at a time.\n\n## ADR-002 · Guard by comparison\n\nThe guard compares before it writes.\n\n![ADR-002](diagrams/ADR-002-compare-guard.svg)\n\nThe end.\n`,
    ...Object.fromEntries(RECORDS.filter(name => name !== "ARCHITECTURE").map(name => [`${MILESTONE}/${name}.md`, `# 00 · ${name}\n\nThe ${name.toLowerCase()} record of the ingest.\n\nA second paragraph.\n`])),
    [`${MILESTONE}/diagrams/ADR-002-compare-guard.svg`]: SVG,
    [`${MILESTONE}/diagrams/ADR-002-compare-guard.html`]: "<html>MARKER-diagram-html</html>\n",
    [`${MILESTONE}/mocks/Integrations.dc.html`]: "<html>MARKER-mock-html</html>\n",
    [`${MILESTONE}/mocks/Integrations.png`]: "MARKER-mock-png\n",
    [`${MILESTONE}/runs/node-6eb3/run.json`]: '{"note":"MARKER-run-record"}\n',
    [`${MILESTONE}/observability/snapshots/report.md`]: "# MARKER-observability\n",
    [`${MILESTONE}/FEEDBACK.ndjson`]: '{"kind":"MARKER-feedback"}\n',
    [`${FEED}/STORY.md`]: `${front({ type: "story", number: "01", slug: "event-feed", title: '"Event feed"', parent: "00", depends: "[]", status: "not-started", reads: "[wiki/work/00_milestone_ingest/ARCHITECTURE.md#ADR-001]", files: "[src/feed.mjs, test/feed.test.mjs]", schema: 1, created: "2026-12-05", updated: "2026-12-05" })}# 00/01 · Event feed\n\n## User story\n\nAs an operator,\nI want the feed read in pages,\nso that no event is missed.\n\n## Tasks\n\n- [x] [The feed is read](tasks/00_feed.feature)\n- [ ] [The client pages](tasks/01_client.feature)\n`,
    [`${FEED}/EXAMPLES.md`]: "# 00/01 · Event feed — example map\n\n## R1 · The feed is read in pages\n- E1 · Fifty events make one page [proposed]\n",
    [`${FEED}/OUTCOME.md`]: "# 00/01 · Outcome\n\nThe feed is read.\n",
    [`${FEED}/tasks/00_feed.feature`]: feature("The feed is read", "Fifty events make one page"),
    [`${FEED}/tasks/01_client.feature`]: feature("The client pages", "The client asks for the next page"),
    [`${REPLAY}/STORY.md`]: `${front({ type: "story", number: "03", slug: "replay", title: '"Replay"', parent: "00", depends: "[]", status: "not-started", schema: 1, created: "2026-12-05", updated: "2026-12-05" })}# 00/03 · Replay\n\n## User story\n\nAs an operator,\nI want a missed range replayed,\nso that the feed has no gap.\n\n## Notes\n\nReplays are rare.\n\n## Tasks\n\n- [ ] [The range is replayed](tasks/00_range.feature)\n- [ ] [The client resumes](tasks/01_client.feature)\n`,
    [`${REPLAY}/EXAMPLES.md`]: "# 00/03 · Replay — example map\n\n## R1 · A missed range is replayed\n- E1 · Events 40 to 60 are replayed [proposed]\n",
    [`${REPLAY}/tasks/00_range.feature`]: feature("The range is replayed", "Events 40 to 60 are replayed"),
    [`${REPLAY}/tasks/01_client.feature`]: feature("The client resumes", "The client resumes after the range"),
    "wiki/work/TESTING.md": "# Testing\n\nMARKER-testing-instructions\n",
  };
  for (const [rel, text] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    writeFileSync(path.join(root, rel), text);
  }
  return files;
}

async function linearDefinition() {
  const definition = yaml.load(await readFile(path.join(templatesDir, "linear", "board.yaml"), "utf8"), { schema: yaml.JSON_SCHEMA });
  definition.board.team = "ENG";
  return definition;
}

// A scratch project whose board is the shipped Linear template over the persisted recording.
async function boardProject(run, { restyle = false, markdown } = {}) {
  const root = realpathSync(mkdtempSync(path.join(os.tmpdir(), "aof-219-06-")));
  try {
    const home = path.join(root, "home");
    mkdirSync(home);
    const boards = path.join(root, ".aof", "boards");
    mkdirSync(boards, { recursive: true });
    writeFileSync(path.join(boards, "board.yaml"), JSON.stringify({ ...await linearDefinition(), adapter: "./shim.mjs", ...(markdown && { markdown }) }, null, 2));
    const stateFile = path.join(boards, "linear-board.json");
    writeFileSync(path.join(boards, "shim.mjs"), `
      import { linearRecording } from ${JSON.stringify(support)};
      const recording = await linearRecording(${JSON.stringify({ home, stateFile, logBodies: true, restyle })});
      export const readItems = input => recording.adapter.readItems(input);
      export const readChanges = input => recording.adapter.readChanges(input);
      export const applyChanges = input => recording.adapter.applyChanges(input);
      export const previewChanges = input => recording.adapter.dryRun(input);
      export const accessProbe = input => recording.adapter.accessProbe(input);
      export const readDocuments = input => recording.adapter.readDocuments(input);
      export const writeDocuments = input => recording.adapter.writeDocuments(input);
      export const setup = (input, context) => recording.setup(input, context.definition);
    `);
    writeFileSync(path.join(root, ".aof", "aof.config.json"), JSON.stringify({ name: "ingest", work: { dir: "./wiki/work", store: { manifest: ".aof/boards/board.yaml" } } }, null, 2));
    cpSync(path.join(repoRoot, ".aof", "templates", "work"), path.join(root, ".aof", "templates", "work"), { recursive: true });
    const files = seed(root);
    const cli = (...args) => {
      const answer = spawnSyncHardened(process.execPath, [cliPath, "work", ...args], {
        cwd: root, encoding: "utf8",
        env: { ...process.env, NODE_NO_WARNINGS: "1", AOF_GLOBAL_HOME: path.join(root, "global"), HOME: home, USERPROFILE: home, CLAUDE_CODE_SESSION_ID: "" },
      });
      return { ...answer, json: () => JSON.parse(answer.stdout) };
    };
    const ok = (...args) => {
      const answer = cli(...args);
      assert.equal(answer.status, 0, `aof work ${args.join(" ")}\n${answer.stdout}\n${answer.stderr}`);
      return answer;
    };
    const fx = {
      root, home, files, stateFile, cli, ok,
      read: rel => readFileSync(path.join(root, rel), "utf8"),
      write: (rel, text) => { mkdirSync(path.dirname(path.join(root, rel)), { recursive: true }); writeFileSync(path.join(root, rel), text); },
      exists: rel => existsSync(path.join(root, rel)),
      board: () => linearBoardState(stateFile),
      script: change => scriptLinearBoard(stateFile, change),
      requests: () => linearBoardState(stateFile).requests ?? [],
      // The requests a step made, and its answer.
      during(step) {
        const before = fx.requests().length;
        const answer = step();
        return { answer, requests: fx.requests().slice(before) };
      },
      project: ref => fx.board().projects.find(raw => raw.name.startsWith(`${ref} · `)),
      issue: ref => fx.board().issues.find(raw => raw.title.startsWith(`${ref} · `)),
      documents: id => fx.board().documents.filter(document => document.projectId === id || document.issueId === id),
      document: (id, title) => fx.documents(id).find(document => document.title === title),
      journal() {
        const dir = path.join(root, ".aof", "board-state");
        const name = readdirSync(dir).find(file => /^[0-9a-f]{64}\.json$/u.test(file));
        return JSON.parse(readFileSync(path.join(dir, name), "utf8"));
      },
      entry: ref => Object.values(fx.journal().links).find(entry => entry.ref === ref),
      publish: ref => ok("publish-board", ref, "--refinement-complete", "--descendants", "--json"),
    };
    return await run(fx);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

// Background of task 02 and 03: milestone 00 and its stories published, and their text pushed.
async function pushedProject(run) {
  return boardProject(async fx => {
    fx.publish("00");
    fx.ok("board", "push", "00", "--json");
    return run(fx);
  });
}

const mutations = requests => requests.filter(entry => /Create|Update|Delete|Description|Content|FileUpload/u.test(entry.operation ?? ""));
const payloads = requests => requests.flatMap(entry => {
  const input = entry.variables?.input ?? {};
  return [input.content, input.description, input.title, entry.variables?.filename].filter(value => typeof value === "string");
});
// A teammate's edit as Linear records it: the text changes and its updatedAt moves.
const teammate = (raw, values, state) => Object.assign(raw, values, { updatedAt: (state.clock += 1000) });


// Installs a board definition into a scratch project and loads it with the shared loader.
async function loadDefinition(write) {
  const root = await mkdtemp(path.join(os.tmpdir(), "aof-219-06-load-"));
  try {
    const dir = path.join(root, ".aof", "boards", "custom");
    await write(dir);
    return await loadBoardDefinition({ projectRoot: root }, ".aof/boards/custom/board.yaml");
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

const minimalBoard = (extra = "", operations = "") => [
  "version: 1", "board:", "  project: orchard", "adapter: ./board.mjs", extra,
  "mappings:", "  types: { story: Card }", "  states: { story: { not-started: Todo } }",
  "  fields: { ref: ref, title: title, correlation: key, membership: lane }", "  relations: { parent: parent, depends: after }", "  order: rank",
  `operations: { readItems: readItems, readChanges: readChanges, applyChanges: applyChanges${operations} }`, "",
].filter(line => line !== "").join("\n");
const minimalAdapter = [
  "globalThis.__aof21906Imported = true;",
  "export const readItems = () => ({ items: [] });", "export const readChanges = () => ({ changes: [], cursor: null });",
  "export const applyChanges = () => ({ results: [] });", "export const readDocuments = () => ({ items: [] });",
  "export const writeDocuments = () => ({ results: [] });", "",
].join("\n");

async function customBoard(documentsLine, operations) {
  return loadDefinition(async dir => {
    mkdirSync(dir, { recursive: true });
    await writeFile(path.join(dir, "board.yaml"), minimalBoard(documentsLine, operations));
    await writeFile(path.join(dir, "board.mjs"), minimalAdapter);
  });
}

const DOCUMENT_OPERATIONS = ", readDocuments: readDocuments, writeDocuments: writeDocuments";

// E8's rows share one push of milestone 00 and its stories: what every request carried, and each
// file's bytes before and after.
let leftInWiki;
function leftInWikiRun() {
  leftInWiki ??= boardProject(async fx => {
    const rows = ["mocks/Integrations.dc.html", "mocks/Integrations.png", "diagrams/ADR-002-compare-guard.html", "runs/node-6eb3/run.json", "observability/snapshots/report.md", "FEEDBACK.ndjson"];
    const before = Object.fromEntries(rows.map(rel => [rel, fx.read(`${MILESTONE}/${rel}`)]));
    fx.publish("00");
    before[".aof-board-key"] = fx.read(`${MILESTONE}/.aof-board-key`);
    fx.ok("board", "push", "00", "--json");
    const after = Object.fromEntries(Object.keys(before).map(rel => [rel, fx.read(`${MILESTONE}/${rel}`)]));
    return { before, after, requests: fx.requests() };
  });
  return leftInWiki;
}

export const boardDocumentsTests = [
  // ── task 00 · R1 · A board definition says whether it holds the documents ─────────────────────
  { name: "219/06 task00 E1 · The Linear template holds the documents and Azure keeps the repository", async run() {
    for (const [name, documents] of [["linear", "board"], ["azure-devops", "repository"]]) {
      const board = await loadDefinition(dir => cp(path.join(templatesDir, name), dir, { recursive: true }));
      assert.equal(board.documents, documents, name);
      assert.equal(typeof board.readDocuments, documents === "board" ? "function" : "undefined", `${name} readDocuments`);
      assert.equal(typeof board.writeDocuments, documents === "board" ? "function" : "undefined", `${name} writeDocuments`);
    }
    // The Azure and alternate boards declare nothing, so their 209/05 replays run as they did: the
    // story's test selection runs test/golden/work-stream.test.mjs's azure and alternate lanes.
    const alternate = yaml.load(await readFile(path.join(repoRoot, "test", "golden", "fixtures", "work-stream", "alternate-board.yaml"), "utf8"), { schema: yaml.JSON_SCHEMA });
    const azure = yaml.load(await readFile(path.join(templatesDir, "azure-devops", "board.yaml"), "utf8"), { schema: yaml.JSON_SCHEMA });
    for (const definition of [alternate, azure]) {
      assert.equal(Object.hasOwn(definition, "documents"), false);
      assert.equal(Object.hasOwn(definition.operations, "readDocuments"), false);
    }
  } },
  { name: "219/06 task00 E2 · A board that holds the documents must name its document operations", async run() {
    delete globalThis.__aof21906Imported;
    await assert.rejects(customBoard("documents: board", ", writeDocuments: writeDocuments"),
      error => error.code === "work-board-definition-invalid" && /readDocuments/u.test(error.message));
    assert.equal(globalThis.__aof21906Imported, undefined, "no adapter module is imported");
  } },
  ...[
    ["absent", "", "", answer => assert.equal(answer.documents, "repository")],
    ["repository", "documents: repository", "", answer => assert.equal(answer.documents, "repository")],
    ["board", "documents: board", DOCUMENT_OPERATIONS, answer => {
      assert.equal(answer.documents, "board");
      assert.equal(typeof answer.readDocuments, "function");
      assert.equal(typeof answer.writeDocuments, "function");
    }],
    ["wiki", "documents: wiki", DOCUMENT_OPERATIONS, null],
  ].map(([value, line, operations, check]) => ({
    name: `219/06 task00 [outline] a documents key that is ${value} ${check ? "loads" : "is refused naming documents"}`,
    async run() {
      if (check) return check(await customBoard(line, operations));
      await assert.rejects(customBoard(line, operations), error => error.code === "work-board-definition-invalid" && /documents/u.test(error.message));
    },
  })),
  { name: "219/06 task00 [outline] documents: board needs both operations, and names the missing one", async run() {
    await assert.rejects(customBoard("documents: board", ", readDocuments: readDocuments"), error => /writeDocuments/u.test(error.message));
    await assert.rejects(customBoard("documents: board", ""), error => /readDocuments or writeDocuments/u.test(error.message));
  } },

  // ── task 01 · R2 · Documents, tasks and diagrams have one place each on the board ──────────────
  { name: "219/06 task01 E3 · A milestone's spec is the project overview and its records are project documents", run: () => boardProject(async fx => {
    fx.publish("00");
    fx.ok("board", "push", "00", "--json");
    const project = fx.project("00");
    const { body, frontmatter } = splitSpec(fx.files[`${MILESTONE}/SPEC.md`]);
    assert.ok(project.content.startsWith(body), "the overview holds the SPEC.md body");
    assert.ok(project.content.endsWith("```aof\n" + frontmatter + "```\n"), "its frontmatter travels in the aof block");
    assert.deepEqual(fx.documents(project.id).map(document => document.title).sort(), RECORDS.map(name => `${name}.md`).sort());
    for (const name of RECORDS.filter(name => name !== "ARCHITECTURE")) {
      assert.equal(fx.document(project.id, `${name}.md`).content, fx.files[`${MILESTONE}/${name}.md`], `${name}.md is a project document`);
    }
  }) },
  { name: "219/06 task01 E4 · A story's issue holds its user story and example map", run: () => boardProject(async fx => {
    fx.publish("00");
    fx.ok("board", "push", "00/01", "--json");
    const issue = fx.issue("00/01");
    const { body } = splitSpec(fx.files[`${FEED}/STORY.md`]);
    assert.ok(issue.description.startsWith(`${body}\n## Example map\n\n${fx.files[`${FEED}/EXAMPLES.md`]}`), issue.description);
    assert.equal(fx.document(issue.id, "OUTCOME.md").content, fx.files[`${FEED}/OUTCOME.md`]);
    assert.equal(fx.document(issue.id, "STORY.md"), undefined, "the user story is the description, not a document");
  }) },
  { name: "219/06 task01 E5 · Each task is a sub-issue of its story whose state follows its tick", run: () => boardProject(async fx => {
    fx.publish("00");
    fx.ok("board", "push", "00/01", "--json");
    const story = fx.issue("00/01");
    const tasks = fx.board().issues.filter(raw => raw.parentId === story.id).sort((a, b) => a.title.localeCompare(b.title));
    assert.deepEqual(tasks.map(raw => [raw.title, raw.stateId]), [["00/01/00 · The feed is read", "state-done"], ["00/01/01 · The client pages", "state-todo"]]);
    for (const [raw, file] of [[tasks[0], "00_feed.feature"], [tasks[1], "01_client.feature"]]) {
      assert.equal(raw.description, "```gherkin\n" + fx.files[`${FEED}/tasks/${file}`] + "```\n", "one gherkin block, tags included");
      assert.equal(raw.projectId, fx.project("00").id);
    }
    const listed = fx.ok("list", "--json").json().map(row => row.ref);
    assert.deepEqual(listed.filter(ref => ref.split("/").length > 2), [], "no task is a stream item");
    assert.ok(listed.includes("00/01"));
  }) },
  // F-09 (verify, 2026-12-06): software-factory's stories list their tasks as the STORY template does,
  // in code spans, and all 21 ticked tasks reached VoiceVox in Todo.
  { name: "219/06 task01 F-09 · A task ticked in the STORY template's code-span form reaches the board done", run: () => boardProject(async fx => {
    const file = path.join(fx.root, FEED, "STORY.md");
    writeFileSync(file, readFileSync(file, "utf8").replace("- [x] [The feed is read](tasks/00_feed.feature)", "- [x] `tasks/00_feed.feature` — the feed is read").replace("- [ ] [The client pages](tasks/01_client.feature)", "- [ ] `tasks/01_client.feature` — the client pages"));
    fx.publish("00");
    fx.ok("board", "push", "00/01", "--json");
    const story = fx.issue("00/01");
    const tasks = fx.board().issues.filter(raw => raw.parentId === story.id).sort((a, b) => a.title.localeCompare(b.title));
    assert.deepEqual(tasks.map(raw => raw.stateId), ["state-done", "state-todo"]);
  }) },
  { name: "219/06 task01 E6 · Frontmatter with no Linear field survives the round trip", run: () => boardProject(async fx => {
    fx.publish("00");
    fx.ok("board", "push", "00/01", "--json");
    const pushed = fx.read(`${FEED}/STORY.md`);
    for (const field of ["reads:", "files:", "slug:", "created:"]) assert.ok(pushed.includes(field), field);
    const description = fx.issue("00/01").description;
    assert.equal(description.split("```aof\n").length, 2, "one block titled aof");
    assert.ok(description.endsWith("```aof\n" + splitSpec(pushed).frontmatter + "```\n"), "the description ends with it");
    for (const rel of ["STORY.md", "EXAMPLES.md", "OUTCOME.md", "tasks/00_feed.feature", "tasks/01_client.feature"]) rmSync(path.join(fx.root, FEED, rel));
    fx.ok("board", "pull", "00/01", "--json");
    assert.equal(fx.read(`${FEED}/STORY.md`), pushed, "byte-identical");
    for (const rel of ["EXAMPLES.md", "OUTCOME.md", "tasks/00_feed.feature", "tasks/01_client.feature"]) assert.equal(fx.read(`${FEED}/${rel}`), fx.files[`${FEED}/${rel}`], rel);
  }) },
  { name: "219/06 task01 E7 · An embedded diagram image is uploaded and its link restored on pull", run: () => boardProject(async fx => {
    fx.publish("00");
    const { requests } = fx.during(() => fx.ok("board", "push", "00", "--json"));
    const uploads = fx.board().uploads;
    assert.equal(uploads.length, 1, "uploaded once");
    assert.equal(Buffer.from(uploads[0].received, "base64").toString("utf8"), SVG);
    const put = requests.filter(entry => entry.endpoint === "upload");
    assert.equal(put.length, 1);
    assert.equal(put[0].authorization, undefined, "the app's token never goes to the upload URL");
    const architecture = fx.document(fx.project("00").id, "ARCHITECTURE.md").content;
    assert.match(architecture, /\]\(https:\/\/uploads\.linear\.app\/fixture\/\d+\/ADR-002-compare-guard\.svg\)/u, "the Linear document links the upload");
    assert.doesNotMatch(architecture, /\]\(diagrams\//u);
    const edited = fx.read(`${MILESTONE}/ARCHITECTURE.md`).replace("The end.\n", "The end, revised.\n");
    fx.write(`${MILESTONE}/ARCHITECTURE.md`, edited);
    fx.ok("board", "push", "00", "--json");
    assert.equal(fx.board().uploads.length, 1, "an unchanged diagram is not uploaded again");
    rmSync(path.join(fx.root, MILESTONE, "ARCHITECTURE.md"));
    fx.ok("board", "pull", "00", "--json");
    assert.equal(fx.read(`${MILESTONE}/ARCHITECTURE.md`), edited, "the pulled file links diagrams/ADR-002-compare-guard.svg again");
  }) },
  ...["mocks/Integrations.dc.html", "mocks/Integrations.png", "diagrams/ADR-002-compare-guard.html", "runs/node-6eb3/run.json", "observability/snapshots/report.md", "FEEDBACK.ndjson", ".aof-board-key"].map(rel => ({
    name: `219/06 task01 E8 [outline] ${rel} is never pushed and stays in the item's folder`,
    async run() {
      const { before, after, requests } = await leftInWikiRun();
      const name = path.posix.basename(rel);
      assert.ok(!JSON.stringify(requests).includes(name), `no request names ${name}`);
      // The board key is the Linear ID (219/ADR-003), so it is every request's item ID; it is never
      // a document's text. Every other file's content reaches no request at all.
      const text = before[rel].trim();
      assert.ok(!payloads(requests).some(value => value.includes(text)), `no document carries ${rel}'s content`);
      if (rel !== ".aof-board-key") assert.ok(!JSON.stringify(requests).includes(text), `no request carries ${rel}'s content`);
      assert.equal(after[rel], before[rel], `${rel} is unchanged in wiki/work`);
    },
  })),
  { name: "219/06 task01 E9 · The work dir's own files belong to no item and are never pushed", run: () => boardProject(async fx => {
    fx.publish("00");
    const { requests } = fx.during(() => fx.ok("board", "push", "--json"));
    assert.ok(mutations(requests).length > 0, "the push wrote the items' documents");
    assert.ok(!JSON.stringify(fx.requests()).includes("TESTING.md"));
    assert.ok(!JSON.stringify(fx.requests()).includes("MARKER-testing-instructions"));
    assert.equal(fx.read("wiki/work/TESTING.md"), fx.files["wiki/work/TESTING.md"]);
  }) },
  { name: "219/06 task01 Only the document sync writes documents to a board", async run() {
    const { archTests } = await import("../arch/work/acd-board-document-writes-one-door.test.mjs");
    for (const control of archTests) await control.run();
  } },
];

function splitSpec(text) {
  const match = /^---\n[\s\S]*?\n---\n/u.exec(text);
  return { frontmatter: match[0], body: text.slice(match[0].length) };
}

// The ids a document read in these requests asked for.
const documentReads = requests => requests.filter(entry => /^Aof(?:Issue|Project)Documents$/u.test(entry.operation ?? "")).flatMap(entry => entry.variables?.filter?.id?.in ?? []);
const writesTo = (requests, id) => mutations(requests).filter(entry => entry.variables?.id === id || entry.variables?.input?.issueId === id || entry.variables?.input?.projectId === id);
const before = (text, marker, insert) => text.replace(marker, `${insert}${marker}`);
const AOF_BLOCK = "\n```aof\n";
// A teammate's text goes in above the aof block, where the body ends.
const atBodyEnd = (text, insert) => text.includes(AOF_BLOCK) ? before(text, AOF_BLOCK, insert) : text + insert;

boardDocumentsTests.push(
  // ── task 02 · R3 · A phase pulls the board's changes when it starts and pushes its own when it ends
  { name: "219/06 task02 E10 · Run start pulls the item, its tasks and its milestone", run: () => pushedProject(async fx => {
    fx.script(state => {
      const story = state.issues.find(raw => raw.title.startsWith("00/03 · "));
      teammate(story, { description: story.description.replace("Replays are rare.\n", "Replays are rare.\n\nA teammate's note on replays.\n") }, state);
      const project = state.projects.find(raw => raw.name.startsWith("00 · "));
      teammate(project, { content: project.content.replace("The feed and its replay.\n", "The feed, its replay and its audit.\n") }, state);
    });
    const { requests } = fx.during(() => fx.ok("run-start", "00/03", "--json"));
    assert.ok(fx.read(`${REPLAY}/STORY.md`).includes("A teammate's note on replays.\n"), "STORY.md 00/03 holds the board's text");
    assert.equal(fx.read(`${MILESTONE}/SPEC.md`), fx.files[`${MILESTONE}/SPEC.md`].replace("The feed and its replay.\n", "The feed, its replay and its audit.\n"));
    const feed = fx.issue("00/01");
    const read = new Set(documentReads(requests));
    assert.ok(read.has(fx.issue("00/03").id) && read.has(fx.project("00").id), "the story and its milestone are read");
    for (const raw of [feed, ...fx.board().issues.filter(row => row.parentId === feed.id)]) assert.ok(!read.has(raw.id), `${raw.title} is not read`);
    assert.ok(fx.board().issues.filter(row => row.parentId === fx.issue("00/03").id).every(row => read.has(row.id)), "its tasks are read");
  }) },
  { name: "219/06 task02 E11 · Run completion pushes only what the phase changed", run: () => pushedProject(async fx => {
    fx.ok("run-start", "00/03", "--json");
    fx.write(`${REPLAY}/STORY.md`, fx.read(`${REPLAY}/STORY.md`).replace("Replays are rare.\n", "Replays are rare and short.\n"));
    for (const file of ["00_range.feature", "01_client.feature"]) fx.write(`${REPLAY}/tasks/${file}`, `${fx.read(`${REPLAY}/tasks/${file}`)}    And nothing is lost\n`);
    const { requests } = fx.during(() => fx.ok("run-complete", "00/03", "--outcome", "done", "--json"));
    const story = fx.issue("00/03");
    const tasks = fx.board().issues.filter(raw => raw.parentId === story.id);
    for (const raw of [story, ...tasks]) assert.ok(writesTo(requests, raw.id).some(entry => entry.operation === "AofIssueDescription"), `${raw.title} is written`);
    assert.ok(story.description.includes("Replays are rare and short.\n"));
    for (const raw of tasks) assert.ok(raw.description.includes("    And nothing is lost\n"), raw.title);
    const architecture = fx.document(fx.project("00").id, "ARCHITECTURE.md");
    assert.deepEqual(writesTo(requests, architecture.id), [], "no request writes ARCHITECTURE.md");
    assert.ok(!payloads(requests).some(value => value.includes("Read the feed in pages")), "ARCHITECTURE.md's text is not sent");
  }) },
  { name: "219/06 task02 E12 · A story refine adds reaches the board at the run's completion", run: () => pushedProject(async fx => {
    fx.ok("run-start", "00", "--json");
    const added = `${MILESTONE}/stories/08_story_audit`;
    fx.write(`${added}/STORY.md`, `${front({ type: "story", number: "08", slug: "audit", title: '"Audit"', parent: "00", depends: "[]", status: "not-started", schema: 1, created: "2026-12-05", updated: "2026-12-05" })}# 00/08 · Audit\n\n## User story\n\nAs an auditor,\nI want every event logged,\nso that I can trace it.\n\n## Tasks\n\n- [ ] [Events are logged](tasks/00_log.feature)\n- [ ] [The log is read](tasks/01_read.feature)\n`);
    fx.write(`${added}/EXAMPLES.md`, "# 00/08 · Audit — example map\n\n## R1 · Every event is logged\n- E1 · One event, one line [proposed]\n");
    fx.write(`${added}/tasks/00_log.feature`, feature("Events are logged", "One event makes one line"));
    fx.write(`${added}/tasks/01_read.feature`, feature("The log is read", "The log reads back in order"));
    fx.publish("00");
    const published = fx.issue("00/08");
    assert.ok(published, "the refinement close publishes the issue");
    assert.equal(fx.board().issues.filter(raw => raw.parentId === published.id).length, 2, "and its two sub-issues");
    fx.ok("run-complete", "00", "--outcome", "done", "--json");
    const issue = fx.issue("00/08");
    assert.ok(issue.description.includes("I want every event logged,\n"), "its STORY.md text");
    assert.ok(issue.description.includes("\n## Example map\n\n# 00/08 · Audit — example map\n"), "and its EXAMPLES.md text");
    const tasks = fx.board().issues.filter(raw => raw.parentId === issue.id).sort((a, b) => a.title.localeCompare(b.title));
    assert.deepEqual(tasks.map(raw => raw.title), ["00/08/00 · Events are logged", "00/08/01 · The log is read"]);
    assert.ok(tasks[0].description.includes("Scenario: One event makes one line"));
    assert.ok(tasks[1].description.includes("Scenario: The log reads back in order"));
  }) },
  { name: "219/06 task02 E13 · A check names every difference and writes nothing", run: () => pushedProject(async fx => {
    fx.script(state => {
      const project = state.projects.find(raw => raw.name.startsWith("00 · "));
      const verification = state.documents.find(document => document.projectId === project.id && document.title === "VERIFICATION.md");
      verification.content += "A teammate's finding.\n";
      const story = state.issues.find(raw => raw.title.startsWith("00/03 · "));
      const task = state.issues.find(raw => raw.parentId === story.id && raw.title.startsWith("00/03/01 · "));
      teammate(task, { description: task.description.replace("    Then it is read\n", "    Then it is read again\n") }, state);
    });
    const files = snapshot(fx.root);
    const { answer, requests } = fx.during(() => fx.cli("board", "pull", "--check", "--json"));
    assert.equal(answer.status, 1, answer.stdout + answer.stderr);
    assert.deepEqual(answer.json().differences, [{ ref: "00", document: "VERIFICATION.md" }, { ref: "00/03/01", document: "tasks/01_client.feature" }]);
    assert.deepEqual(snapshot(fx.root), files, "no file in wiki/work is written");
    assert.deepEqual(mutations(requests), [], "nothing on the board is written");
    const human = fx.cli("board", "pull", "--check");
    assert.match(human.stdout, /00 VERIFICATION\.md/u);
    assert.match(human.stdout, /00\/03\/01 tasks\/01_client\.feature/u);
  }) },
  { name: "219/06 task02 F-08 · Each rewrite measured on VoiceVox reads the same in AOF's terms", run() {
    const measured = [
      ["- [x] `tasks/00_store.feature` — done\n", "* [X] `tasks/00_store.feature` — done\n"],
      ["- See https://linear.app/voicevox\n", "* See [https://linear.app/voicevox](<https://linear.app/voicevox>)\n"],
      ["- **Source:** developers.linear.app, \"Webhooks\".\n", "* **Source:** [developers.linear.app](<http://developers.linear.app>), \"Webhooks\".\n"],
      ["[00 Ingest](https://claude.ai/artifact/x#page-m00)\n", "[00 Ingest](<https://claude.ai/artifact/x#page-m00>)\n"],
      ["| #   | Threat (STRIDE)        |\n|---|---|\n", "| \\# | Threat (STRIDE) |\n| -- | -- |\n"],
      ["pr.* events\n", "pr.\\* events\n"],
      ["- **Status:** open\nNo projection reads the feed yet.\n", "* **Status:** open\n  No projection reads the feed yet.\n"],
      ["- _loading_: the notice.\n", "* *loading*: the notice.\n"],
      ["- **00/00 `03_event-contract.feature`, all four — pass.**\n", "* **00/00** `03_event-contract.feature`**, all four — pass.**\n"],
      ["logged `\"the event log is in\nPostgres\"`\n", "logged `\"the event log is in Postgres\"`\n"],
      ["\n# 00 · Ingest — Design\n", "# 00 · Ingest — Design\n"],
      ["<!-- generated -->\n# Regression gate\n", "<!-- generated -->\n\n# Regression gate\n"],
    ];
    for (const [aof, linear] of measured) assert.ok(sameInAofTerms(aof, linear), JSON.stringify(linear));
    assert.equal(inAofStyle("* [X] [Feed](tasks/00_feed.feature)\n* See [https://x.io](<https://x.io>)\n"), "- [x] [Feed](tasks/00_feed.feature)\n- See https://x.io\n");
    assert.ok(!sameInAofTerms("- Events arrive once.\n", "* Events arrive twice.\n"), "a changed word is a difference");
  } },
  // F-08 (verify, 2026-12-06): Linear stores Markdown in its own style, so after software-factory's
  // push every document read back different and a pull would have reformatted wiki/work.
  { name: "219/06 task02 F-08 · A board that restyles Markdown reads as in sync after the push", run: () => boardProject(async fx => {
    const spec = fx.read(`${MILESTONE}/SPEC.md`) + "\n## Links\n\n- See https://linear.app/voicevox for the board.\n";
    fx.write(`${MILESTONE}/SPEC.md`, spec);
    fx.publish("00");
    fx.ok("board", "push", "--json");
    assert.match(fx.project("00").content, /^\* See \[https:\/\/linear\.app\/voicevox\]\(<https:\/\/linear\.app\/voicevox>\)/mu, "the board stored the spec in its own style");
    assert.match(fx.issue("00/01").description, /^\* \[X\] /mu);
    assert.deepEqual(fx.ok("board", "pull", "--check", "--json").json().differences, []);
    const files = snapshot(fx.root);
    fx.ok("board", "pull", "--json");
    assert.deepEqual(snapshot(fx.root), files, "a pull leaves every file as AOF wrote it");
    assert.equal(fx.read(`${MILESTONE}/SPEC.md`), spec);
  }, { restyle: true }) },
  { name: "219/06 task03 F-08 · A teammate's edit on a board that restyles Markdown arrives in AOF's style", run: () => boardProject(async fx => {
    fx.publish("00");
    fx.ok("board", "push", "--json");
    const story = fx.read(`${FEED}/STORY.md`);
    fx.script(state => {
      const issue = state.issues.find(raw => raw.title.startsWith("00/01 · "));
      teammate(issue, { description: issue.description.replace("so that no event is missed.\n", "so that no event is missed, even after a restart.\n\n* [X] Agreed with support\n") }, state);
    });
    fx.ok("board", "pull", "--json");
    assert.equal(fx.read(`${FEED}/STORY.md`), story.replace("so that no event is missed.\n", "so that no event is missed, even after a restart.\n\n- [x] Agreed with support\n"));
    assert.deepEqual(fx.ok("board", "pull", "--check", "--json").json().differences, []);
  }, { restyle: true }) },
  // software-factory 02 F-14 (2026-12-21): a board that stores exact bytes lost the escapes a pull
  // un-styled — `\|` in a Gherkin table cell, `\.` in a regex, a Windows path — though it served them.
  { name: "software-factory 02 F-14 · A board that stores exact bytes restores a document byte for byte", run: () => boardProject(async fx => {
    const escaped = "\n## Escapes\n\n| case | pattern |\n|---|---|\n| a pipe | `a \\| b` |\n| a dot | /v1\\.0/ |\n\n* The log is under C:\\Users\\aof\\logs.\n";
    const architecture = fx.read(`${MILESTONE}/ARCHITECTURE.md`) + escaped;
    fx.write(`${MILESTONE}/ARCHITECTURE.md`, architecture);
    fx.publish("00");
    fx.ok("board", "push", "00", "--json");
    rmSync(path.join(fx.root, MILESTONE, "ARCHITECTURE.md"));
    fx.ok("board", "pull", "00", "--json");
    assert.equal(fx.read(`${MILESTONE}/ARCHITECTURE.md`), architecture, "every escape and the `*` bullet come back as written");
    assert.deepEqual(fx.ok("board", "pull", "--check", "--json").json().differences, []);
  }, { markdown: "exact" }) },
  { name: "software-factory 02 F-14 · A teammate's edit on a board that stores exact bytes arrives as written", run: () => boardProject(async fx => {
    fx.publish("00");
    fx.ok("board", "push", "--json");
    const story = fx.read(`${FEED}/STORY.md`);
    const added = "so that no event is missed.\n\n* Paths like C:\\feed\\in and `a \\| b` stay escaped.\n";
    fx.script(state => {
      const issue = state.issues.find(raw => raw.title.startsWith("00/01 · "));
      teammate(issue, { description: issue.description.replace("so that no event is missed.\n", added) }, state);
    });
    fx.ok("board", "pull", "--json");
    assert.equal(fx.read(`${FEED}/STORY.md`), story.replace("so that no event is missed.\n", added));
  }, { markdown: "exact" }) },
  { name: "software-factory 02 F-14 · markdown is exact or restyled, and restyled when undeclared", async run() {
    assert.equal((await customBoard("documents: board", DOCUMENT_OPERATIONS)).markdown, "restyled");
    assert.equal((await customBoard("documents: board\nmarkdown: exact", DOCUMENT_OPERATIONS)).markdown, "exact");
    await assert.rejects(customBoard("documents: board\nmarkdown: raw", DOCUMENT_OPERATIONS), error => error.code === "work-board-definition-invalid" && /\/markdown/u.test(error.message));
  } },
  { name: "219/06 task02 F-08 · A base kept before the board's read-back is adopted without a write", run: () => boardProject(async fx => {
    fx.publish("00");
    fx.ok("board", "push", "--json");
    const dir = path.join(fx.root, ".aof", "board-state");
    const file = path.join(dir, readdirSync(dir).find(name => name.endsWith(".documents.json")));
    const bases = JSON.parse(readFileSync(file, "utf8"));
    for (const item of Object.values(bases.items)) delete item.rendered;
    writeFileSync(file, JSON.stringify(bases));
    assert.deepEqual(fx.ok("board", "pull", "--check", "--json").json().differences, []);
    const { requests } = fx.during(() => fx.ok("board", "push", "--json"));
    assert.deepEqual(requests.filter(entry => /Description|Content|Document(?:Create|Update)/u.test(entry.operation ?? "")), [], "nothing is written");
    assert.ok(Object.values(JSON.parse(readFileSync(file, "utf8")).items).every(item => item.rendered), "every base gains the board's text");
  }, { restyle: true }) },
  { name: "219/06 task02 E14 · The test run reads a task's scenarios from wiki/work", run: () => pushedProject(async fx => {
    fx.script(state => {
      const task = state.issues.find(raw => raw.title.startsWith("00/03/01 · "));
      teammate(task, { description: task.description.replace("    Then it is read\n", "    Then it is read from the board\n") }, state);
    });
    fx.ok("board", "pull", "00/03", "--json");
    assert.ok(fx.read(`${REPLAY}/tasks/01_client.feature`).includes("read from the board"), "pulled from the board");
    // The project declares a runner whose one suite reads the task's scenarios from the file and
    // records what it read.
    const config = JSON.parse(fx.read(".aof/aof.config.json"));
    config.work.test = { command: "node", args: ["checks/run.mjs"], selectArgs: ["{file}"], roots: ["checks"], suiteSuffixes: [".test.mjs"], deadlineMs: 60000, report: { format: "tap" } };
    fx.write(".aof/aof.config.json", JSON.stringify(config, null, 2));
    fx.write("checks/run.mjs", "const [file] = process.argv.slice(2);\nawait import(new URL(file, `file://${process.cwd()}/`).href);\n");
    fx.write("checks/scenarios.test.mjs", [
      'import { readFileSync, writeFileSync } from "node:fs";',
      `const text = readFileSync(${JSON.stringify(`${REPLAY}/tasks/01_client.feature`)}, "utf8");`,
      'writeFileSync("checks/read.txt", text);',
      'console.log("TAP version 13");',
      '[...text.matchAll(/Scenario: (.+)/gu)].forEach((match, index) => console.log(`ok ${index + 1} - ${match[1]}`));',
      'console.log("1..1");', "",
    ].join("\n"));
    const { answer, requests } = fx.during(() => spawnSyncHardened(process.execPath, [cliPath, "test", "checks/scenarios.test.mjs", "--reason", "219/06 E14", "--json"], {
      cwd: fx.root, encoding: "utf8",
      env: { ...process.env, NODE_NO_WARNINGS: "1", AOF_GLOBAL_HOME: path.join(fx.root, "global"), HOME: fx.home, USERPROFILE: fx.home },
    }));
    assert.equal(answer.status, 0, answer.stdout + answer.stderr);
    assert.equal(JSON.parse(answer.stdout).total, 1);
    assert.equal(fx.read("checks/read.txt"), fx.read(`${REPLAY}/tasks/01_client.feature`), "it read tasks/01_client.feature from wiki/work");
    assert.deepEqual(requests, [], "and made no request to the board");
  }) },
  { name: "219/06 task02 The pull and push verbs live in the board group", run: () => pushedProject(async fx => {
    fx.script(state => {
      const story = state.issues.find(raw => raw.title.startsWith("00/03 · "));
      teammate(story, { description: story.description.replace("Replays are rare.\n", "Replays are rare.\n\nPulled by hand.\n") }, state);
    });
    const pulled = fx.ok("board", "pull", "00/03", "--json").json();
    assert.deepEqual(pulled.written, [{ ref: "00/03", document: "STORY.md", to: "wiki/work" }]);
    fx.write(`${REPLAY}/EXAMPLES.md`, `${fx.read(`${REPLAY}/EXAMPLES.md`)}- E2 · Pushed by hand [proposed]\n`);
    const pushed = fx.ok("board", "push", "00/03", "--json").json();
    assert.deepEqual(pushed.written, [{ ref: "00/03", document: "EXAMPLES.md", to: "board" }]);
    assert.ok(fx.issue("00/03").description.includes("- E2 · Pushed by hand [proposed]\n"));
    const inventory = JSON.parse(readFileSync(path.join(repoRoot, "test", "fixtures", "application", "command-inventory.json"), "utf8"));
    for (const [id, verb] of [["work:board-pull", "pull"], ["work:board-push", "push"]]) {
      const row = inventory.find(entry => entry.id === id);
      assert.deepEqual(row?.cli?.route, ["work", "board", verb], `${id} is in the command census`);
    }
  }) },
);

// Every file under wiki/work, by its bytes.
function snapshot(root) {
  const files = {};
  const walk = dir => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(file);
      else files[path.relative(root, file)] = [readFileSync(file, "utf8"), statSync(file).mtimeMs];
    }
  };
  walk(path.join(root, "wiki", "work"));
  return files;
}

// E18's state: a teammate and refine both rewrote the user story paragraph of STORY.md 00/03, and
// refine also changed a task; the refine's run has completed.
const TEAMMATE_LINE = "I want any missed range replayed at once,\n";
const REFINE_LINE = "I want a missed range replayed in order,\n";
function conflicted(fx) {
  fx.ok("run-start", "00/03", "--json");
  fx.script(state => {
    const story = state.issues.find(raw => raw.title.startsWith("00/03 · "));
    teammate(story, { description: story.description.replace("I want a missed range replayed,\n", TEAMMATE_LINE) }, state);
  });
  fx.write(`${REPLAY}/STORY.md`, fx.read(`${REPLAY}/STORY.md`).replace("I want a missed range replayed,\n", REFINE_LINE));
  fx.write(`${REPLAY}/tasks/00_range.feature`, `${fx.read(`${REPLAY}/tasks/00_range.feature`)}    And the range is logged\n`);
  return fx.during(() => fx.ok("run-complete", "00/03", "--outcome", "done", "--json"));
}

boardDocumentsTests.push(
  // ── task 03 · R4 · An edit made on Linear is never lost ─────────────────────────────────────
  { name: "219/06 task03 E15 · A teammate's edit between phases is pulled in", run: () => pushedProject(async fx => {
    const rewritten = "## Objective\n\nEvery event arrives exactly once, in order, and is never dropped.\n";
    fx.script(state => {
      const project = state.projects.find(raw => raw.name.startsWith("00 · "));
      teammate(project, { content: project.content.replace("## Objective\n\nEvents arrive once and in order.\n", rewritten) }, state);
    });
    fx.ok("run-start", "00/03", "--json");
    assert.equal(fx.read(`${MILESTONE}/SPEC.md`), fx.files[`${MILESTONE}/SPEC.md`].replace("## Objective\n\nEvents arrive once and in order.\n", rewritten));
    assert.equal(fx.entry("00").conflict, undefined, "no conflict is latched");
    assert.equal(fx.entry("00/03").conflict, undefined);
  }) },
  { name: "219/06 task03 E16 · Edits to different parts of a document are merged", run: () => pushedProject(async fx => {
    fx.ok("run-start", "00", "--json");
    fx.script(state => {
      const project = state.projects.find(raw => raw.name.startsWith("00 · "));
      const architecture = state.documents.find(document => document.projectId === project.id && document.title === "ARCHITECTURE.md");
      architecture.content = atBodyEnd(architecture.content, "\nA teammate's closing paragraph.\n");
    });
    fx.write(`${MILESTONE}/ARCHITECTURE.md`, fx.read(`${MILESTONE}/ARCHITECTURE.md`).replace("The feed is read fifty events at a time.\n", "The feed is read a hundred events at a time, by refine.\n"));
    fx.ok("run-complete", "00", "--outcome", "done", "--json");
    const local = fx.read(`${MILESTONE}/ARCHITECTURE.md`);
    const board = fx.document(fx.project("00").id, "ARCHITECTURE.md").content;
    for (const [side, text] of [["wiki/work", local], ["the board", board]]) {
      assert.ok(text.includes("A teammate's closing paragraph.\n"), `${side} holds the teammate's paragraph`);
      assert.ok(text.includes("a hundred events at a time, by refine.\n"), `${side} holds refine's ADR-001`);
    }
    assert.ok(local.includes("](diagrams/ADR-002-compare-guard.svg)"), "wiki/work keeps the diagram's path");
    assert.equal(fx.entry("00").conflict, undefined);
  }) },
  { name: "219/06 task03 E17 · Two lanes' STATE.md appends both reach the board", run: () => pushedProject(async fx => {
    fx.ok("run-start", "00", "--json");
    fx.script(state => {
      const project = state.projects.find(raw => raw.name.startsWith("00 · "));
      const record = state.documents.find(document => document.projectId === project.id && document.title === "STATE.md");
      record.content += "- lane A: 00/01 built\n";
    });
    fx.write(`${MILESTONE}/STATE.md`, `${fx.read(`${MILESTONE}/STATE.md`)}- lane B: 00/03 built\n`);
    fx.ok("run-complete", "00", "--outcome", "done", "--json");
    const board = fx.document(fx.project("00").id, "STATE.md").content;
    assert.ok(board.endsWith("- lane A: 00/01 built\n- lane B: 00/03 built\n"), board);
    assert.equal(fx.read(`${MILESTONE}/STATE.md`), board, "wiki/work holds both lines too");
    assert.equal(fx.entry("00").conflict, undefined);
  }) },
  { name: "219/06 task03 E18 · The same paragraph rewritten on both sides stops the item and keeps both texts", run: () => pushedProject(async fx => {
    const { requests } = conflicted(fx);
    const story = fx.issue("00/03");
    assert.ok(story.description.includes(TEAMMATE_LINE) && !story.description.includes(REFINE_LINE), "STORY.md 00/03 is not written to the board");
    assert.ok(!writesTo(requests, story.id).some(entry => entry.operation === "AofIssueDescription"));
    assert.deepEqual(fx.entry("00/03").conflict.documents, ["STORY.md"], "story 00/03 latches a document conflict naming STORY.md");
    assert.ok(fx.read(`${REPLAY}/STORY.md`).includes(REFINE_LINE), "STORY.md keeps refine's text");
    assert.ok(fx.read(`${REPLAY}/STORY.md.board`).includes(TEAMMATE_LINE), "STORY.md.board holds the teammate's");
    const task = fx.board().issues.find(raw => raw.title.startsWith("00/03/00 · "));
    assert.ok(task.description.includes("    And the range is logged\n"), "the other documents the run changed are pushed");
    const again = fx.cli("board", "push", "00/03", "--json");
    assert.equal(again.status, 1, "a push while the stop stands says so");
    assert.deepEqual(again.json().stopped, [{ ref: "00/03", documents: ["STORY.md"], resync: "aof work board resync 00/03" }]);
    assert.ok(fx.issue("00/03").description.includes(TEAMMATE_LINE), "and still leaves STORY.md alone");
    const refused = fx.cli("status", "00/03", "in-review", "--json");
    assert.equal(refused.status, 1);
    assert.equal(refused.json().code, "work-board-document-conflict", "the story stops");
    assert.match(refused.json().error ?? refused.json().message, /STORY\.md/u);
  }) },
  { name: "219/06 task03 E19 · Resync pushes the operator's settled text and clears the conflict", run: () => pushedProject(async fx => {
    conflicted(fx);
    const settled = "I want any missed range replayed at once and in order,\n";
    fx.write(`${REPLAY}/STORY.md`, fx.read(`${REPLAY}/STORY.md`).replace(REFINE_LINE, settled));
    const answer = fx.ok("board", "resync", "00/03", "--json").json();
    assert.equal(answer.resynced, true);
    assert.deepEqual(answer.documents, ["STORY.md"]);
    const description = fx.issue("00/03").description;
    assert.ok(description.includes(settled) && !description.includes(TEAMMATE_LINE), "the board's description holds the operator's text");
    assert.equal(fx.entry("00/03").conflict, null, "the conflict clears");
    assert.equal(fx.exists(`${REPLAY}/STORY.md.board`), false, "STORY.md.board is removed");
    fx.ok("status", "00/03", "in-review", "--json");
  }) },
  { name: "219/06 task03 A teammate's edit found just before the write is merged again, not overwritten", run: () => pushedProject(async fx => {
    fx.script(state => {
      const story = state.issues.find(raw => raw.title.startsWith("00/03 · "));
      state.edits.push({ ref: "00/03", stage: "between", on: "documents", values: { description: story.description.replace("I want a missed range replayed,\n", TEAMMATE_LINE) } });
    });
    fx.write(`${REPLAY}/STORY.md`, fx.read(`${REPLAY}/STORY.md`).replace("Replays are rare.\n", "Replays are rare and short.\n"));
    const { requests } = fx.during(() => fx.ok("board", "push", "00/03", "--json"));
    const story = fx.issue("00/03");
    assert.ok(documentReads(requests).filter(id => id === story.id).length >= 2, "the push read the document again before writing");
    assert.ok(story.description.includes(TEAMMATE_LINE), "the board holds the teammate's edit");
    assert.ok(story.description.includes("Replays are rare and short.\n"), "and AOF's change");
    assert.ok(fx.read(`${REPLAY}/STORY.md`).includes(TEAMMATE_LINE), "wiki/work holds the merge too");
    assert.equal(fx.entry("00/03").conflict, undefined);
  }) },
);
