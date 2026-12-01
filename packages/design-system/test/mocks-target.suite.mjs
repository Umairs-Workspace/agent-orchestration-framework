// Traceability wiring for story 212 — "aof design-system mocks target".
//
// Covers EVERY @executable scenario in
//   tasks/00_mocks-target-says-whether-a-milestone-can-be-drawn.feature — E1–E5, the "every other
//     milestone" outline, the answered import, the hand-made README, and the verb's registration
//     (the application's command count is test/command/application-assembly.test.mjs and
//     packages/core/test/application.test.mjs; FF-19804 walks the package's src, the new verb with it)
//
// The verb is built from the package's own factory, with core's collaborators faked: a work stream
// holding the feature's rows, and the record reader. As the real enumerator's rows are, the rows
// are read from folder names alone and carry no status or title: those are each milestone's SPEC
// frontmatter, written per case into a fresh temp project. node:assert/strict, `{ name, run }`,
// Scenario Outline rows folded.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createDesignSystemCommands } from "@aof/design-system/commands";
import { isLiveStreamRow } from "@aof/work/discovery";
import { contribution } from "@aof/design-system/contribution";
import { commandError } from "./tokens.suite.mjs";

const FOLDER = "wiki/work/214_milestone_fleet-filter";
const CANVAS = "https://claude.ai/artifact/9Qm2LrT4vWx8YbN3cK7pZd";
const SYSTEM = "https://claude.ai/artifact/5M7UeXXcx16TP3vzVFNDzd";
const APPROVAL = "session 0ba21ff6 2026-11-29T13:00:00Z";

// The feature's work stream, as `listItemsCacheFirst` answers it: no status, no title.
const ROWS = Object.freeze([
  { ref: "214", type: "milestone", slug: "fleet-filter", parent: null, dir: FOLDER, number: "214" },
  { ref: "198", type: "milestone", slug: "design-system", parent: null, dir: "wiki/work/198_milestone_design-system", number: "198" },
  { ref: "215", type: "milestone", slug: "chips", parent: null, dir: "wiki/work/215_milestone_chips", number: "215" },
  { ref: "215/00", type: "story", slug: "chip", parent: "215", dir: "wiki/work/215_milestone_chips/stories/00_story_chip", number: "00" },
  { ref: "217", type: "milestone", slug: "archived", parent: null, dir: "wiki/work/archive/217_milestone_archived", number: "217", archived: true },
  { ref: "216", type: "milestone", slug: "board", parent: null, dir: "wiki/work/216_milestone_board", number: "216" },
  { ref: "autonomous-mode", type: "milestone", slug: "autonomous-mode", parent: null, dir: "wiki/work/backlog/milestone_autonomous-mode", number: null, backlog: "" },
  { ref: "212", type: "story", slug: "design-system-mocks", parent: null, dir: "wiki/work/212_story_design-system-mocks", number: "212" },
]);

// Each milestone's record doc, where its status and title live.
const SPECS = Object.freeze({
  "214": { title: "Fleet filter", status: "not-started" },
  "198": { title: "Design system", status: "done" },
  "215": { title: "Chips", status: "not-started" },
  "217": { title: "Archived", status: "not-started" },
  "216": { title: "Board", status: "in-progress" },
  "autonomous-mode": { title: "Autonomous mode", status: "not-started" },
});
const specText = ({ title, status }) => `---\ntype: milestone\ntitle: "${title}"\nstatus: ${status}\n---\n# ${title}\n`;

// Core's record reader, faked as small as the rows: a milestone's record doc is its SPEC.md, and a
// frontmatter line is `key: value`, a quoted value unquoted.
const recordDoc = (item) => (item.type === "milestone" ? "SPEC.md" : "STORY.md");
const parseFrontmatter = (text) => Object.fromEntries((/^---\n([\s\S]*?)\n---/u.exec(text)?.[1] ?? "").split("\n").map((line) => /^([\w-]+):\s*(.*)$/u.exec(line)).filter(Boolean).map(([, key, value]) => [key, value.replace(/^"(.*)"$/u, "$1")]));

// The README an import of page "m214" writes, captured with two frames, drawn around one gap.
const IMPORTED_README = [
  "# Mocks",
  "",
  `Canvas: ${CANVAS} (version 4)`,
  "Page: m214 (214 Fleet filter)",
  `System: ${SYSTEM} (version 2)`,
  "Imported: 2026-11-29",
  `Approval: ${APPROVAL}`,
  "",
  "## Files",
  "",
  "- `canvas.json`",
  "- `fleet-filter.dc.html`",
  "- `fleet-filter-390.dc.html`",
  "",
  "## Design-system gaps",
  "",
  "- no warning colour token",
  "",
  "## Frames",
  "",
  "| Frame | Board | Size (CSS px) |",
  "|---|---|---|",
  "| `fleet-filter.png` | `fleet-filter.dc.html` | 1280x884 |",
  "| `fleet-filter-390.png` | `fleet-filter-390.dc.html` | 390x274 |",
  "",
].join("\n");

// A project holding every milestone's SPEC and `files` under 214's folder; `target(ref)` runs the
// verb as the CLI hands it `--item <ref>`, and `tree()` is every file in the project with its text.
async function withProject(files, body) {
  const root = await mkdtemp(path.join(os.tmpdir(), "aof-ds-target-"));
  try {
    const specs = Object.fromEntries(ROWS.filter((row) => SPECS[row.ref]).map((row) => [`${row.dir}/SPEC.md`, specText(SPECS[row.ref])]));
    const own = Object.fromEntries(Object.entries(files).map(([rel, text]) => [`${FOLDER}/${rel}`, text]));
    for (const [rel, text] of Object.entries({ ...specs, ...own })) {
      await mkdir(path.dirname(path.join(root, rel)), { recursive: true });
      await writeFile(path.join(root, rel), text);
    }
    const { mocksTargetCommand } = createDesignSystemCommands({ commandError, listItemsCacheFirst: async () => ROWS, requireLocalCheckout: (item) => item, isLiveStreamRow, recordDoc, parseFrontmatter });
    const ctx = { workspace: { projectRoot: root, config: {} }, env: {} };
    const target = (ref) => mocksTargetCommand.run(mocksTargetCommand.cli.argv([], { item: ref }), ctx);
    const tree = () => Object.fromEntries(readdirSync(root, { recursive: true, withFileTypes: true }).filter((entry) => entry.isFile()).map((entry) => {
      const full = path.join(entry.parentPath ?? entry.path, entry.name);
      return [path.relative(root, full).replaceAll("\\", "/"), readFileSync(full, "utf8")];
    }));
    return await body({ target, tree, command: mocksTargetCommand });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

const refused = (code, ...needles) => (error) => {
  assert.equal(error.code, code, error.message);
  for (const needle of needles) assert.ok(error.message.includes(needle), `"${needle}" in: ${error.message}`);
  return true;
};

export const mocksTargetTests = [
  {
    name: "212/00 E1 · an unrefined milestone can be drawn",
    run: () => withProject({}, async ({ target, command }) => {
      const answer = await target("214");
      assert.equal(command.cli.exit, undefined, "no exit hook: an answer exits 0");
      assert.deepEqual(command.cli.json(answer), {
        item: "214",
        title: "Fleet filter",
        status: "not-started",
        spec: `${FOLDER}/SPEC.md`,
        mocks: `${FOLDER}/mocks`,
        import: null,
      });
      assert.ok(command.cli.render(answer).includes("It holds no import."));
    }),
  },
  {
    name: "212/00 E2 · an accepted milestone is refused, and nothing is written",
    run: () => withProject({}, async ({ target, tree }) => {
      const before = tree();
      await assert.rejects(target("198"), refused("design-system-mocks-refined", '"done"', "redrawing a refined milestone's mocks is refine's job"));
      assert.deepEqual(tree(), before);
    }),
  },
  {
    name: "212/00 E3 · a not-started milestone that already has a story is refused",
    run: () => withProject({}, async ({ target }) => {
      await assert.rejects(target("215"), refused("design-system-mocks-refined", '"215/00"'));
    }),
  },
  {
    name: "212/00 E4 · a backlog milestone is refused, pointing to promote",
    run: () => withProject({}, async ({ target }) => {
      await assert.rejects(target("autonomous-mode"), refused("design-system-mocks-unnumbered", "the canvas page and the import are keyed by the milestone's number", "aof work promote autonomous-mode"));
    }),
  },
  {
    name: "212/00 E5 · a story is refused",
    run: () => withProject({}, async ({ target }) => {
      await assert.rejects(target("212"), refused("design-system-mocks-not-a-milestone"));
    }),
  },
  {
    name: "212/00 outline · every other milestone that is not unrefined is refused, naming why (2 rows)",
    run: () => withProject({}, async ({ target }) => {
      await assert.rejects(target("217"), refused("design-system-mocks-refined", '"archived"'));
      await assert.rejects(target("216"), refused("design-system-mocks-refined", '"in-progress"'));
      await assert.rejects(target("999"), refused("ref-not-found", 'No item "999" exists'));
    }),
  },
  {
    name: "212/00 · a milestone whose mocks already hold an approved import answers that import",
    run: () => withProject({ "mocks/README.md": IMPORTED_README }, async ({ target, command }) => {
      const answer = await target("214");
      assert.deepEqual(answer.import, {
        canvas: { link: CANVAS, version: "4", page: "m214" },
        system: { link: SYSTEM, version: "2" },
        approval: APPROVAL,
        frames: [`${FOLDER}/mocks/fleet-filter.png`, `${FOLDER}/mocks/fleet-filter-390.png`],
        gaps: ["no warning colour token"],
      });
      assert.ok(command.cli.render(answer).includes("no warning colour token"), "the text answer names the gap");
    }),
  },
  {
    name: "212/00 · a hand-made README is not an import",
    run: () => withProject({ "mocks/README.md": "# Mocks\nDrawn by hand.\n" }, async ({ target }) => {
      assert.equal((await target("214")).import, null);
    }),
  },
  {
    name: "212/00 · the verb is registered beside the other mocks verbs",
    run: () => {
      const verbs = contribution.commands({ commandError: (message) => new Error(message) });
      const target = verbs.find((verb) => verb.id === "design-system:mocks-target");
      assert.ok(target, "design-system:mocks-target is among the contribution's verbs");
      assert.deepEqual(target.cli.route, ["design-system", "mocks", "target"]);
      const ids = verbs.map((verb) => verb.id);
      assert.equal(ids.indexOf("design-system:mocks-target"), ids.indexOf("design-system:mocks-capture") + 1, "beside the other mocks verbs");
    },
  },
];
