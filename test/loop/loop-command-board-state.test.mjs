import { defaultApplication as _aofApplication } from "aof/default-application";
// Traceability wiring for milestone 53 (the frozen brief.loop declaration on the board seam), for
// milestone 102 / story 01 — THE SHELL DECLARES THE LOOP IT IS — and for milestone 228 / story 03,
// which SUPERSEDES 102/01's "one id across every phase" (ADR-004): each phase now declares the loop it
// runs, from the shell's phase table, with the shell as its `parent`. Covers the @executable scenarios
// of 228/03's tasks/00_declare-each-phase-loop.feature (E1–E4 and the phase outline).
//
// Covers the @executable scenarios of
//   wiki/work/102_story_the-declaration-names-its-loop/tasks/01_the-shell-declares-the-loop-it-is.feature
// that need a REAL DRIVEN LOOP: every minted run carrying the id, one id across an engagement's
// phases and cycles, a resumed loop keeping it, the id not being derived from the invocation, the
// shell needing no registry to mint one, and the report-only level still writing nothing. The two
// registry-facing scenarios (the id is a loop the shipped registry declares; the drift check is
// armed) are `test/arch/mesh/acd-shell-loop-id-is-declared.test.mjs`, because they are a check over
// `packages/acd/assets/controls/` rather than over a driven loop.
//
// THE FIXTURE HAS NO `.aof/controls/` DIRECTORY AT ALL (`loopFixture` writes a work tree and a config
// and nothing else), so every scenario in this file also witnesses the registry-blind claim rather
// than asserting it in one place: if minting a declaration ever needed a loop record, none of these
// would run at all.
import assert from "node:assert/strict";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
const PHASE_LOOPS = _aofApplication.loop.commandTools.loop.PHASE_LOOPS;
const runLoopBody = _aofApplication.loop.commandTools.loop.runLoopBody;
const invoke = _aofApplication.invoke;
const readRuns = _aofApplication.execution.runs.readRuns;
const startRun = _aofApplication.execution.runs.startRun;
const resolveItemExact = _aofApplication.work.commandTools.resolve.resolveItemExact;
import { stripComments } from "../support/source-slice.mjs";
import { buildLoopDeclaration } from "../../packages/work-loop/src/engine.mjs";
import { phaseLoop } from "../../packages/work-loop/src/phase-loops.mjs";
import { completingDriver, loopFixture, replaceStatus, treeFiles } from "./loop-command-probe.test.mjs";

// 126/02 (ADR-004 §5) appends the NINTH key, `supervised`, by the same additive-supersession
// discipline 102/00 used for the eighth. The eight before it keep their names, order and values.
// 141 — the tenth key, `thinking`, appended last. 228/03 (ADR-004 §2) — `parent`, appended after
// every key a continue run carried before it.
const KEYS_BEFORE_PARENT = ["loopRunId", "scope", "level", "cap", "phase", "cycle", "startedAt", "id", "supervised", "thinking", "promotedFrom", "refine", "sessions"];
const DECLARATION_KEYS = [...KEYS_BEFORE_PARENT, "parent"];

// The loop a phase's run must declare, and its parent — ADR-004 §1's table, spelt out here once so
// the assertions measure the shell against the ADR rather than against the table it reads.
const ADR_004 = {
  refine: { id: "loop:plan-cascade", parent: null },
  build: { id: "loop:build-to-green", parent: "loop:plan-cascade" },
  review: { id: "loop:review-fix-rereview", parent: "loop:plan-cascade" },
  verify: { id: "loop:verify-triage-accept", parent: "loop:plan-cascade" },
  repair: { id: "loop:plan-cascade", parent: null },
  // 237 D4 — the start record is the shell's own run, minted before its first act.
  "loop-start": { id: "loop:plan-cascade", parent: null },
};
const declaresItsPhaseLoop = (run) => {
  const expected = ADR_004[run.brief.loop.phase];
  assert.ok(expected, `a phase ADR-004 maps: ${run.brief.loop.phase}`);
  assert.equal(run.brief.loop.id, expected.id, `${run.brief.loop.phase} declares ${expected.id}`);
  assert.equal(run.brief.loop.parent, expected.parent, `${run.brief.loop.phase}'s parent is ${expected.parent}`);
};

// A driver that walks the fixture milestone to done, so one invocation mints runs in more than one
// phase — which is what makes "each phase declares its own loop" (228/03) a measurement rather than a
// restatement of a single run.
const drivingTo = (fx) => completingDriver(fx, {
  onCommand(command) {
    if (command === "/aof:verify 03/01") replaceStatus(path.join(fx.storyDir, "STORY.md"), "done");
    if (command === "/aof:verify 03") replaceStatus(path.join(fx.milestoneDir, "SPEC.md"), "done");
  },
});

// Every run the invocation minted, across every item in the fixture scope.
async function allRuns(fx) {
  const runs = [];
  for (const ref of ["03", "03/01"]) {
    const item = await resolveItemExact(fx.ctx, ref);
    if (item?.dir) runs.push(...await readRuns(item));
  }
  return runs;
}

export const loopCommandBoardStateTests = [
  {
    // 53 — the frozen board seam, widened by 102/00 to the eight-key envelope.
    // 102/01 — Scenario: every run one loop invocation mints carries the loop id
    name: "loop command board state — every minted run carries the frozen brief.loop declaration through work:run-status",
    async run() {
      const fx = await loopFixture();
      try {
        const driver = drivingTo(fx);
        const state = await runLoopBody({ scope: "03" }, { ...fx.ctx, agentSessionDriverOptions: driver.options, report: () => {} });
        const status = await invoke("work:run-status", { ref: "03/01" }, fx.ctx);
        assert.equal(status.runs.length, 2);
        for (const run of status.runs) {
          assert.deepEqual(Object.keys(run.brief.loop), DECLARATION_KEYS);
          declaresItsPhaseLoop(run);
          assert.equal(run.brief.loop.loopRunId, state.loopRunId);
          assert.equal(run.brief.loop.scope, "03");
          assert.equal(run.brief.loop.level, "L2");
          assert.equal(run.brief.loop.cap, 3);
        }

        // EVERY run the invocation minted, not only the story's — the milestone's verify run
        // carries it too, so no phase mints a declaration by a different route.
        const runs = await allRuns(fx);
        assert.ok(runs.length >= 3, `the invocation minted ${runs.length} runs`);
        for (const run of runs) declaresItsPhaseLoop(run);
      } finally {
        await fx.cleanup();
      }
    },
  },
  {
    // 102/01 — Scenario: the id is the same across every phase and cycle of one engagement —
    // SUPERSEDED by 228/03 (ADR-004 §1): one loop run id across the phases, and each phase its own loop.
    name: "loop command board state — one engagement's runs share one loopRunId, and each phase declares its own loop under the shell",
    async run() {
      const fx = await loopFixture();
      try {
        const driver = drivingTo(fx);
        const state = await runLoopBody({ scope: "03" }, { ...fx.ctx, agentSessionDriverOptions: driver.options, report: () => {} });
        const runs = await allRuns(fx);

        assert.deepEqual([...new Set(runs.map((run) => run.brief.loop.loopRunId))], [state.loopRunId], "one engagement");
        for (const run of runs) declaresItsPhaseLoop(run);

        // …and the id changed when the phase did. More than one phase really ran, so this is a
        // comparison across differing values rather than across one repeated row.
        const phases = new Set(runs.map((run) => run.brief.loop.phase));
        assert.ok(phases.size > 1, `more than one phase ran: ${[...phases].join(", ")}`);
        assert.ok(new Set(runs.map((run) => run.brief.loop.id)).size > 1, "more than one loop id");
      } finally {
        await fx.cleanup();
      }
    },
  },
  {
    // 102/01 — Scenario: a resumed loop keeps the id it had
    //
    // The SEEDED declaration is the LEGACY seven-key shape, with no `id` — which is what every run
    // record minted before this story really looks like. So this also witnesses 102/00's
    // compatibility claim end to end: a pre-102 run is still a usable resume anchor, and the runs
    // the resumed loop goes on to mint carry the id.
    name: "loop command board state — a resumed loop inherits its loopRunId and mints each phase's loop id",
    async run() {
      const fx = await loopFixture();
      try {
        const item = await resolveItemExact(fx.ctx, "03/01");
        const seeded = await startRun(item, {
          brief: {
            loop: {
              loopRunId: "loop-seeded",
              scope: "03",
              level: "L2",
              cap: 2,
              phase: "build",
              cycle: 1,
              startedAt: "2026-08-15T00:00:00.000Z",
            },
          },
          now: "2026-08-15T00:00:00.000Z",
        });
        const driver = drivingTo(fx);
        await runLoopBody(
          { scope: "03", resume: true, now: "2026-08-15T00:16:00.000Z" },
          { ...fx.ctx, agentSessionDriverOptions: driver.options, report: () => {} },
        );

        const minted = (await allRuns(fx)).filter((run) => run.runId !== seeded.runId);
        assert.ok(minted.length > 0, "the resume drove at least one phase");
        for (const run of minted) {
          assert.equal(run.brief.loop.loopRunId, "loop-seeded", "the resumed engagement is the seeded one");
          declaresItsPhaseLoop(run);
        }
        // The projection therefore sees ONE engagement, not two: every run that carries a
        // declaration at all carries the seeded loop run id.
        const carrying = (await allRuns(fx)).filter((run) => run.brief?.loop?.id);
        assert.deepEqual([...new Set(carrying.map((run) => run.brief.loop.loopRunId))], ["loop-seeded"]);
      } finally {
        await fx.cleanup();
      }
    },
  },
  {
    // 102/01 — Scenario: the id is not derived from the invocation (each phase's id, since 228/03)
    name: "loop command board state — two invocations at different scopes carry the same, uninterpolated loop id per phase",
    async run() {
      const first = await loopFixture();
      const second = await loopFixture();
      try {
        const driverA = drivingTo(first);
        await runLoopBody({ scope: "03" }, { ...first.ctx, agentSessionDriverOptions: driverA.options, report: () => {} });
        // A RANGE scope and a different cap — a different invocation in every respect the
        // declaration records apart from the id itself.
        const driverB = drivingTo(second);
        await runLoopBody({ scope: "01-03", cap: 5 }, { ...second.ctx, agentSessionDriverOptions: driverB.options, report: () => {} });

        const runsA = await allRuns(first);
        const runsB = await allRuns(second);
        assert.ok(runsA.length > 0 && runsB.length > 0);
        for (const run of [...runsA, ...runsB]) declaresItsPhaseLoop(run);

        // The two invocations really did differ in what the declaration records…
        assert.deepEqual([...new Set(runsA.map((run) => run.brief.loop.scope))], ["03"]);
        assert.deepEqual([...new Set(runsB.map((run) => run.brief.loop.scope))], ["01-03"]);
        assert.deepEqual([...new Set(runsB.map((run) => run.brief.loop.cap))], [5]);

        // …and neither `scope` nor `level` appears in the id, because every id is a LITERAL: the
        // phase table's entries are plain strings with no interpolation and no expression, which
        // is what makes "not derived" structural rather than a property of these two rows.
        const source = stripComments(await readFile(new URL("../../packages/work-loop/src/phase-loops.mjs", import.meta.url), "utf8"));
        assert.equal(source.includes("`"), false, "no template literal in the table's home");
        for (const id of new Set(Object.values(PHASE_LOOPS))) assert.ok(source.includes(`"${id}"`), `${id} is spelt as a plain string`);
        for (const run of [...runsA, ...runsB]) {
          assert.equal(run.brief.loop.id.includes(run.brief.loop.scope), false);
          assert.equal(run.brief.loop.id.includes(run.brief.loop.level), false);
        }
      } finally {
        await first.cleanup();
        await second.cleanup();
      }
    },
  },
  {
    // 102/01 — Scenario: the shell reads no loop registry to mint a declaration
    name: "loop command board state — a tree with no .aof/controls mints declarations and raises no refusal",
    async run() {
      const fx = await loopFixture();
      try {
        // The precondition, asserted rather than assumed — if the fixture ever grew a registry this
        // scenario would quietly stop testing what it names.
        assert.equal(existsSync(path.join(fx.projectRoot, ".aof", "controls")), false, "the fixture declares no loops");

        const driver = drivingTo(fx);
        const state = await runLoopBody({ scope: "03" }, { ...fx.ctx, agentSessionDriverOptions: driver.options, report: () => {} });
        assert.equal(state.state, "done", "it ran exactly as it does with a registry present");

        const runs = await allRuns(fx);
        assert.ok(runs.length > 0);
        for (const run of runs) declaresItsPhaseLoop(run);
      } finally {
        await fx.cleanup();
      }
    },
  },
  {
    // 102/01 — Scenario: a report-only loop still writes nothing
    name: "loop command board state — the report-only level mints no run, so no declaration is written",
    async run() {
      const fx = await loopFixture();
      try {
        const before = await treeFiles(fx.projectRoot);
        const driver = completingDriver(fx);
        await runLoopBody({ scope: "03", level: "L1" }, { ...fx.ctx, agentSessionDriverOptions: driver.options, report: () => {} });
        const after = await treeFiles(fx.projectRoot);

        assert.deepEqual(after, before, "every file in the tree is unchanged");
        assert.equal(driver.spawnCalls.length, 0, "no phase was driven");
        assert.deepEqual(await allRuns(fx), [], "no run record was minted, so no declaration was written");
      } finally {
        await fx.cleanup();
      }
    },
  },

  // ── 228/03 task 00 · each phase the loop shell runs declares the loop it runs ─────────────
  {
    // E1 · a continue run declares the build loop under the shell
    // E3 · a verify run declares the verify loop under the shell
    name: "228/03 task00 E1 + E3: the story's continue run declares loop:build-to-green and its verify run loop:verify-triage-accept, each under the shell",
    async run() {
      const fx = await loopFixture();
      try {
        await runLoopBody({ scope: "03" }, { ...fx.ctx, agentSessionDriverOptions: drivingTo(fx).options, report: () => {} });
        const status = await invoke("work:run-status", { ref: "03/01" }, fx.ctx);
        const byPhase = Object.fromEntries(status.runs.map((run) => [run.brief.loop.phase, run.brief.loop]));
        assert.equal(byPhase.build.id, "loop:build-to-green");
        assert.equal(byPhase.build.parent, "loop:plan-cascade");
        assert.equal(byPhase.verify.id, "loop:verify-triage-accept");
        assert.equal(byPhase.verify.parent, "loop:plan-cascade");
      } finally {
        await fx.cleanup();
      }
    },
  },
  {
    // E2 · a refine run declares the shell's own loop with no parent
    name: "228/03 task00 E2: the loop's refine run declares loop:plan-cascade with a null parent",
    async run() {
      const fx = await loopFixture({ tasks: false });
      try {
        const driver = completingDriver(fx, {
          onCommand(command) {
            if (!command.startsWith("/aof:refine ")) return;
            mkdirSync(path.join(fx.storyDir, "tasks"), { recursive: true });
            writeFileSync(path.join(fx.storyDir, "tasks", "00_ready.feature"), "@executable\nFeature: Ready\n  Scenario: ready\n    Given a fixture\n    When it runs\n    Then it passes\n");
          },
        });
        await runLoopBody({ scope: "03" }, { ...fx.ctx, agentSessionDriverOptions: driver.options, report: () => {} });
        const refines = (await allRuns(fx)).filter((run) => run.brief.loop.phase === "refine");
        assert.ok(refines.length > 0, `the loop minted a refine run: ${driver.typed.map((line) => line.split("\n")[0]).join(" | ")}`);
        for (const run of refines) {
          assert.equal(run.brief.loop.id, "loop:plan-cascade");
          assert.equal(run.brief.loop.parent, null);
        }
      } finally {
        await fx.cleanup();
      }
    },
  },
  {
    // E4 · parent is appended after every key the declaration already carried
    name: "228/03 task00 E4: a continue run's declaration keeps every earlier key in order, with parent last",
    async run() {
      const fx = await loopFixture();
      try {
        await runLoopBody({ scope: "03" }, { ...fx.ctx, agentSessionDriverOptions: drivingTo(fx).options, report: () => {} });
        const [continued] = (await invoke("work:run-status", { ref: "03/01" }, fx.ctx)).runs.filter((run) => run.brief.loop.phase === "build");
        const keys = Object.keys(continued.brief.loop);
        assert.deepEqual(keys.slice(0, -1), KEYS_BEFORE_PARENT, "the keys a continue run carried before 228/03, in the same order");
        assert.equal(keys.at(-1), "parent");
      } finally {
        await fx.cleanup();
      }
    },
  },
  // Scenario Outline: the remaining phases map to their loops. The review and repair runs are minted
  // through the same seam as every other phase — `declarationFor`, which spreads `phaseLoop(phase)`
  // into the engine's `buildLoopDeclaration` — so the rows are measured at that seam: the shell's
  // own table, through the producer, for each phase. FF-22804 holds that `declarationFor` is the
  // one place a mint's id is set.
  ...[["review", "loop:review-fix-rereview", "loop:plan-cascade"], ["repair", "loop:plan-cascade", null]].map(([phase, id, parent]) => ({
    name: `228/03 task00 outline: a ${phase} run declares ${id} with parent ${parent}`,
    run() {
      const declaration = buildLoopDeclaration({ loopRunId: "lr", scope: "03", level: "L2", cap: 3, phase, cycle: 1, startedAt: "2026-12-10T00:00:00.000Z", ...phaseLoop(phase) });
      assert.equal(declaration.id, id);
      assert.equal(declaration.parent, parent);
      assert.equal(declaration.id, ADR_004[phase].id, "the table agrees with ADR-004");
    },
  })),
];
