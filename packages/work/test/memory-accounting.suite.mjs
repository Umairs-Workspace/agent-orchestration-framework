// Milestone 153 / story 03 task 00 — the accounting read model: surfaced / honoured / departed /
// irrelevant from completed recall observations, recurred from distinct new lessons, joined on the
// composite `<item>/R<n>` and never on a bare id. Pure cases drive `buildAccounting`; the stream
// cases drive `accountMemory` over a disposable work tree (live, story and archived items).
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { memoryEffectivenessLane } from "../src/doctor/memory-effectiveness.mjs";
import { specReceipt } from "../src/records.mjs";
import { ACCOUNTING_COUNTERS, retrospectiveLessons, readAccountingSources, accountMemory, buildAccounting, readLedgerText } from "../src/memory-accounting.mjs";

const observation = (id, records) => ({ kind: "recall", id, at: "2026-10-10T10:00:00.000Z", edge: "refine.architect", actor: "architect", query: "junction", scope: {}, records });
const returned = (item, id, verdict, recordType = "lesson") => ({ item, id, recordType, verdict });
const ledger = (...rows) => rows.map((row) => (typeof row === "string" ? row : JSON.stringify(row))).join("\n") + "\n";
const retro = (...lessons) => ["# Retrospective", "", ...lessons.flatMap(([heading, ...lines]) => [heading, "", ...lines, ""])].join("\n");
const META = "- **Kind:** mistake · **Area:** process · **Stage:** build · **Owner:** developer";
const counts = (surfaced, honoured, departed, irrelevant, recurred) => ({ surfaced, honoured, departed, irrelevant, recurred });
const pick = (entry) => Object.fromEntries(ACCOUNTING_COUNTERS.map((counter) => [counter, entry[counter]]));

const sourceLedger = (text, owner = "45", source = `${owner}/FEEDBACK.ndjson`) => ({ owner, source, text });
const sourceRetro = (owner, text) => ({ owner, source: `${owner}/RETROSPECTIVE.md`, text });

async function scratch(run) {
  const root = await mkdtemp(path.join(await realpath(os.tmpdir()), "aof-accounting-"));
  try {
    await run(root);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

const writeItem = async (dir, doc, fields, extra = {}) => {
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, doc), `---\n${Object.entries(fields).map(([key, value]) => `${key}: ${value}`).join("\n")}\nschema: 1\n---\n# ${fields.slug}\n`);
  for (const [name, text] of Object.entries(extra)) await writeFile(path.join(dir, name), text);
};

export const memoryAccountingTests = [
  {
    name: "236/05 E5 · one later recurrence credits a promoted spec lesson across repeated reads",
    run: () => scratch(async root => {
      const workDir = path.join(root, "wiki", "work");
      const dir = path.join(workDir, "12_milestone_export");
      const meta = { type: "milestone", number: "12", slug: "export", delivery: "spec", status: "done" };
      const marker = specReceipt("a".repeat(64));
      const outcome = [marker, "## Delivered", "### R2 · CSV", "Displayed rows.", "## Lessons",
        "### R1 · Sort", META, "**Promoted to:** rule:docs/export.md"].join("\n");
      await writeItem(dir, "SPEC.md", meta, { "OUTCOME.md": outcome });
      const specPath = path.join(dir, "SPEC.md");
      const spec = await readFile(specPath, "utf8") + marker + "\n";
      assert.deepEqual((await readAccountingSources(workDir)).retrospectives, [], "unpublished");
      await writeFile(specPath, spec.replace(marker, specReceipt("b".repeat(64))));
      assert.deepEqual((await readAccountingSources(workDir)).retrospectives, [], "different publication");
      await writeFile(specPath, spec);
      const later = path.join(workDir, "16_milestone_repeat");
      const text = retro(["## R1 · Later", META, "**Recurs:** 12/R1"]);
      await writeItem(later, "SPEC.md", { ...meta, number: "16", slug: "repeat", delivery: "acd" }, { "RETROSPECTIVE.md": text });
      for (let pass = 0; pass < 2; pass++) {
        const { retrospectives } = await readAccountingSources(workDir);
        const original = retrospectives.find(row => row.owner === "12");
        assert.equal(original.source, "12_milestone_export/OUTCOME.md");
        const lessons = retrospectiveLessons(original.owner, original.text);
        assert.deepEqual(lessons.map(row => [row.identity, row.line, row.promotion.value]), [["12/R1", 6, "rule:docs/export.md"]]);
        const report = await accountMemory(workDir, { lessons: true });
        assert.equal(report.lessons["12/R1"].recurred, 1);
      }
      const items = [
        { dir, type: "milestone", ref: "12", number: "12", meta, docTexts: { "SPEC.md": spec, "OUTCOME.md": outcome } },
        { dir: later, type: "milestone", ref: "16", number: "16", docTexts: { "RETROSPECTIVE.md": text } },
      ];
      const recurs = memoryEffectivenessLane({ items }).filter(f => f.code === "memory-lesson-recurs");
      assert.deepEqual(recurs.map(f => f.path), [path.join(dir, "OUTCOME.md")]);
      assert.equal(await readFile(path.join(dir, "OUTCOME.md"), "utf8"), outcome);
    }),
  },
  {
    name: "153/03 E1: surfacing, verdicts and recurrence are counted from their separate evidence",
    run: () => {
      const effectiveness = buildAccounting({
        ledgers: [sourceLedger(ledger(observation("r1", [returned("45", "R13", "honoured")]), observation("r2", [returned("45", "R13", "departed")])))],
        retrospectives: [sourceRetro("68", retro(["## R10 — repeat", META, "- **Recurs:** 45/R13"]))],
        indexed: [{ item: "45", id: "R13", title: "t" }],
        lessons: true,
      });
      assert.deepEqual(pick(effectiveness.lessons["45/R13"]), counts(2, 1, 1, 0, 1));
      assert.deepEqual(pick(effectiveness.types.lesson), counts(2, 1, 1, 0, 1));
      assert.match(effectiveness.basis, /not proof/);
      assert.equal(effectiveness.complete, true);
    },
  },
  {
    name: "153/03 E2: a bare lesson id joins nothing — 68/R13 keeps zeros beside 45/R13's evidence",
    run: () => {
      const effectiveness = buildAccounting({
        ledgers: [sourceLedger(ledger(observation("r1", [returned("45", "R13", "honoured")])))],
        indexed: [{ item: "45", id: "R13" }, { item: "68", id: "R13" }],
        lessons: true,
      });
      assert.deepEqual(pick(effectiveness.lessons["68/R13"]), counts(0, 0, 0, 0, 0));
      assert.deepEqual(pick(effectiveness.lessons["45/R13"]), counts(1, 1, 0, 0, 0));
    },
  },
  {
    name: "153/03 E3: a removed target keeps its observed history with unresolved provenance, and still totals",
    run: () => {
      const effectiveness = buildAccounting({ ledgers: [sourceLedger(ledger(observation("r1", [returned("45", "R13", "honoured")])))], indexed: [], lessons: true });
      assert.equal(effectiveness.lessons["45/R13"].provenance, "unresolved");
      assert.deepEqual(pick(effectiveness.lessons["45/R13"]), counts(1, 1, 0, 0, 0));
      assert.equal(effectiveness.types.lesson.surfaced, 1);
      assert.equal(buildAccounting({ ledgers: [], indexed: [{ item: "45", id: "R13" }], lessons: true }).lessons["45/R13"].provenance, "indexed");
    },
  },
  {
    name: "153/03: every returned record type contributes only its own observations, and the table is opt-in",
    run: () => {
      const effectiveness = buildAccounting({
        ledgers: [sourceLedger(ledger(observation("r1", [returned("45", "R13", "honoured"), returned("45", "ADR-001", "irrelevant", "adr"), returned("12", "cap-a", "departed", "capability")])))],
      });
      assert.deepEqual(pick(effectiveness.types.lesson), counts(1, 1, 0, 0, 0));
      assert.deepEqual(pick(effectiveness.types.adr), counts(1, 0, 0, 1, 0));
      assert.deepEqual(pick(effectiveness.types.capability), counts(1, 0, 1, 0, 0));
      assert.equal("lessons" in effectiveness, false, "per-lesson detail is omitted without the option");
    },
  },
  {
    name: "153/03: an empty observation and a missing ledger add no exposure and no diagnostic",
    run: () => {
      const effectiveness = buildAccounting({ ledgers: [sourceLedger(ledger(observation("r1", []))), sourceLedger("", "46")], lessons: true });
      assert.deepEqual(pick(effectiveness.types.lesson), counts(0, 0, 0, 0, 0));
      assert.deepEqual(effectiveness.diagnostics, []);
      assert.deepEqual(effectiveness.lessons, {});
    },
  },
  {
    name: "153/03: recurrence is direct only — a chain does not add a second count to the first predecessor",
    run: () => {
      const effectiveness = buildAccounting({
        ledgers: [sourceLedger(ledger(observation("r1", [returned("45", "R13", "honoured")])))],
        retrospectives: [
          sourceRetro("68", retro(["## R10 — a", META, "- **Recurs:** m45/R13"])),
          sourceRetro("70", retro(["## R2 — b", META, "- **Recurs:** 68/R10"])),
        ],
        lessons: true,
      });
      assert.deepEqual(pick(effectiveness.lessons["45/R13"]), counts(1, 1, 0, 0, 1));
      assert.equal(effectiveness.lessons["68/R10"].recurred, 1);
      assert.equal(effectiveness.lessons["70/R2"], undefined, "a lesson nobody repeated or recalled is not an entry");
    },
  },
  {
    name: "153/03: identical replay cannot inflate — same recall id once, same new lesson once, distinct recall ids stay distinct",
    run: () => {
      const row = observation("r1", [returned("45", "R13", "honoured")]);
      const effectiveness = buildAccounting({
        ledgers: [sourceLedger(ledger(row, row, observation("r2", [returned("45", "R13", "honoured")]))), sourceLedger(ledger(row))],
        retrospectives: [sourceRetro("68", retro(["## R10 — a", META, "- **Recurs:** 45/R13"])), sourceRetro("68", retro(["## R10 — a", META, "- **Recurs:** 45/R13"]))],
        lessons: true,
      });
      assert.deepEqual(pick(effectiveness.lessons["45/R13"]), counts(2, 2, 0, 0, 1), "r1 (twice, in two ledgers) + r2 = 2 surfaced; one new lesson");
    },
  },
  ...[
    ["malformed ledger JSON", ledger(observation("r1", []), "{not json")],
    ["unknown ledger kind", ledger({ kind: "mystery", id: "x" })],
    ["conflicting payloads for one recall id", ledger(observation("r1", [returned("45", "R13", "honoured")]), observation("r1", [returned("45", "R13", "departed")]))],
  ].map(([defect, text]) => ({
    name: `153/03: ${defect} is a diagnostic naming the source, not a successful zero`,
    run: () => {
      const effectiveness = buildAccounting({ ledgers: [sourceLedger(text)] });
      assert.equal(effectiveness.complete, false);
      assert.deepEqual(effectiveness.diagnostics.map((diagnostic) => [diagnostic.source, diagnostic.defect]), [["45/FEEDBACK.ndjson", defect]]);
    },
  })),
  {
    name: "153/03: an unreadable ledger or retrospective file is a diagnostic",
    run: () => {
      const effectiveness = buildAccounting({
        ledgers: [{ owner: "45", source: "45/FEEDBACK.ndjson", error: new Error("EACCES") }],
        retrospectives: [{ owner: "45", source: "45/RETROSPECTIVE.md", error: new Error("EISDIR") }],
      });
      assert.deepEqual(effectiveness.diagnostics.map((diagnostic) => diagnostic.defect), ["unreadable ledger file", "unreadable retrospective file"]);
    },
  },
  {
    name: "153/03: the ledger reader skips raw and classification rows and reports a bad recall row by line",
    run: () => {
      const { observations, defects } = readLedgerText(ledger({ kind: "raw", id: "a" }, { kind: "classification", id: "b" }, observation("r1", [returned("45", "R13", "honoured")]), { kind: "recall", id: "bad" }));
      assert.equal(observations.length, 1);
      assert.equal(defects.length, 1);
      assert.equal(defects[0].line, 4);
      assert.match(defects[0].defect, /^invalid recall observation/);
    },
  },
  {
    name: "153/03: the stream walk includes story-owned and archived evidence, reads without writing, and is the same whatever the index holds",
    run: () => scratch(async (root) => {
      const workDir = path.join(root, "wiki", "work");
      const live = path.join(workDir, "153_milestone_loop");
      const story = path.join(live, "stories", "03_story_report");
      const archived = path.join(workDir, "archive", "45_milestone_old");
      await writeItem(live, "SPEC.md", { type: "milestone", number: "153", slug: "loop", status: "in-progress" });
      await writeItem(story, "STORY.md", { type: "story", number: "03", slug: "report", parent: "153", status: "in-progress" }, { "FEEDBACK.ndjson": ledger(observation("s1", [returned("45", "R13", "honoured")])) });
      await writeItem(archived, "SPEC.md", { type: "milestone", number: "45", slug: "old", status: "done" }, { "RETROSPECTIVE.md": retro(["## R13 — old", META]) });
      await writeItem(path.join(workDir, "68_milestone_next"), "SPEC.md", { type: "milestone", number: "68", slug: "next", status: "done" }, { "RETROSPECTIVE.md": retro(["## R10 — repeat", META, "- **Recurs:** 45/R13"]) });
      const before = await readFile(path.join(story, "FEEDBACK.ndjson"), "utf8");

      const withIndex = await accountMemory(workDir, { indexed: [{ recordType: "lesson", item: "45", id: "R13" }], lessons: true });
      const noIndex = await accountMemory(workDir, { indexed: [], lessons: true });
      assert.deepEqual(pick(withIndex.lessons["45/R13"]), counts(1, 1, 0, 0, 1));
      assert.deepEqual(pick(noIndex.lessons["45/R13"]), counts(1, 1, 0, 0, 1));
      assert.equal(withIndex.lessons["45/R13"].provenance, "indexed");
      assert.equal(noIndex.lessons["45/R13"].provenance, "unresolved");
      assert.equal(await readFile(path.join(story, "FEEDBACK.ndjson"), "utf8"), before);
    }),
  },
  {
    name: "153/03: an unreadable ledger on disk is reported, not counted as zero",
    run: () => scratch(async (root) => {
      const workDir = path.join(root, "wiki", "work");
      const live = path.join(workDir, "153_milestone_loop");
      await writeItem(live, "SPEC.md", { type: "milestone", number: "153", slug: "loop", status: "in-progress" });
      // A directory where the ledger file belongs cannot be read as one.
      await mkdir(path.join(live, "FEEDBACK.ndjson"));
      const effectiveness = await accountMemory(workDir, {});
      assert.equal(effectiveness.complete, false);
      assert.deepEqual(effectiveness.diagnostics.map((diagnostic) => diagnostic.defect), ["unreadable ledger file"]);
    }),
  },
];
