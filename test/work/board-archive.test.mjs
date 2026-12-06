// milestone 219 / story 08 — completing a milestone leaves no second copy of what Linear holds
// (219/ADR-007). On a board that declares `documents: board`, `aof work archive` pushes the driver and
// its descendants, checks that every board-held file reads back identical, moves the folder to
// archive/ and deletes those files from it; AOF's own files stay. Any other board still refuses
// archive, and file mode is untouched. Every case runs the public CLI in a scratch project whose board
// is the shipped Linear template over a recorded workspace that persists between processes (219/03's
// recording). Nothing reaches a real tracker; AOF_GLOBAL_HOME and HOME are the project's own.
import assert from "node:assert/strict";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";
import { spawnSyncHardened } from "../support/cli-spawn.mjs";
import { linearBoardState, scriptLinearBoard } from "../golden/fixtures/work-stream/linear-board.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const cliPath = path.join(repoRoot, "packages", "core", "bin", "aof.mjs");
const templatesDir = path.join(repoRoot, "packages", "work", "assets", "boards");
const support = new URL("../golden/fixtures/work-stream/linear-adapter.test-support.mjs", import.meta.url).href;

const MILESTONE = "wiki/work/00_milestone_ingest";
const ARCHIVED = "wiki/work/archive/00_milestone_ingest";
const FEED = "stories/01_story_event-feed";
const REPLAY = "stories/03_story_replay";
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"><rect width="4" height="4"/></svg>\n';

const front = fields => `---\n${Object.entries(fields).map(([key, value]) => `${key}: ${value}`).join("\n")}\n---\n`;
const feature = (title, scenario) => `@executable @cli @work\nFeature: ${title}\n  Scenario: ${scenario}\n    Given a feed\n    Then it is read\n`;

// Milestone 00 · Ingest, accepted: its records, one ADR diagram, its stories and their tasks (the
// board-held files), and AOF's own files, which stay in wiki/work.
const BOARD_HELD = [
  "SPEC.md", "ARCHITECTURE.md", "STATE.md", "VERIFICATION.md", "diagrams/ADR-001-pages.svg",
  `${FEED}/STORY.md`, `${FEED}/EXAMPLES.md`, `${FEED}/tasks/00_feed.feature`,
  `${REPLAY}/STORY.md`, `${REPLAY}/tasks/00_range.feature`,
];
const KEPT = ["mocks/Integrations.dc.html", "mocks/Integrations.png", "diagrams/ADR-001-pages.html", "runs/node-6eb3/run.json", "observability/snapshots/report.md", "FEEDBACK.ndjson"];

function seed(root) {
  const story = (number, slug, title, tasks) => `${front({ type: "story", number, slug, title: `"${title}"`, parent: "00", depends: "[]", status: "done", schema: 1, created: "2026-12-06", updated: "2026-12-06" })}# 00/${number} · ${title}\n\n## User story\n\nAs an operator,\nI want ${title.toLowerCase()},\nso that the feed has no gap.\n\n## Tasks\n\n${tasks}\n`;
  const files = {
    "SPEC.md": `${front({ type: "milestone", number: "00", slug: "ingest", title: '"Ingest"', status: "done", depends: "[]", schema: 1, created: "2026-12-06", updated: "2026-12-06" })}# 00 · Ingest\n\n## Objective\n\nEvents arrive once and in order.\n`,
    "ARCHITECTURE.md": "# 00 · Ingest\n\n## ADR-001 · Read the feed in pages\n\n![ADR-001](diagrams/ADR-001-pages.svg)\n\nFifty at a time.\n",
    "STATE.md": "# 00 · State\n\nAccepted.\n",
    "VERIFICATION.md": "# 00 · Verification\n\nAll green.\n",
    "diagrams/ADR-001-pages.svg": SVG,
    "diagrams/ADR-001-pages.html": "<html>MARKER-diagram-html</html>\n",
    "mocks/Integrations.dc.html": "<html>MARKER-mock-html</html>\n",
    "mocks/Integrations.png": "MARKER-mock-png\n",
    "runs/node-6eb3/run.json": '{"note":"MARKER-run-record"}\n',
    "observability/snapshots/report.md": "# MARKER-observability\n",
    "FEEDBACK.ndjson": '{"kind":"MARKER-feedback"}\n',
    [`${FEED}/STORY.md`]: story("01", "event-feed", "Event feed", "- [x] [The feed is read](tasks/00_feed.feature)"),
    [`${FEED}/EXAMPLES.md`]: "# 00/01 · Event feed — example map\n\n## R1 · The feed is read in pages\n- E1 · Fifty events make one page [accepted]\n",
    [`${FEED}/tasks/00_feed.feature`]: feature("The feed is read", "Fifty events make one page"),
    [`${REPLAY}/STORY.md`]: story("03", "replay", "Replay", "- [x] [The range is replayed](tasks/00_range.feature)"),
    [`${REPLAY}/tasks/00_range.feature`]: feature("The range is replayed", "Events 40 to 60 are replayed"),
  };
  for (const [rel, text] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(root, MILESTONE, rel)), { recursive: true });
    writeFileSync(path.join(root, MILESTONE, rel), text);
  }
  return files;
}

// A scratch project whose board is the shipped Linear template over the persisted recording, with
// milestone 00 published and its documents pushed: the Background of task 00.
async function archivedProject(run) {
  const root = realpathSync(mkdtempSync(path.join(os.tmpdir(), "aof-219-08-")));
  try {
    const home = path.join(root, "home");
    mkdirSync(home);
    const boards = path.join(root, ".aof", "boards");
    mkdirSync(boards, { recursive: true });
    const definition = yaml.load(await readFile(path.join(templatesDir, "linear", "board.yaml"), "utf8"), { schema: yaml.JSON_SCHEMA });
    definition.board.team = "ENG";
    writeFileSync(path.join(boards, "board.yaml"), JSON.stringify({ ...definition, adapter: "./shim.mjs" }, null, 2));
    const stateFile = path.join(boards, "linear-board.json");
    writeFileSync(path.join(boards, "shim.mjs"), `
      import { linearRecording } from ${JSON.stringify(support)};
      const recording = await linearRecording(${JSON.stringify({ home, stateFile, logBodies: true })});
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
      root, files, cli, ok,
      exists: rel => existsSync(path.join(root, rel)),
      read: rel => readFileSync(path.join(root, rel), "utf8"),
      write: (rel, text) => writeFileSync(path.join(root, rel), text),
      board: () => linearBoardState(stateFile),
      script: change => scriptLinearBoard(stateFile, change),
      requests: () => linearBoardState(stateFile).requests ?? [],
      // The milestone's tree, every file by its path in the folder.
      tree(dir) {
        const out = [];
        const walk = rel => {
          for (const entry of readdirSync(path.join(root, dir, rel), { withFileTypes: true })) {
            const next = rel ? `${rel}/${entry.name}` : entry.name;
            if (entry.isDirectory()) walk(next);
            else out.push(next);
          }
        };
        walk("");
        return out.sort();
      },
    };
    ok("publish-board", "00", "--refinement-complete", "--descendants", "--json");
    ok("board", "push", "00", "--json");
    return await run(fx);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

const mutations = requests => requests.filter(entry => /Create|Update|Delete|Description|Content|FileUpload/u.test(entry.operation ?? ""));
// Every file in the live folder, byte for byte: what "nothing was deleted or moved" compares.
const untouched = (fx, before) => {
  assert.equal(fx.exists(ARCHIVED), false, "the folder is not moved");
  assert.deepEqual(Object.fromEntries(fx.tree(MILESTONE).map(rel => [rel, fx.read(`${MILESTONE}/${rel}`)])), before, "no file is deleted or changed");
};
const snapshot = fx => Object.fromEntries(fx.tree(MILESTONE).map(rel => [rel, fx.read(`${MILESTONE}/${rel}`)]));

let archivedOnce;
// E1 and its follow-ups (E4, E5) share one archive of milestone 00.
function archiveRun(check) {
  archivedOnce ??= archivedProject(async fx => {
    const before = fx.requests().length;
    const answer = fx.ok("archive", "00", "--json");
    const outcome = {
      result: answer.json(),
      requests: fx.requests().slice(before),
      tree: fx.tree(ARCHIVED),
      live: fx.exists(MILESTONE),
      kept: Object.fromEntries(KEPT.map(rel => [rel, fx.read(`${ARCHIVED}/${rel}`)])),
      find: fx.cli("find", "00", "--json"),
      list: fx.cli("list", "--all", "--json"),
    };
    return outcome;
  });
  return archivedOnce.then(check);
}

export const boardArchiveTests = [
  // R1 · Archive deletes only what reads back from the board
  { name: "219/08 task00 E1 · An accepted milestone that reads back is cleared of its board-held files and archived", run: () => archiveRun(({ result, requests, tree, live }) => {
    assert.equal(live, false, "the folder left the stream root");
    assert.deepEqual(result.archived.map(entry => [entry.ref, entry.name]), [["00", "00_milestone_ingest"]]);
    assert.deepEqual([...result.cleared].sort(), BOARD_HELD.map(rel => `00_milestone_ingest/${rel}`).sort(), "every board-held file read back and was deleted");
    for (const rel of BOARD_HELD) assert.ok(!tree.includes(rel), `${rel} is deleted`);
    const reads = requests.filter(entry => /Documents$/u.test(entry.operation ?? ""));
    assert.ok(reads.length >= 2, "the documents are read for the push and again for the check");
  }) },
  { name: "219/08 task00 E2 · A document that does not read back stops the archive", run: () => archivedProject(async fx => {
    const before = snapshot(fx);
    fx.script(state => {
      const story = state.issues.find(raw => raw.title.startsWith("00/03 · "));
      (state.edits ??= []).push({ id: story.id, stage: "between", on: "documents", values: { description: story.description.replace("so that the feed has no gap.", "so that no range is ever lost.") } });
    });
    const answer = fx.cli("archive", "00", "--json");
    assert.equal(answer.status, 1, answer.stdout + answer.stderr);
    const refusal = answer.json();
    assert.equal(refusal.code, "work-board-archive-readback");
    assert.match(refusal.error, /STORY\.md 00\/03/u);
    assert.doesNotMatch(refusal.error, /STORY\.md 00\/01|SPEC\.md/u, "only the file that differs is named");
    untouched(fx, before);
  }) },
  { name: "219/08 task00 E3 · An unreachable board stops the archive", run: () => archivedProject(async fx => {
    const before = snapshot(fx);
    fx.script(state => { state.down = true; });
    const answer = fx.cli("archive", "00", "--json");
    assert.equal(answer.status, 1, answer.stdout + answer.stderr);
    assert.match(answer.stdout + answer.stderr, /linear-board-transport|failed before a response/u, "the board access fault is named");
    untouched(fx, before);
  }) },
  { name: "219/08 task00 A latched conflict is refused until it is resynced", run: () => archivedProject(async fx => {
    const rel = `${MILESTONE}/${REPLAY}/STORY.md`;
    fx.write(rel, fx.read(rel).replace("so that the feed has no gap.", "so that replays are cheap."));
    fx.script(state => {
      const story = state.issues.find(raw => raw.title.startsWith("00/03 · "));
      story.description = story.description.replace("so that the feed has no gap.", "so that replays are exact.");
      story.updatedAt = (state.clock += 1000);
    });
    fx.cli("board", "pull", "00", "--json");
    const before = snapshot(fx);
    const requests = fx.requests().length;
    const answer = fx.cli("archive", "00", "--json");
    assert.equal(answer.status, 1, answer.stdout + answer.stderr);
    const refusal = answer.json();
    assert.equal(refusal.code, "work-board-document-conflict");
    assert.match(refusal.error, /00\/03/u);
    assert.match(refusal.error, /aof work board resync 00\/03/u);
    assert.deepEqual(mutations(fx.requests().slice(requests)), [], "nothing is pushed");
    untouched(fx, before);
  }) },

  // R2 · AOF's other files survive completion
  { name: "219/08 task01 E4 · The archived folder keeps AOF's own files and no board-held file", run: () => archiveRun(({ tree, kept }) => {
    for (const rel of KEPT) assert.ok(tree.includes(rel), `${rel} stays`);
    assert.match(kept["runs/node-6eb3/run.json"], /MARKER-run-record/u);
    assert.match(kept["FEEDBACK.ndjson"], /MARKER-feedback/u);
    const documents = tree.filter(rel => /\.(?:md|feature|svg)$/u.test(rel) && !rel.startsWith("observability/"));
    assert.deepEqual(documents, [], "no Markdown document, .feature file or diagram SVG is left");
  }) },
  { name: "219/08 task01 E5 · The archived milestone still answers from the board", run: () => archiveRun(({ find, list }) => {
    assert.equal(find.status, 0, find.stdout + find.stderr);
    const [found] = JSON.parse(find.stdout);
    assert.deepEqual([found.ref, found.type, found.status], ["00", "milestone", "done"]);
    assert.equal(list.status, 0, list.stdout + list.stderr);
    const rows = JSON.parse(list.stdout);
    const row = ref => rows.find(entry => entry.ref === ref);
    assert.equal(row("00")?.status, "done", JSON.stringify(rows));
    for (const ref of ["00/01", "00/03"]) assert.equal(row(ref)?.status, "done", `${ref} is listed as done`);
  }) },

  // R3 · Only a board that holds the documents changes
  { name: "219/08 task01 E6 · A board that keeps the documents in the repository still refuses archive", run: () => plainProject(async fx => {
    // The shipped Azure DevOps definition, which keeps the documents in the repository. Its adapter
    // is never reached: the refusal comes first.
    const boards = path.join(fx.root, ".aof", "boards", "azure-devops");
    mkdirSync(boards, { recursive: true });
    const definition = yaml.load(await readFile(path.join(templatesDir, "azure-devops", "board.yaml"), "utf8"), { schema: yaml.JSON_SCHEMA });
    assert.equal(definition.documents, undefined, "the Azure template keeps the documents in the repository");
    const exports = [...Object.values(definition.operations), ...Object.values(definition.capabilities ?? {}).flatMap(value => typeof value === "string" ? [value] : [value.copy])];
    writeFileSync(path.join(boards, "board.yaml"), JSON.stringify({ ...definition, adapter: "./stub.mjs" }, null, 2));
    writeFileSync(path.join(boards, "stub.mjs"), exports.map(name => `export const ${name} = () => { throw new Error("the board was reached"); };`).join("\n"));
    writeFileSync(path.join(fx.root, ".aof", "aof.config.json"), JSON.stringify({ name: "orchard", work: { dir: "./wiki/work", store: { manifest: ".aof/boards/azure-devops/board.yaml" } } }, null, 2));
    const answer = fx.cli("archive", "12", "--json");
    assert.equal(answer.status, 1, answer.stdout + answer.stderr);
    assert.equal(JSON.parse(answer.stdout).code, "work-board-archive-local-only");
    assert.ok(existsSync(path.join(fx.root, "wiki", "work", "12_milestone_theta", "SPEC.md")), "nothing moved");
  }) },
  { name: "219/08 task01 E7 · File mode archives as before", run: () => plainProject(async fx => {
    const before = fx.files();
    const answer = fx.cli("archive", "12", "--json");
    assert.equal(answer.status, 0, answer.stdout + answer.stderr);
    assert.equal(JSON.parse(answer.stdout).cleared, undefined, "file mode clears nothing");
    assert.equal(existsSync(path.join(fx.root, "wiki", "work", "12_milestone_theta")), false);
    assert.deepEqual(fx.files("archive/12_milestone_theta"), before, "every file moves, byte for byte");
  }) },
];

// A file-mode project holding milestone 12 · Theta, accepted, with a story and AOF's own files.
async function plainProject(run) {
  const root = realpathSync(mkdtempSync(path.join(os.tmpdir(), "aof-219-08-plain-")));
  try {
    const home = path.join(root, "home");
    mkdirSync(home);
    mkdirSync(path.join(root, ".aof"), { recursive: true });
    writeFileSync(path.join(root, ".aof", "aof.config.json"), JSON.stringify({ name: "orchard", work: { dir: "./wiki/work" } }, null, 2));
    const dir = path.join(root, "wiki", "work", "12_milestone_theta");
    const files = {
      "SPEC.md": `${front({ type: "milestone", number: "12", slug: "theta", title: '"Theta"', status: "done", depends: "[]", schema: 1, created: "2026-12-06", updated: "2026-12-06" })}# 12 · Theta\n`,
      "stories/00_story_one/STORY.md": `${front({ type: "story", number: "00", slug: "one", title: '"One"', parent: "12", depends: "[]", status: "done", schema: 1, created: "2026-12-06", updated: "2026-12-06" })}# 12/00 · One\n`,
      "stories/00_story_one/tasks/00_it.feature": feature("It works", "It is read"),
      "runs/node-6eb3/run.json": '{"note":"MARKER-run-record"}\n',
      "FEEDBACK.ndjson": '{"kind":"MARKER-feedback"}\n',
    };
    for (const [rel, text] of Object.entries(files)) {
      mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
      writeFileSync(path.join(dir, rel), text);
    }
    const tree = (folder = "12_milestone_theta") => {
      const out = {};
      const walk = rel => {
        for (const entry of readdirSync(path.join(root, "wiki", "work", folder, rel), { withFileTypes: true })) {
          const next = rel ? `${rel}/${entry.name}` : entry.name;
          if (entry.isDirectory()) walk(next);
          else out[next] = readFileSync(path.join(root, "wiki", "work", folder, next), "utf8");
        }
      };
      walk("");
      return out;
    };
    const cli = (...args) => spawnSyncHardened(process.execPath, [cliPath, "work", ...args], {
      cwd: root, encoding: "utf8",
      env: { ...process.env, NODE_NO_WARNINGS: "1", AOF_GLOBAL_HOME: path.join(root, "global"), HOME: home, USERPROFILE: home, CLAUDE_CODE_SESSION_ID: "" },
    });
    return await run({ root, cli, files: tree });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}
