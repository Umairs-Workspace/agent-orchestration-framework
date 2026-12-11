import { defaultApplication as _aofApplication } from "aof/default-application";
// Traceability wiring for milestone 102 / story 02 — THE JOIN CLOSES.
//
// Covers every @executable scenario in
//   wiki/work/102_story_the-declaration-names-its-loop/tasks/02_the-join-closes.feature
//
// NO SCENARIO HERE WRITES A `brief.loop` LITERAL BY HAND. That is the whole point of the file.
// 78's finding (F-78-A) was not that the join was wrong; it was that the join could only ever be
// exercised by FIXTURES — `declarationOf` required `brief.loop.id`, nothing in the repository wrote
// it, and every green test on that path handed the reader a literal it had written itself. So
// nothing in the suite would have noticed if the producer had never existed, which is precisely
// what happened.
//
// The record under test is therefore built by `buildLoopDeclaration` (the producer), minted through
// `startRun` (the store's own verb), read back through `readRuns`, and joined by `projectExecution`
// (78's reader) — the real four, end to end, against the real shipped registry. That is the only
// shape of test that could have caught F-78-A.
//
// ZERO IS A MEASUREMENT, NEVER AN ABSENCE (78/ADR-003), and it survives: a run whose brief is empty
// stays counted in `runsFound` and absent from `runsCarryingDeclaration`, so the ratio falls between
// zero and one and an operator can see how much of an item's history predates the instrument.
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SHELL_LOOP_ID = _aofApplication.loop.commandTools.loop.SHELL_LOOP_ID;
import { buildLoopDeclaration } from "../../packages/work-loop/src/engine.mjs";
import { phaseLoop } from "../../packages/work-loop/src/phase-loops.mjs";
import { ctxFor, runRecord, seedRuns, withRepo } from "./loop-record-command.test.mjs";
import { projectExecution } from "@aof/work-graph/record";
const completeRun = _aofApplication.execution.runs.completeRun;
const readRuns = _aofApplication.execution.runs.readRuns;
const startRun = _aofApplication.execution.runs.startRun;
const loadLoops = _aofApplication.graph.work.loops.loadLoops;

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const BUNDLE = path.join(root, "packages", "acd", "assets");

// The seventeen keys the store froze (131/ADR-003 §3 appended asks), in order — measured against a real record rather than believed.
const RECORD_KEYS = Object.freeze([
  "runId", "itemRef", "state", "attempt", "outcome", "sessionId", "brief", "createdAt", "updatedAt",
  "failureReason", "heartbeatAt", "retryOf", "reclaimedAt", "node", "resumeAfter", "spend", "asks",
]);

const CONFIG = { work: { autonomous: { maxAttempts: 3 } } };

// A declaration BUILT BY THE PRODUCER. Every field the caller supplies is supplied here; the
// envelope's shape is the producer's answer, never this file's.
function built({ loopRunId, id = SHELL_LOOP_ID, phase = "continue", cycle = 1 } = {}) {
  const declaration = buildLoopDeclaration({
    loopRunId,
    scope: "102",
    level: "L2",
    cap: 3,
    phase,
    cycle,
    startedAt: "2026-09-05T00:00:00.000Z",
    id,
  });
  // A refusal here would be a producer defect, not a fixture one — say so loudly rather than
  // minting a run whose brief is a refusal object.
  assert.equal(declaration.code, undefined, `the producer refused: ${JSON.stringify(declaration)}`);
  return declaration;
}

async function withItem(body) {
  const dir = await mkdtemp(path.join(tmpdir(), "aof-loop-join-"));
  try {
    await mkdir(path.join(dir, "runs"), { recursive: true });
    return await body({ ref: "102", dir });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

// Mint one run per brief, in order, through the store's own verbs — and CLOSE each before the
// next, because the store refuses a second mint while one is non-terminal. That is production's
// own sequence, not a workaround: an engagement's runs are consecutive and terminal.
async function mint(item, briefs) {
  const minted = [];
  for (const [index, brief] of briefs.entries()) {
    const now = `2026-09-05T00:0${index}:00.000Z`;
    const record = await startRun(item, { brief, now });
    await completeRun(item, { runId: record.runId, outcome: "done", now });
    minted.push(record);
  }
  return minted;
}

// A gap list is a list of `{ subject }` records, never bare strings (`gapList`,
// `packages/core/src/loop-record.mjs`) — read through the loader's own shape rather than a belief about it.
const names = (gap) => gap.map((entry) => entry.subject);

const project = async (runs) => projectExecution({
  registry: (await loadLoops(BUNDLE)).nodes,
  runs,
  config: CONFIG,
});

export const loopDeclarationJoinTests = [
  {
    // Scenario: a declaration survives the round trip through the store
    name: "loop-declaration-join/02: a built declaration round-trips through the store byte-identically",
    run: () => withItem(async (item) => {
      const declaration = built({ loopRunId: "lr-round-trip" });
      await mint(item, [{ loop: declaration }]);
      const [record] = await readRuns(item);

      assert.equal(record.brief.loop.id, declaration.id);
      assert.equal(record.brief.loop.id, SHELL_LOOP_ID);
      // Every OTHER key too, and the key set itself — nothing was reshaped, added or dropped.
      assert.deepEqual(record.brief.loop, declaration);
      assert.deepEqual(Object.keys(record.brief.loop), Object.keys(declaration));
      assert.equal(JSON.stringify(record.brief.loop), JSON.stringify(declaration), "byte-identical");
    }),
  },
  {
    // Scenario: the projection joins a run the producer really wrote
    // Examples row: one carrying, none empty | 1 | 1 | 1 | 1
    name: "loop-declaration-join/02: the projection joins a producer-written run — 1 found, 1 carrying, ratio 1, 1 engagement",
    run: () => withItem(async (item) => {
      await mint(item, [{ loop: built({ loopRunId: "lr-1" }) }]);
      const model = await project(await readRuns(item));

      assert.equal(model.coverage.runsFound, 1);
      assert.equal(model.coverage.runsCarryingDeclaration, 1);
      assert.equal(model.coverage.ratio, 1);
      assert.equal(model.engagements.length, 1);
      assert.equal(model.engagements[0].loop, SHELL_LOOP_ID, "its loop is the id the producer wrote");
      assert.equal(model.engagements[0].declared, true, "a registry record declares that id");
    }),
  },
  {
    // Scenario: the loop is no longer reported as never having run
    name: "loop-declaration-join/02: the shell's loop leaves declared-never-ran, and every other declared loop stays in it",
    run: () => withItem(async (item) => {
      const registry = (await loadLoops(BUNDLE)).nodes;
      const declaredLoops = registry.filter((node) => node.kind === "loop").map((node) => node.id);
      assert.ok(declaredLoops.includes(SHELL_LOOP_ID), "the registry declares the shell's loop");
      assert.ok(declaredLoops.length > 1, "there are other declared loops to stay named");

      // BEFORE: the honest-absence answer 78 ships, and the state this repository was really in.
      const before = await project([]);
      assert.ok(names(before.gaps["declared-never-ran"]).includes(SHELL_LOOP_ID), "it began as never-ran");

      await mint(item, [{ loop: built({ loopRunId: "lr-1" }) }]);
      const after = await project(await readRuns(item));

      assert.equal(names(after.gaps["declared-never-ran"]).includes(SHELL_LOOP_ID), false, "it no longer names that loop");
      for (const id of declaredLoops.filter((candidate) => candidate !== SHELL_LOOP_ID)) {
        assert.ok(names(after.gaps["declared-never-ran"]).includes(id), `still names ${id}, which no run carried`);
      }
    }),
  },
  {
    // Scenario: an id the registry does not declare is reported, not refused
    name: "loop-declaration-join/02: an undeclared loop id projects normally, declared false, named in ran-undeclared",
    run: () => withItem(async (item) => {
      // The PRODUCER built this one too — an undeclared id is not the engine's question, so it
      // builds and carries through. That is the departure this story argued for, made executable.
      await mint(item, [{ loop: built({ loopRunId: "lr-1", id: "loop:no-such-loop" }) }]);
      const model = await project(await readRuns(item));

      assert.equal(model.engagements.length, 1, "the projection returned normally — no error raised");
      assert.equal(model.engagements[0].declared, false);
      assert.ok(names(model.gaps["ran-undeclared"]).includes("loop:no-such-loop"));
    }),
  },
  {
    // Scenario: a run minted before the producer existed is counted, never dropped
    // Examples row: one carrying, one empty brief | 2 | 1 | 0.5 | 1
    name: "loop-declaration-join/02: a carrying run beside an empty-brief run reports 2 found, 1 carrying, ratio one half",
    run: () => withItem(async (item) => {
      await mint(item, [{ loop: built({ loopRunId: "lr-1" }) }, {}]);
      const model = await project(await readRuns(item));

      assert.equal(model.coverage.runsFound, 2);
      assert.equal(model.coverage.runsCarryingDeclaration, 1);
      assert.equal(model.coverage.ratio, 0.5);
      assert.equal(model.engagements.length, 1, "one engagement, built from the carrying run alone");
      assert.equal(model.engagements[0].cycles, 1, "the empty-brief run invented no cycle");
    }),
  },
  {
    // Scenario: two invocations over one item are two engagements
    // Examples rows: two carrying under two loop run ids | 2 | 2 | 1 | 2
    //                two carrying under one loop run id  | 2 | 2 | 1 | 1
    name: "loop-declaration-join/02: one loop id under two loop run ids is two engagements; under one it is one",
    run: () => withItem(async (item) => {
      await mint(item, [
        { loop: built({ loopRunId: "lr-a", cycle: 1 }) },
        { loop: built({ loopRunId: "lr-b", cycle: 1 }) },
      ]);
      const two = await project(await readRuns(item));
      assert.equal(two.coverage.runsFound, 2);
      assert.equal(two.coverage.runsCarryingDeclaration, 2);
      assert.equal(two.coverage.ratio, 1);
      assert.equal(two.engagements.length, 2);
      assert.deepEqual([...new Set(two.engagements.map((e) => e.loop))], [SHELL_LOOP_ID], "both name the same loop");
      // Neither absorbed the other's runs.
      assert.deepEqual(two.engagements.map((e) => e.cycles), [1, 1]);

      await withItem(async (other) => {
        await mint(other, [
          { loop: built({ loopRunId: "lr-one", cycle: 1 }) },
          { loop: built({ loopRunId: "lr-one", phase: "verify", cycle: 1 }) },
        ]);
        const one = await project(await readRuns(other));
        assert.equal(one.coverage.runsFound, 2);
        assert.equal(one.coverage.runsCarryingDeclaration, 2);
        assert.equal(one.coverage.ratio, 1);
        assert.equal(one.engagements.length, 1, "one loop run id is one engagement");
      });
    }),
  },
  {
    // Examples row: none carrying, three empty briefs | 3 | 0 | 0 | 0
    name: "loop-declaration-join/02: three empty-brief runs report 3 found, 0 carrying, ratio 0, no engagement",
    run: () => withItem(async (item) => {
      await mint(item, [{}, {}, {}]);
      const model = await project(await readRuns(item));

      assert.equal(model.coverage.runsFound, 3);
      assert.equal(model.coverage.runsCarryingDeclaration, 0);
      assert.equal(model.coverage.ratio, 0);
      assert.equal(model.engagements.length, 0);
      // …and the shell's loop is back to `declared-never-ran`, which is the honest answer for a
      // history that predates the producer rather than an error.
      assert.ok(names(model.gaps["declared-never-ran"]).includes(SHELL_LOOP_ID));
    }),
  },
  {
    // Scenario: the run record shape is untouched
    name: "loop-declaration-join/02: a run carrying the declaration keeps the store's frozen seventeen keys, in order",
    run: () => withItem(async (item) => {
      await mint(item, [{ loop: built({ loopRunId: "lr-1" }) }, {}]);
      const [carrying, empty] = await readRuns(item);

      assert.deepEqual(Object.keys(carrying), RECORD_KEYS);
      // Measured against a run from THIS tree that carries no declaration, so the comparison is
      // with the store's real record shape rather than with a literal somebody typed.
      assert.deepEqual(Object.keys(carrying), Object.keys(empty));
      // The declaration is INSIDE `brief`, which the store never reshaped.
      assert.deepEqual(Object.keys(carrying.brief), ["loop"]);
      assert.deepEqual(empty.brief, {});
    }),
  },
];

// =============================================================================
// 228/03 — EACH LOOP PHASE IS CREDITED TO THE LOOP IT RUNS (ADR-004 §3)
// =============================================================================
//
// Covers the @executable scenarios of
//   wiki/work/228_milestone_work-execute-controls-run-in-the-loop/stories/03_story_each-phase-is-credited-to-its-loop/tasks/01_credit-each-inner-loop.feature (E5–E7 and the coverage outline)
//   wiki/work/228_milestone_work-execute-controls-run-in-the-loop/stories/03_story_each-phase-is-credited-to-its-loop/tasks/02_keep-earlier-runs-as-history.feature (E8, E9)
// Task 00 (what the shell mints) is driven for real in `loop-command-board-state.test.mjs`.
//
// The same discipline as the join above: each run's `brief.loop` is built by the producer from the
// shell's own phase table (`phaseLoop`), never written by hand, and the record is read through the
// `work:controls-record` command against the SHIPPED registry, so "Declared, never ran" is measured
// against the loops this repository really declares. A HISTORY run (minted before 228/03) is the
// producer's output with `parent` removed and the shell's id restored — exactly the shape every
// earlier run record carries; E8 uses 198's own records, copied verbatim into the fixture.

const SHIPPED_LOOPS = path.join(BUNDLE, "controls");
const FIXTURES = path.join(root, "test", "fixtures", "loop-record");
const loopRecordCommand = _aofApplication.getCommand("work:controls-record");

const BUILD = "loop:build-to-green";
const REVIEW = "loop:review-fix-rereview";
const VERIFY = "loop:verify-triage-accept";

async function shippedRegistry() {
  const names = (await readdir(SHIPPED_LOOPS)).filter((name) => name.endsWith(".md")).sort();
  assert.ok(names.length > 0, `the shipped registry directory ${SHIPPED_LOOPS} holds records, so the registry this suite reads is not the empty set`);
  return Object.fromEntries(await Promise.all(names.map(async (name) => [name, await readFile(path.join(SHIPPED_LOOPS, name), "utf8")])));
}

// A fixture repo on the shipped registry, with the cascade's `config:` ceiling set as this repo sets it.
async function withShippedRepo(runs, body) {
  return await withRepo({ registry: await shippedRegistry(), runs }, async (repo) => {
    await writeFile(path.join(repo.aofDir, "aof.config.json"), `${JSON.stringify({ name: "fixture", work: { dir: "./wiki/work", autonomous: { maxAttempts: 3 } } }, null, 2)}\n`, "utf8");
    return await body(repo);
  });
}

const recordOf = async (repo) => await loopRecordCommand.run({ ref: "03" }, await ctxFor(repo));

// One run whose declaration the producer built for `phase`, as the shell's `declarationFor` does.
let sequence = 0;
function phaseRun(loopRunId, phase, { cycle = 1, history = false } = {}) {
  const built = buildLoopDeclaration({ loopRunId, scope: "03", level: "L2", cap: 3, phase, cycle, startedAt: `2026-12-10T00:00:00.000Z`, ...phaseLoop(phase) });
  assert.equal(built.code, undefined, `the producer refused: ${JSON.stringify(built)}`);
  let loop = built;
  if (history) {
    const { parent, ...earlier } = built;
    loop = { ...earlier, id: SHELL_LOOP_ID };
  }
  sequence += 1;
  const at = new Date(Date.UTC(2026, 11, 10, 0, sequence)).toISOString();
  return runRecord({ runId: `${loopRunId}-${String(sequence).padStart(4, "0")}`, createdAt: at, loop });
}

const bareRun = () => {
  sequence += 1;
  return runRecord({ runId: `bare-${String(sequence).padStart(4, "0")}`, createdAt: new Date(Date.UTC(2026, 11, 10, 1, sequence)).toISOString() });
};

// The "What ran" bullets, as `{ loop, loopRunId, line }` — read off the rendered record.
function whatRan(text) {
  const section = text.slice(text.indexOf("## What ran"), text.indexOf("\n## ", text.indexOf("## What ran") + 1));
  return section.split("\n").filter((line) => line.startsWith("- **")).map((line) => {
    const [, loop, loopRunId] = /^- \*\*(.+?)\*\* \(`(.+?)`\)/u.exec(line);
    return { loop, loopRunId, line };
  });
}

function neverRan(text) {
  const start = text.indexOf("## Declared, never ran");
  if (start === -1) return [];
  const section = text.slice(start, text.indexOf("\n## ", start + 1) === -1 ? undefined : text.indexOf("\n## ", start + 1));
  return [...section.matchAll(/^- `(.+?)`$/gmu)].map((match) => match[1]);
}

const engagementsOf = (rows, loop, loopRunId) => rows.filter((row) => row.loop === loop && row.loopRunId === loopRunId);

export const loopPhaseCreditTests = [
  {
    // 228/03 task 01 — E5 · a full loop run names every loop it ran
    name: "loop-phase-credit/01 E5: a full loop run credits the cascade once and every inner loop it ran",
    async run() {
      const runs = [
        phaseRun("lr-1", "refine"),
        phaseRun("lr-1", "continue", { cycle: 1 }),
        phaseRun("lr-1", "continue", { cycle: 2 }),
        phaseRun("lr-1", "review", { cycle: 2 }),
        phaseRun("lr-1", "verify", { cycle: 2 }),
      ];
      await withShippedRepo(runs, async (repo) => {
        const result = await recordOf(repo);
        const rows = whatRan(result.text);
        assert.equal(engagementsOf(rows, SHELL_LOOP_ID, "lr-1").length, 1, "the cascade once for lr-1");
        const [build] = engagementsOf(rows, BUILD, "lr-1");
        assert.ok(build, `build-to-green is listed for lr-1:\n${result.text}`);
        assert.match(build.line, /— 2 cycles /u);
        assert.match(build.line, /; 2 attempts;/u);
        assert.equal(engagementsOf(rows, REVIEW, "lr-1").length, 1);
        assert.equal(engagementsOf(rows, VERIFY, "lr-1").length, 1);
        assert.equal(rows.length, 4, "one row per loop that ran, no more");
        for (const id of [SHELL_LOOP_ID, BUILD, REVIEW, VERIFY]) {
          assert.equal(neverRan(result.text).includes(id), false, `${id} is not under "Declared, never ran"`);
        }
        // The inner engagements name the shell as their parent; the shell names none.
        assert.deepEqual(result.engagements.map((e) => [e.loop, e.parent ?? null]), [
          [SHELL_LOOP_ID, null], [BUILD, SHELL_LOOP_ID], [REVIEW, SHELL_LOOP_ID], [VERIFY, SHELL_LOOP_ID],
        ]);
      });
    },
  },
  {
    // 228/03 task 01 — E6 · review inside a continue session is not credited to the review loop
    name: "loop-phase-credit/01 E6: continue runs alone credit build-to-green and the cascade, never the review loop",
    async run() {
      const runs = [phaseRun("lr-2", "continue", { cycle: 1 }), phaseRun("lr-2", "continue", { cycle: 2 })];
      await withShippedRepo(runs, async (repo) => {
        const { text } = await recordOf(repo);
        const rows = whatRan(text);
        assert.deepEqual(rows.map((row) => [row.loop, row.loopRunId]), [[SHELL_LOOP_ID, "lr-2"], [BUILD, "lr-2"]]);
        assert.ok(neverRan(text).includes(REVIEW), `review-fix-rereview stays under "Declared, never ran":\n${text}`);
      });
    },
  },
  {
    // 228/03 task 01 — E7 · two loop runs are two engagements of each loop
    name: "loop-phase-credit/01 E7: two loop runs are two engagements of build-to-green and two of the cascade",
    async run() {
      const runs = [phaseRun("lr-1", "continue"), phaseRun("lr-2", "continue")];
      await withShippedRepo(runs, async (repo) => {
        const rows = whatRan((await recordOf(repo)).text);
        for (const loopRunId of ["lr-1", "lr-2"]) {
          assert.equal(engagementsOf(rows, BUILD, loopRunId).length, 1, `build-to-green once for ${loopRunId}`);
          assert.equal(engagementsOf(rows, SHELL_LOOP_ID, loopRunId).length, 1, `the cascade once for ${loopRunId}`);
        }
        assert.equal(rows.length, 4);
      });
    },
  },
  // 228/03 task 01 — Scenario Outline: coverage still counts run records, not engagements
  ...[
    { declared: 5, bare: 0, found: 5, ratio: "100%" },
    { declared: 3, bare: 1, found: 4, ratio: "75%" },
    { declared: 0, bare: 2, found: 2, ratio: "0%" },
  ].map((row) => ({
    name: `loop-phase-credit/01 coverage: ${row.declared} declared + ${row.bare} bare reads "${row.found} runs found …, ${row.declared} carrying a loop declaration (${row.ratio})"`,
    async run() {
      const phases = ["refine", "continue", "review", "verify", "continue"];
      const runs = [
        ...phases.slice(0, row.declared).map((phase, index) => phaseRun("lr-c", phase, { cycle: index + 1 })),
        ...Array.from({ length: row.bare }, () => bareRun()),
      ];
      await withShippedRepo(runs, async (repo) => {
        const { text } = await recordOf(repo);
        assert.ok(text.includes(`- ${row.found} runs found for this item, ${row.declared} carrying a loop declaration (${row.ratio}).`), text);
      });
    },
  })),
  {
    // 228/03 task 02 — E8 · an earlier item's record is unchanged
    //
    // 198's six milestone run records, copied verbatim (three continue runs carrying the cascade and
    // no `parent`, three bare). The golden is the record `aof work controls record 198` printed at HEAD
    // before 228/03, from "## Coverage" to "## Declared, never ran" — every section the runs decide.
    // The header names the verb (05 renames it) and the gap list spans the whole registry, so those two
    // are asserted by content instead: the header's title line, and build-to-green still never-ran.
    name: "loop-phase-credit/02 E8: 198's history runs render the record printed before 228/03, byte for byte",
    async run() {
      const runs = JSON.parse(await readFile(path.join(FIXTURES, "198-history-runs.json"), "utf8"));
      const golden = await readFile(path.join(FIXTURES, "198-history-record.md"), "utf8");
      await withShippedRepo([], async (repo) => {
        await seedRuns(repo, runs);
        const result = await recordOf(repo);
        const rows = whatRan(result.text);
        assert.equal(rows.length, 1);
        assert.equal(rows[0].loop, SHELL_LOOP_ID);
        assert.match(rows[0].line, /phases `continue`; 3 attempts;/u);
        assert.ok(neverRan(result.text).includes(BUILD), "build-to-green is still declared, never ran");
        assert.ok(result.text.includes("\n# 03 · The loop execution record\n"), "the header's title line is unchanged");
        const from = result.text.indexOf("## Coverage");
        assert.equal(result.text.slice(from, result.text.indexOf("## Declared, never ran")), golden);
      });
    },
  },
  {
    // 228/03 task 02 — E9 · a loop run resumed across the change credits each run to what it declared
    name: "loop-phase-credit/02 E9: a loop run resumed across the change counts both runs to the cascade and one to build-to-green",
    async run() {
      const runs = [phaseRun("lr-r", "continue", { history: true }), phaseRun("lr-r", "continue", { cycle: 2 })];
      assert.equal(Object.hasOwn(runs[0].brief.loop, "parent"), false, "the earlier run carries no parent key");
      await withShippedRepo(runs, async (repo) => {
        const result = await recordOf(repo);
        const shell = result.engagements.find((e) => e.loop === SHELL_LOOP_ID);
        const build = result.engagements.find((e) => e.loop === BUILD);
        assert.equal(shell.attempts, 2);
        assert.equal(build.attempts, 1);
        assert.equal(result.engagements.length, 2);
      });
    },
  },
];
