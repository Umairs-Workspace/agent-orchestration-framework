import { defaultApplication as _aofApplication } from "aof/default-application";
// Traceability: milestone 126 / story 00, tasks 02 and 03 (ADR-002, AMENDED). FF-12602's DRIVEN
// half — what actually reaches a collector, in what order, and what `--quiet` does to it. The
// structural half is `test/arch/loop/acd-loop-narrates-in-flight.test.mjs`.
//
// Every fixture drives with an INJECTED `now`, so nothing here ages out of its own precondition.
import assert from "node:assert/strict";
import path from "node:path";
import { writeFile } from "node:fs/promises";

const runLoopBody = _aofApplication.loop.commandTools.loop.runLoopBody;
const completeRun = _aofApplication.execution.runs.completeRun;
const readRuns = _aofApplication.execution.runs.readRuns;
const startRun = _aofApplication.execution.runs.startRun;
const resolveItemExact = _aofApplication.work.commandTools.resolve.resolveItemExact;
import { DECLARATION_L1, completingDriver, fakeStopSource, loopFixture, replaceStatus, resetLoopStops, writeDeclarationRun } from "./loop-command-probe.test.mjs";
import { createFakePtySpawn, createFakeWhich } from "../support/mesh-worker-terminal-fixture.mjs";
import { createChildDrive } from "@aof/work-loop/child-drive";
import { DRIVE_STATUS_INTERVAL_MS, driveStatusLine } from "../../packages/work-loop/src/drive-status.mjs";
const loopStopsDir = _aofApplication.loop.stopRequest.loopStopsDir;
const markStopHonoured = _aofApplication.loop.stopRequest.markStopHonoured;
const requestLoopStop = _aofApplication.loop.stopRequest.requestLoopStop;

// 130/02 (ADR-003 §6) — `Cleared` joins the in-flight class: the resume's clear of a standing
// stop request rides `narrate` by the same role rule, FF-12602's eleventh line.
// 141 — `Thinking:` joins it: the effort line is printed before the first drive, on `narrate`. 143/03
// (ADR-004 §5) — `Sessions:` replaced it, superseding 141's narration scenario in the open: the delivered
// feature is not edited, the new rule is 143/03's task 00. 222/00 (ADR-001) — `Code review:` joins it
// beside the Sessions line: whether code review is on for the run, printed before the first drive.
const IN_FLIGHT = /^(Driving|Retrying|Resumed|Reclaimed|Gate|Cleared|Sessions:|Code review:) /u;
const isInFlight = (line) => IN_FLIGHT.test(line);

/** Drive the fixture, collecting every line the ONE injected printer receives. */
async function collect(fx, input, { onCommand, driverOverrides = {} } = {}) {
  const lines = [];
  const driver = completingDriver(fx, { onCommand });
  const state = await runLoopBody(
    { scope: "03", ...input },
    {
      ...fx.ctx,
      agentSessionDriverOptions: { ...driver.options, ...driverOverrides },
      report: (line) => { lines.push(line); },
    },
  );
  return { lines, state, driver };
}

/**
 * A driver whose phase outcomes are scripted, so the retry lane is reachable. The same shape
 * `loop-command-stops.test.mjs` drives its stop table with; local because that one is not
 * exported, and duplicating six lines is cheaper than widening another suite's surface.
 */
function watcherDriver(outcomes) {
  const scripted = [...outcomes];
  const waiting = [];
  const fake = createFakePtySpawn({
    onWrite() {
      waiting.shift()?.(scripted.shift() ?? { outcome: "done" });
    },
  });
  return {
    spawnCalls: fake.spawnCalls,
    options: {
      ptySpawn: fake.spawn,
      which: createFakeWhich(["claude"]),
      watchTranscriptSessionId: async () => `session-${fake.spawnCalls.length}`,
      watchTranscriptCompletion: async () => await new Promise((resolve) => waiting.push(resolve)),
      commandDelayMs: 0,
    },
  };
}

/** Drive with a scripted driver, collecting the printer's lines. */
async function collectScripted(fx, input, outcomes) {
  const lines = [];
  const driver = watcherDriver(outcomes);
  const state = await runLoopBody(
    { scope: "03", ...input },
    { ...fx.ctx, agentSessionDriverOptions: driver.options, report: (line) => { lines.push(line); } },
  );
  return { lines, state, driver };
}

/**
 * `completingDriver` emits the session's exit synchronously after handing the directive to
 * `onCommand` — right for a scripted agent that only reads. An agent that WRITES the run store
 * needs its act to land before the shell reads the record back (the live gap was thirty
 * seconds; here it is one awaited promise), or both sides read `running` and the last write
 * wins with no conflict raised at all. Same shape, one await — and the Enter write ignored:
 * 70/06 delivers the directive as a bracketed paste with the Enter as its OWN write, and an
 * exit fired on that keystroke's empty command lands before the directive's act has run.
 */
function actingDriver(fx, { onCommand } = {}) {
  const typed = [];
  const fake = createFakePtySpawn({
    onWrite({ chunk, emitExit }) {
      const command = chunk.replace(/[\r\n]+$/u, "");
      if (command === "") return;
      typed.push(command);
      Promise.resolve(onCommand?.(command.split("\n\n")[0])).then(() => emitExit(0));
    },
  });
  return {
    typed,
    options: {
      ptySpawn: fake.spawn,
      which: createFakeWhich(["claude"]),
      watchTranscriptSessionId: async () => `session-${typed.length}`,
      commandDelayMs: 0,
    },
  };
}

const closingCommands = (fx) => (command) => {
  if (command === "/aof:verify 03/01") replaceStatus(path.join(fx.storyDir, "STORY.md"), "done");
  if (command === "/aof:verify 03") replaceStatus(path.join(fx.milestoneDir, "SPEC.md"), "done");
};

export const loopCommandNarrationTests = [
  {
    // 2026-09-12 — THE SETTLE THAT LOST ITS RACE. Measured live on 127/01: the agent inside a
    // 21-minute loop drive ran `aof work run-complete 127/01 --outcome done` as its closing act
    // (the bundle's un-driven-regime bookkeeping), which settled the LOOP's run; the shell then
    // settled it again, the store answered `illegal transition done -> done`, and the whole loop
    // died with that one line on stderr. The verb now yields inside a driven session (see
    // test/run/run-commands.test.mjs, the driven cases) — but the record is a file any process
    // can reach, so the shell's settle must ALSO survive losing the race: report the conflict
    // in the narration, carry on with what the driver observed, and reach verify like any
    // other done drive. This fixture settles the run out from under the shell at the exact
    // moment the agent did — while the directive is being typed into the PTY.
    name: "loop settle — a run settled out from under the shell is a narrated conflict, not a death; the loop carries on",
    async run() {
      const fx = await loopFixture();
      try {
        const settledByAgent = [];
        const lines = [];
        const driver = actingDriver(fx, {
          onCommand: async (command) => {
            if (command === "/aof:continue 03/01 --solo") {
              // The agent's closing act, as the store received it: the item's single running run.
              // Taken only once the driver's session-id capture has LANDED on the record (live:
              // the capture at ~2s, the act twenty minutes later). `recordSessionId` is a
              // read-modify-write with no state guard, so an act that lands inside its window is
              // clobbered back to `running` and no conflict is ever raised — a real hazard in the
              // store, and not the one this case is about.
              const item = await resolveItemExact(fx.ctx, "03/01");
              let running = null;
              for (let attempt = 0; attempt < 200 && running?.sessionId == null; attempt += 1) {
                running = (await readRuns(item)).find((run) => run.state === "running") ?? null;
                if (running?.sessionId == null) await new Promise((resolve) => setTimeout(resolve, 5));
              }
              assert.ok(running?.sessionId, "the driver's session-id capture landed before the agent acted");
              settledByAgent.push((await completeRun(item, { runId: running.runId, outcome: "done", now: "2026-09-08T10:05:00.000Z" })).runId);
            }
            closingCommands(fx)(command);
          },
        });
        const state = await runLoopBody(
          { scope: "03", now: "2026-09-08T10:00:00.000Z" },
          { ...fx.ctx, agentSessionDriverOptions: driver.options, report: (line) => { lines.push(line); } },
        );
        assert.equal(settledByAgent.length, 1, "the fixture settled the shell's run once, mid-drive");

        // The conflict is narrated, naming the run, both views, and that nothing was rewritten.
        const conflict = lines.find((line) => line.startsWith("Settle conflict on 03/01"));
        assert.ok(conflict, `a Settle conflict line reaches the collector — got: ${JSON.stringify(lines)}`);
        assert.match(conflict, new RegExp(`run ${settledByAgent[0]} was already done at 2026-09-08T10:05:00.000Z`, "u"), "it names the run and the state found on disk");
        assert.match(conflict, /the driver observed done\. Record left as it stands\.$/u, "it names the driver's observation and that the record stands");

        // The loop did not die: the continue drive is accounted for, verify was reached, and the
        // terminal account closed the story and its milestone exactly as an unraced drive does.
        assert.deepEqual(
          lines.filter((line) => line.startsWith("Driving ")),
          [
            "Driving 03/01 — continue, cycle 1 of 3, L2.",
            "Driving 03/01 — verify, cycle 1 of 3, L2.",
            "Driving 03 — verify, cycle 1 of 3, L2.",
          ],
          "the conflict changed nothing about the walk",
        );
        assert.equal(state.state, "done", "the loop reached its terminal state");
        const continued = state.driven.find((row) => row.ref === "03/01" && row.phase === "continue");
        assert.equal(continued.outcome, "done", "the driven row carries the driver's observation");
        assert.equal(continued.runId, settledByAgent[0], "…on the run the shell minted");

        // And the record on disk is the agent's settle, untouched by the losing side.
        const item = await resolveItemExact(fx.ctx, "03/01");
        const record = (await readRuns(item)).find((run) => run.runId === settledByAgent[0]);
        assert.equal(record.state, "done");
        assert.equal(record.updatedAt, "2026-09-08T10:05:00.000Z", "the illegal transition wrote nothing");
      } finally {
        await fx.cleanup();
      }
    },
  },
  {
    name: "126/00 task02 — the act line arrives before the drive, and every Driven row falls in the terminal account's contiguous block",
    async run() {
      const fx = await loopFixture();
      try {
        const { lines } = await collect(fx, { now: "2026-09-08T10:00:00.000Z" }, { onCommand: closingCommands(fx) });
        // 141 — the effort line comes first, then the act line, both before the drive.
        assert.equal(lines[0], "Sessions: refine default model at high (default); continue default model at high (default); verify default model at high (default).");
        // 222/00 (ADR-001) — the code-review line follows it, still before the drive.
        assert.match(lines[1], /^Code review: off — /u);
        assert.equal(
          lines[2],
          "Driving 03/01 — continue, cycle 1 of 3, L2.",
          "the collector's first line after the effort line announces the drive",
        );
        const firstDriven = lines.findIndex((line) => line.startsWith("Driven "));
        assert.ok(firstDriven > 0, "and it precedes every Driven row");
        assert.ok(lines.slice(0, firstDriven).every((line) => !line.startsWith("Driven ")));

        // The Driven rows are contiguous: the terminal account replays them in one block.
        const drivenIndexes = lines.flatMap((line, index) => line.startsWith("Driven ") ? [index] : []);
        assert.deepEqual(
          drivenIndexes,
          drivenIndexes.map((_, offset) => drivenIndexes[0] + offset),
          "the account's Driven block is contiguous",
        );
        assert.ok(!isInFlight(lines.at(-1)), "the last line is the account's state line");

        // EVERY drive announces itself, and the cross to verify is a drive: a clean gate goes
        // there without asking `work:next`, so an act line only at the main site would leave the
        // verify wait silent. The story closes and its milestone is then verified too.
        assert.deepEqual(
          lines.filter((line) => line.startsWith("Driving ")),
          [
            "Driving 03/01 — continue, cycle 1 of 3, L2.",
            "Driving 03/01 — verify, cycle 1 of 3, L2.",
            "Driving 03 — verify, cycle 1 of 3, L2.",
          ],
          "one act line per drive, each naming the ref of the run that drive mints",
        );
      } finally {
        await fx.cleanup();
      }
    },
  },
  {
    // The cycle is the one fact in the act line that changes between drives, so it is the one
    // that can be silently wrong — a line that reported `cycle 1 of 3` three times would read as
    // a stuck loop, which is the opposite of what this story is for.
    name: "126/00 task02 — a re-driven story counts its cycles in the act line, one per drive",
    async run() {
      // `reviewRounds: 2` is what lets the cap be the bound that bites: with the default of one
      // round a red gate re-drives once and stops on the review bound at cycle 2, which proves
      // the counter advances but never exercises a third act line.
      const fx = await loopFixture({ cap: 3, reviewRounds: 2 });
      try {
        // A gate that stays red re-drives `continue` until the engine's cycle cap ends the range.
        await writeFile(
          path.join(fx.storyDir, "tasks", "00_ready.feature"),
          "Feature: Invalid\n  Scenario: missing lane\n    Given a fixture\n",
        );
        const { lines, state } = await collect(fx, { now: "2026-09-08T10:00:00.000Z" });
        assert.deepEqual(
          lines.filter((line) => line.startsWith("Driving ")),
          [
            "Driving 03/01 — continue, cycle 1 of 3, L2.",
            "Driving 03/01 — continue, cycle 2 of 3, L2.",
            "Driving 03/01 — continue, cycle 3 of 3, L2.",
          ],
          "the cycle advances with the drive it announces",
        );
        assert.equal(state.act.stop, "cap-exhausted");
        assert.equal(state.act.producer, "engine:cycle>=cap");
      } finally {
        await fx.cleanup();
      }
    },
  },
  {
    name: "126/00 task02 — an L1 invocation prints no Driving line, because L1 drives nothing",
    async run() {
      const fx = await loopFixture();
      try {
        const { lines } = await collect(fx, { level: "L1", now: "2026-09-08T10:00:00.000Z" });
        assert.equal(lines.filter((line) => line.startsWith("Driving ")).length, 0);
        assert.ok(lines.length > 0, "and its row lines are still printed: they are the account");
      } finally {
        await fx.cleanup();
      }
    },
  },
  {
    name: "126/00 task02 — a scope that halts before any drive announces no drive at all",
    async run() {
      const fx = await loopFixture({ storyStatus: "done", milestoneStatus: "done" });
      try {
        const { lines } = await collect(fx, { now: "2026-09-08T10:00:00.000Z" });
        assert.equal(lines.filter((line) => line.startsWith("Driving ")).length, 0);
      } finally {
        await fx.cleanup();
      }
    },
  },
  {
    name: "126/00 task02 — a reclaim and a resume each say so once, naming the run the sweep settled and the retry the drive uses",
    async run() {
      const fx = await loopFixture();
      try {
        const item = await resolveItemExact(fx.ctx, "03/01");
        const seeded = await startRun(item, {
          brief: { loop: { loopRunId: "narrate-seeded", scope: "03", level: "L2", cap: 3, phase: "continue", cycle: 1, startedAt: "2026-09-08T10:00:00.000Z" } },
          now: "2026-09-08T10:00:00.000Z",
        });
        const { lines } = await collect(
          fx,
          { resume: true, now: "2026-09-08T10:16:00.000Z" },
          { onCommand: closingCommands(fx) },
        );
        const reclaimed = lines.filter((line) => line.startsWith("Reclaimed "));
        assert.deepEqual(reclaimed, [`Reclaimed 03/01 — run ${seeded.runId} (runtime_offline).`]);

        const resumed = lines.filter((line) => line.startsWith("Resumed "));
        assert.equal(resumed.length, 1, "exactly one Resumed line");
        const retry = (await readRuns(item)).find((run) => run.retryOf === seeded.runId);
        assert.equal(resumed[0], `Resumed 03/01 — attempt 2 of 3 on run ${retry.runId}.`);

        const firstDriven = lines.findIndex((line) => line.startsWith("Driven "));
        assert.ok(lines.indexOf(reclaimed[0]) < firstDriven);
        assert.ok(lines.indexOf(resumed[0]) < firstDriven);
        assert.ok(
          lines.indexOf(resumed[0]) < lines.findIndex((line) => line.startsWith("Driving ")),
          "the lineage fact rides beside the act line, before the drive it describes",
        );
      } finally {
        await fx.cleanup();
      }
    },
  },
  {
    name: "126/00 task02 — the three in-flight lines that existed already reach the same collector",
    async run() {
      const fx = await loopFixture();
      try {
        const { lines } = await collect(fx, { now: "2026-09-08T10:00:00.000Z" }, { onCommand: closingCommands(fx) });
        assert.ok(
          lines.some((line) => /^Gate work:validate 03\/01 — \d+ finding\(s\)\.$/u.test(line)),
          "the gate ladder's first rung",
        );
        const firstDriven = lines.findIndex((line) => line.startsWith("Driven "));
        for (const gate of lines.filter((line) => line.startsWith("Gate "))) {
          assert.ok(lines.indexOf(gate) < firstDriven, `${gate} arrives in flight, not in the account`);
        }
      } finally {
        await fx.cleanup();
      }
    },
  },
  {
    name: "126/00 task02 — an in-process retry says so once per attempt the store admits, and a refused retry says nothing",
    async run() {
      const timeouts = await loopFixture({ cap: 3 });
      try {
        const { lines, state } = await collectScripted(
          timeouts,
          { now: "2026-09-08T10:00:00.000Z" },
          Array(3).fill({ outcome: "failed", failureReason: "timeout" }),
        );
        assert.deepEqual(
          lines.filter((line) => line.startsWith("Retrying ")),
          [
            "Retrying 03/01 — continue, attempt 2 of 3 (timeout).",
            "Retrying 03/01 — continue, attempt 3 of 3 (timeout).",
          ],
          "one line per admitted retry — and NO fourth, because the store refuses a fourth attempt",
        );
        assert.equal(state.act.stop, "cap-exhausted");
        assert.equal(state.act.producer, "run-store:attempts-exhausted");
        const firstDriven = lines.findIndex((line) => line.startsWith("Driven "));
        for (const line of lines.filter((l) => l.startsWith("Retrying "))) {
          assert.ok(lines.indexOf(line) < firstDriven, "each arrives before the drive it describes");
        }
      } finally {
        await timeouts.cleanup();
      }

      // A retry the store REFUSES announces nothing: the line is printed after the mint is
      // admitted, never before it.
      for (const [failureReason, stop] of [["agent_error", "run-not-retryable"], ["session_limit", "retry-parked"]]) {
        const fx = await loopFixture({ cap: 3 });
        try {
          const { lines, state } = await collectScripted(
            fx,
            { now: "2026-09-08T10:00:00.000Z" },
            [{ outcome: "failed", failureReason }],
          );
          assert.equal(state.act.stop, stop, failureReason);
          assert.equal(lines.filter((line) => line.startsWith("Retrying ")).length, 0, failureReason);
        } finally {
          await fx.cleanup();
        }
      }
    },
  },
  {
    name: "126/00 task03 — under --quiet, zero in-flight lines and a byte-identical account from the first Driven row onward",
    async run() {
      const loud = await loopFixture();
      const quiet = await loopFixture();
      try {
        const now = "2026-09-08T10:00:00.000Z";
        const a = await collect(loud, { now }, { onCommand: closingCommands(loud) });
        const b = await collect(quiet, { now, quiet: true }, { onCommand: closingCommands(quiet) });

        assert.equal(b.lines.filter(isInFlight).length, 0, "the quiet run holds no in-flight line");
        assert.ok(a.lines.filter(isInFlight).length >= 1, "the loud run holds at least one");

        const from = (lines) => lines.slice(lines.findIndex((line) => line.startsWith("Driven ")));
        assert.deepEqual(from(b.lines), from(a.lines), "the account is byte-identical");
        assert.equal(b.lines.at(-1), a.lines.at(-1), "…including the state line");
        assert.deepEqual(b.lines, a.lines.filter((line) => !isInFlight(line)), "quiet removes exactly the in-flight class");
      } finally {
        await loud.cleanup();
        await quiet.cleanup();
      }
    },
  },
  {
    name: "126/00 task03 — a stop reached before any drive prints the same bytes loud or quiet",
    async run() {
      const loud = await loopFixture({ storyStatus: "done", milestoneStatus: "done" });
      const quiet = await loopFixture({ storyStatus: "done", milestoneStatus: "done" });
      try {
        const now = "2026-09-08T10:00:00.000Z";
        const a = await collect(loud, { now });
        const b = await collect(quiet, { now, quiet: true });
        assert.deepEqual(b.lines, a.lines, "byte-identical in full, line for line");
        assert.equal(a.lines.filter(isInFlight).length, 0, "neither printed an in-flight line, because none was reachable");
      } finally {
        await loud.cleanup();
        await quiet.cleanup();
      }
    },
  },
  {
    name: "126/00 task03 — `--level L1 --quiet` prints exactly what `--level L1` prints",
    async run() {
      const loud = await loopFixture();
      const quiet = await loopFixture();
      try {
        const now = "2026-09-08T10:00:00.000Z";
        const a = await collect(loud, { level: "L1", now });
        const b = await collect(quiet, { level: "L1", now, quiet: true });
        assert.deepEqual(b.lines, a.lines, "byte-identical, line for line");
        assert.ok(a.lines.length > 0, "and both are non-empty: the L1 rows are the account");
        assert.ok(
          a.lines.some((line) => /^03\/01 — /u.test(line)),
          "one row line per item the walk offers — classifying by call site would have silenced this invocation entirely",
        );
      } finally {
        await loud.cleanup();
        await quiet.cleanup();
      }
    },
  },
  {
    name: "126/00 task03 — `Nothing to resume` is the account, and is printed under --quiet byte for byte",
    async run() {
      const loud = await loopFixture();
      const quiet = await loopFixture();
      try {
        const now = "2026-09-08T10:00:00.000Z";
        const a = await collect(loud, { resume: true, now });
        const b = await collect(quiet, { resume: true, now, quiet: true });
        const expected = "Nothing to resume in 03 — no run carries a loop declaration.";
        assert.ok(a.lines.includes(expected));
        assert.deepEqual(b.lines, a.lines, "the same one line, byte-identical");
      } finally {
        await loud.cleanup();
        await quiet.cleanup();
      }
    },
  },
  {
    name: "126/00 task03 — a halt under --quiet still names its stop, its ref, its producer and the resume command",
    async run() {
      const loud = await loopFixture();
      const quiet = await loopFixture();
      try {
        const now = "2026-09-08T10:00:00.000Z";
        const seed = async (fx) => {
          const item = await resolveItemExact(fx.ctx, "03/01");
          const prior = await startRun(item, {
            brief: { loop: { loopRunId: "quiet-halt", scope: "03", level: "L2", cap: 3, phase: "continue", cycle: 1, startedAt: now } },
            now,
          });
          await completeRun(item, { runId: prior.runId, outcome: "failed", failureReason: "agent_error", now });
        };
        await seed(loud);
        await seed(quiet);
        const a = await collect(loud, { resume: true, now });
        const b = await collect(quiet, { resume: true, now, quiet: true });

        assert.equal(a.state.act.stop, "run-not-retryable");
        assert.equal(b.state.act.stop, "run-not-retryable");
        assert.equal(b.lines.at(-1), a.lines.at(-1), "the last line is byte-identical");
        assert.match(b.lines.at(-1), /halted on run-not-retryable at 03\/01/u);
        assert.match(b.lines.at(-1), /Resume with: aof work loop 03 --resume/u);
        assert.equal(b.lines.filter(isInFlight).length, 0);
        assert.deepEqual(
          b.lines.filter((line) => line.startsWith("Driven ") || line.startsWith("Accepted milestone ")),
          a.lines.filter((line) => line.startsWith("Driven ") || line.startsWith("Accepted milestone ")),
          "every Driven row and Accepted milestone line the loud run printed is printed here too",
        );
        assert.equal(
          b.lines.filter((line) => line.startsWith("Resumed ")).length,
          0,
          "a retry the store refuses announces nothing, loud or quiet",
        );
        assert.equal(a.lines.filter((line) => line.startsWith("Resumed ")).length, 0);
      } finally {
        await loud.cleanup();
        await quiet.cleanup();
      }
    },
  },
  {
    name: "126/00 task03 — the default is loud: an in-flight line reaches the printer before the terminal account",
    async run() {
      const fx = await loopFixture();
      try {
        const { lines } = await collect(fx, { now: "2026-09-08T10:00:00.000Z" }, { onCommand: closingCommands(fx) });
        const firstDriven = lines.findIndex((line) => line.startsWith("Driven "));
        assert.ok(lines.slice(0, firstDriven).some(isInFlight), "at least one in-flight line precedes the account");
      } finally {
        await fx.cleanup();
      }
    },
  },
  // ══════════════ 130/02 task 04 — the resume line rides narrate, silenced by --quiet ══════════════
  {
    name: "130/02 task04 — under --quiet the Cleared stop request line is silenced, and the terminal account is byte-identical to the loud run's from its first Driven row",
    async run() {
      const runs = [];
      for (const quiet of [false, true]) {
        await resetLoopStops();
        const fx = await loopFixture();
        try {
          await writeDeclarationRun(fx, { declaration: { ...DECLARATION_L1, phase: "verify" }, state: "done", at: "2026-09-13T11:00:00.000Z" });
          const dir = loopStopsDir();
          await requestLoopStop(dir, { loopRunId: "L1", scope: "03", workspaceId: null, by: { node: "win-host-a", pid: 4242 }, now: () => new Date("2026-09-13T11:30:00.000Z") });
          await markStopHonoured(dir, "L1", { now: () => new Date("2026-09-13T11:31:00.000Z") });
          const lines = [];
          const driver = completingDriver(fx, { onCommand: closingCommands(fx) });
          const state = await runLoopBody(
            { scope: "03", resume: true, now: "2026-09-13T12:00:00.000Z", ...(quiet ? { quiet: true } : {}) },
            { ...fx.ctx, agentSessionDriverOptions: driver.options, stopSource: fakeStopSource(), report: (line) => { lines.push(line); } },
          );
          assert.equal(state.state, "done");
          runs.push(lines);
        } finally {
          await fx.cleanup();
        }
      }
      const [loud, quiet] = runs;
      assert.equal(loud.filter((line) => line.startsWith("Cleared stop request for L1 (honoured, level 1) — resumed.")).length, 1, "the loud run says so once");
      assert.equal(quiet.filter((line) => line.startsWith("Cleared stop request")).length, 0, "the quiet run prints no Cleared line");
      const from = (lines) => lines.slice(lines.findIndex((line) => line.startsWith("Driven ")));
      assert.deepEqual(from(quiet), from(loud), "the account is byte-identical from the first Driven row");
      assert.deepEqual(quiet, loud.filter((line) => !isInFlight(line)), "quiet removes exactly the in-flight class, the Cleared line among it");
    },
  },
  // ═══════════ 141 task 01 — aof work loop --thinking sets the effort of every session it drives ═══════════
  {
    name: "141/01 --thinking extra-high reaches every in-process drive: each session launches at --effort xhigh, and no directive carries --thinking",
    async run() {
      const fx = await loopFixture();
      try {
        const { lines, state, driver } = await collect(fx, { now: "2026-09-08T10:00:00.000Z", thinking: "extra-high" }, { onCommand: closingCommands(fx) });
        assert.equal(state.state, "done");
        assert.ok(driver.spawnCalls.length >= 2, "a continue and a verify were driven");
        for (const call of driver.spawnCalls) {
          const at = call.args.indexOf("--effort");
          assert.equal(call.args[at + 1], "xhigh", `every session thinks at xhigh: ${call.args.join(" ")}`);
          assert.equal(call.args.includes("--thinking"), false);
        }
        assert.equal(driver.typed.some((input) => input.includes("--thinking")), false, "no directive typed into a session carries --thinking");
        assert.equal(lines[0], "Sessions: refine default model at xhigh (--thinking); continue default model at xhigh (--thinking); verify default model at xhigh (--thinking).", "the sessions line is narrated before the first drive");
      } finally {
        await fx.cleanup();
      }
    },
  },
  {
    name: "141/01 with no flag the loop passes nothing — each phase resolves its own effort, and the line says where each came from",
    async run() {
      const fx = await loopFixture();
      try {
        fx.ctx.workspace.config.work.agents = { session: { effort: { refine: "medium" } } };
        const { lines, driver } = await collect(fx, { now: "2026-09-08T10:00:00.000Z" }, { onCommand: closingCommands(fx) });
        for (const call of driver.spawnCalls) {
          const at = call.args.indexOf("--effort");
          assert.equal(call.args[at + 1], "high", "a continue and a verify with nothing configured launch at high");
        }
        assert.equal(lines[0], "Sessions: refine default model at medium (config); continue default model at high (default); verify default model at high (default).");
      } finally {
        await fx.cleanup();
      }
    },
  },
  {
    name: "141/01 the sequential child drive is handed the loop's level, and nothing when the loop has none",
    async run() {
      for (const [thinking, expected] of [["extra-high", "xhigh"], [undefined, null]]) {
        const fx = await loopFixture();
        try {
          const calls = [];
          const spawnPhaseDrive = async (args) => {
            calls.push(args);
            return { outcome: "document", document: { ok: true, outcome: "needs-input", sessionId: "child-session" }, exitCode: 0, stderrTail: [], spawn: {} };
          };
          await runLoopBody({ scope: "03", ...(thinking == null ? {} : { thinking }) }, { ...fx.ctx, spawnPhaseDrive, report: () => {} });
          assert.equal(calls.length, 1);
          if (expected == null) assert.equal("thinking" in calls[0], false, "no flag, nothing handed on");
          else assert.equal(calls[0].thinking, expected);
          const [run] = await readRuns(await resolveItemExact(fx.ctx, "03/01"));
          assert.equal(run.brief.loop.thinking, expected, "the declaration carries it");
        } finally {
          await fx.cleanup();
        }
      }
    },
  },
  // ═══ 162 task 02 — the loop prints a drive status line every five minutes (ADR-004) ═══════════
  // `02_loop-progress-in-the-terminal.feature`, driven through the SHIPPED `createChildDrive` (the
  // seam every drive crosses) over a scripted spawn, clock and transcript tree — and, for `--quiet`,
  // through the SHIPPED loop body's own in-flight printer.
  {
    name: "loop-progress-in-the-terminal/02 E9 · a long drive prints its status line — \"03/07 — 36 min, 2 subagents active, last activity 5 s ago\"",
    async run() {
      const rig = statusRig({ runs: [{ runId: "r1", sessionId: "89b1d500", heartbeatAt: at(36 * MIN - 5_000) }], transcripts: { "89b1d500": { "a.jsonl": 36 * MIN - 60_000, "b.jsonl": 36 * MIN - 2 * MIN, "c.jsonl": 20 * MIN } } });
      const lines = [];
      const drive = rig.spawn({ ref: "03/07", runId: "r1", narrate: (line) => lines.push(line) });
      rig.clock.set(36 * MIN);
      await rig.fire();
      assert.deepEqual(lines, ["03/07 — 36 min, 2 subagents active, last activity 5 s ago"]);
      rig.settle();
      await drive;
    },
  },
  {
    name: "loop-progress-in-the-terminal/02 E10 · a drive that finishes inside five minutes prints no status line — the ticker is armed at five minutes and stopped at the settle, so only the drive's own start and end lines exist",
    async run() {
      const rig = statusRig({ runs: [{ runId: "r1", sessionId: "s1", heartbeatAt: at(60_000) }] });
      const lines = [];
      const drive = rig.spawn({ ref: "03/07", runId: "r1", narrate: (line) => lines.push(line) });
      assert.deepEqual(rig.intervals(), [DRIVE_STATUS_INTERVAL_MS], "armed at the five-minute cadence");
      assert.equal(DRIVE_STATUS_INTERVAL_MS, 5 * 60 * 1000);
      rig.clock.set(4 * MIN);
      rig.settle();
      await drive;
      assert.deepEqual(rig.intervals(), [], "…and disarmed when the drive settled");
      await rig.fire();
      assert.deepEqual(lines, [], "no status line was printed");
    },
  },
  {
    name: "loop-progress-in-the-terminal/02 E11 · each wave lane prints its own status line — two lanes for 12 min each print one line at 5 min and one at 10 min, each naming its own ref",
    async run() {
      const rig = statusRig({ runs: [{ runId: "r-01", sessionId: "s-01", heartbeatAt: at(0) }, { runId: "r-02", sessionId: "s-02", heartbeatAt: at(0) }] });
      const lines = [];
      const narrate = (line) => lines.push(line);
      const one = rig.spawn({ ref: "03/01", runId: "r-01", narrate });
      const two = rig.spawn({ ref: "03/02", runId: "r-02", narrate });
      for (const minute of [5, 10]) {
        rig.clock.set(minute * MIN);
        await rig.fire();
      }
      rig.clock.set(12 * MIN);
      rig.settle();
      await Promise.all([one, two]);
      await rig.fire();
      const byRef = (ref) => lines.filter((line) => line.startsWith(`${ref} — `));
      assert.deepEqual(byRef("03/01").map((line) => line.split(",")[0]), ["03/01 — 5 min", "03/01 — 10 min"], "lane 01: one line at 5 min and one at 10");
      assert.deepEqual(byRef("03/02").map((line) => line.split(",")[0]), ["03/02 — 5 min", "03/02 — 10 min"], "lane 02: the same, under its own ref");
      assert.equal(lines.length, 4, "every status line names its own lane's ref");
    },
  },
  {
    name: "loop-progress-in-the-terminal/02 [outline] the status line's count and session phrases — session starting, 0 subagents, the singular, and no activity yet (4 rows)",
    async run() {
      const rows = [
        { runs: [{ runId: "r1", sessionId: null, heartbeatAt: null }], transcripts: {}, line: "03/07 — 10 min, session starting" },
        { runs: [{ runId: "r1", sessionId: "s1", heartbeatAt: at(10 * MIN - 40_000) }], transcripts: {}, line: "03/07 — 10 min, 0 subagents active, last activity 40 s ago" },
        { runs: [{ runId: "r1", sessionId: "s1", heartbeatAt: at(9 * MIN) }], transcripts: { s1: { "a.jsonl": 10 * MIN - 30_000, "b.jsonl": 2 * MIN, "c.jsonl": 1 * MIN } }, line: "03/07 — 10 min, 1 subagent active, last activity 1 min ago" },
        { runs: [{ runId: "r1", sessionId: "s1", heartbeatAt: null }], transcripts: { s1: { "a.jsonl": 2 * MIN, "b.jsonl": 1 * MIN } }, line: "03/07 — 10 min, 0 subagents active, no activity yet" },
      ];
      for (const row of rows) {
        const rig = statusRig(row);
        const lines = [];
        const drive = rig.spawn({ ref: "03/07", runId: "r1", narrate: (line) => lines.push(line) });
        rig.clock.set(10 * MIN);
        await rig.fire();
        rig.settle();
        await drive;
        assert.deepEqual(lines, [row.line], row.line);
        assert.equal(driveStatusLine({ ref: "03/07", elapsedMs: 10 * MIN, ...(await rig.facts("r1")) }), row.line, "…and the pure line agrees with what the ticker printed");
      }
    },
  },
  {
    name: "loop-progress-in-the-terminal/02 --quiet silences the status line — the sequential child drive's status prints through the loop's in-flight printer, which --quiet silences, and the drive's item resolves in the primary",
    async run() {
      for (const quiet of [false, true]) {
        const fx = await loopFixture();
        try {
          const lines = [];
          let handed = null;
          const spawnPhaseDrive = async (args) => {
            handed = args.status;
            await args.status.narrate("03/01 — 12 min, 0 subagents active, last activity 5 s ago");
            return { outcome: "document", document: { ok: true, outcome: "needs-input", sessionId: "child-session" }, exitCode: 0, stderrTail: [], spawn: {} };
          };
          await runLoopBody({ scope: "03", ...(quiet ? { quiet: true } : {}) }, { ...fx.ctx, spawnPhaseDrive, report: (line) => lines.push(line) });
          assert.equal(typeof handed?.narrate, "function", `${quiet ? "quiet" : "loud"}: the child drive is handed its status printer`);
          assert.equal((await handed.item())?.ref, "03/01", "…and the drive's item, resolved by its ref");
          const printed = lines.filter((line) => line.startsWith("03/01 — 12 min"));
          assert.equal(printed.length, quiet ? 0 : 1, quiet ? "--quiet prints no status line" : "loud prints it");
        } finally {
          await fx.cleanup();
        }
      }
    },
  },
  {
    name: "loop-progress-in-the-terminal/02 the status ticker stops when the drive settles — cancelled, timed out or finished, no status line for that drive is printed after its settle, not even from a tick still reading",
    async run() {
      for (const outcome of ["aborted", "deadline-expired", "exited"]) {
        const gate = deferredRead();
        const rig = statusRig({ runs: [{ runId: "r1", sessionId: "s1", heartbeatAt: at(0) }], readRuns: gate.readRuns });
        const lines = [];
        const drive = rig.spawn({ ref: "03/07", runId: "r1", narrate: (line) => lines.push(line) });
        rig.clock.set(5 * MIN);
        const firing = rig.fire();
        rig.settle(outcome);
        await drive;
        gate.release();
        await firing;
        await rig.fire();
        assert.deepEqual(lines, [], `${outcome}: nothing printed after the settle`);
        assert.deepEqual(rig.intervals(), [], `${outcome}: the ticker is disarmed`);
      }
    },
  },
];

// ── 162 task 02 rig ─────────────────────────────────────────────────────────────────────────────
const MIN = 60_000;
const T0 = Date.parse("2026-10-17T10:00:00.000Z");
const at = (offset) => new Date(T0 + offset).toISOString();

function deferredRead() {
  let release;
  const open = new Promise((resolve) => { release = resolve; });
  return { readRuns: async (runs) => { await open; return runs; }, release };
}

// statusRig({ runs, transcripts, readRuns }) — the SHIPPED child drive over a scripted world: a clock
// starting at T0, a scheduler whose ticks the test fires, a spawn whose settle the test chooses, a
// lane run record per `runs` row, and per-session subagent transcripts as { name: offset-mtime }.
function statusRig({ runs = [], transcripts = {}, readRuns: gatedRead = null } = {}) {
  let now = T0;
  const handles = new Map();
  let nextHandle = 1;
  const pendingSpawns = [];
  const projects = "C:/scripted/projects";
  const childDrive = createChildDrive({
    getRuntimeRoot: () => "C:/scripted/home",
    isPackaged: () => true,
    getCliEntry: () => "cli.mjs",
    runBounded: () => new Promise((resolve) => pendingSpawns.push(resolve)),
    driveStatusServices: {
      readRuns: async () => (gatedRead ? gatedRead(runs) : runs),
      claudeProjectsDir: () => projects,
      readdir: async (dir) => {
        const session = Object.keys(transcripts).find((id) => dir === path.join(projects, id, "subagents"));
        if (session == null) throw Object.assign(new Error("ENOENT"), { code: "ENOENT" });
        return Object.keys(transcripts[session]);
      },
      stat: async (file) => {
        const session = Object.keys(transcripts).find((id) => file.startsWith(path.join(projects, id, "subagents")));
        return { mtimeMs: T0 + transcripts[session][path.basename(file)] };
      },
      reportDegrade: () => {},
      clock: () => now,
      timers: {
        setInterval: (fn, ms) => { const handle = nextHandle++; handles.set(handle, { fn, ms }); return handle; },
        clearInterval: (handle) => { handles.delete(handle); },
      },
    },
  });
  const flush = async () => { for (let i = 0; i < 20; i += 1) await new Promise((resolve) => setImmediate(resolve)); };
  return {
    clock: { set: (offset) => { now = T0 + offset; } },
    intervals: () => [...handles.values()].map((entry) => entry.ms),
    async fire() {
      for (const { fn } of [...handles.values()]) fn();
      await flush();
    },
    spawn: ({ ref, runId, narrate }) => childDrive.spawnLaneDrive({ ref, phase: "refine", runId, lane: "C:/lanes/primary", status: { narrate, item: { ref, dir: "C:/lanes/primary/item" } } }),
    settle(outcome = "exited") {
      for (const resolve of pendingSpawns.splice(0)) resolve({ outcome, exitCode: 0, stdout: JSON.stringify({ outcome: "done" }), stderr: "" });
    },
    facts: async (runId) => {
      const run = runs.find((row) => row.runId === runId);
      return { sessionId: run?.sessionId ?? null, subagentsActive: 0, lastActivityAgeMs: null, ...(await factsFor(run)) };
    },
  };

  async function factsFor(run) {
    const sessionId = run?.sessionId ?? null;
    const heartbeat = Date.parse(run?.heartbeatAt ?? "");
    const files = sessionId == null ? {} : transcripts[sessionId] ?? {};
    return {
      sessionId,
      lastActivityAgeMs: Number.isFinite(heartbeat) ? now - heartbeat : null,
      subagentsActive: sessionId == null ? 0 : Object.values(files).filter((offset) => now - (T0 + offset) <= DRIVE_STATUS_INTERVAL_MS).length,
    };
  }
}

