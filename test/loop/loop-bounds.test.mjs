import { defaultApplication as _aofApplication } from "aof/default-application";
// Traceability: 69/00/tasks/00_the-bounds-resolve.feature. Every scenario and
// every Examples row is exercised here against the pure declaration leaf.
import assert from "node:assert/strict";
import { readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runDeadlinePolicy } from "../../packages/work-loop/src/engine.mjs";

import {
  DEFAULT_BUILD_NO_PROGRESS_ROUNDS,
  DEFAULT_HEARTBEAT_MS,
  DEFAULT_LOOP_CONCURRENCY,
  DEFAULT_PROGRESS_MAX_RESETS,
  DEFAULT_REVIEW_ROUNDS,
  MAX_BUILD_NO_PROGRESS_ROUNDS,
  MAX_REVIEW_ROUNDS,
  DEFAULT_SCHEDULE_TO_CLOSE_MS,
  DEFAULT_SCHEDULE_TO_START_MS,
  DEFAULT_START_TO_CLOSE_MS,
  DEFAULT_STARTUP_GRACE_MS,
  LOOP_BOUND_CONFIG_KEYS,
  LOOP_BOUND_CONFIG_RESOLVERS,
  LOOP_BOUND_TERMINAL_BEHAVIOURS,
  LOOP_BOUND_VALUE_KEYS,
  LOOP_BOUND_VALUE_RESOLVERS,
  LOOP_CONCURRENCY_MODES,
  LOOP_REFINE_MODES,
  LOOP_AGENT_MODES,
  LOOP_AGENT_MODE_RESOLVERS,
  NO_DECLARED_RANGE,
  OUTSIDE_DECLARED_RANGE,
  STEP_WOULD_BE_COMPOUND,
  compoundStepRefusal,
  attemptDeadlines,
  driveDeadlineMs,
  deadlineApplicability,
  loopBoundsFromConfig,
  loopConcurrencyFromConfig,
  loopRefineFromConfig,
  loopDispatchConcurrencyFromConfig,
  loopAgentRefineModeFromConfig,
  loopAgentBuildModeFromConfig,
  loopAgentModeFromConfig,
  rangeProbe,
  resolveLoopConcurrency,
  resolveLoopRefine,
  resolveLoopDispatchConcurrency,
  resolveLoopAgentMode,
  resolveStartToCloseMs,
  resolveReviewRounds,
  resolvesLoopBoundConfigKey,
  stepProbe,
  stepProbeFromConfig,
} from "@aof/contracts/loop-bounds";
import * as loopBoundsModule from "@aof/contracts/loop-bounds";
import { defaultWorkspace as _aofWorkspace } from "aof/workspace-services";
import { AUTO_APPROVE_OFF, loopAutoApproveFromConfig, resolveLoopAutoApprove } from "@aof/contracts/loop-bounds";
import { autoApprovePortal } from "../work/auto-approve-command.test.mjs";
import { AGENT_MODE_DEFAULT, agentModeFromConfig, sessionAgentMode } from "@aof/contracts/agent-mode";
const DEFAULT_ASSIGNMENT_HEARTBEAT_STALE_MS = _aofApplication.mesh.assignmentReclaim.DEFAULT_ASSIGNMENT_HEARTBEAT_STALE_MS;
const dispatchConcurrencyFromConfig = _aofApplication.loop.work.dispatch.dispatchConcurrencyFromConfig;
// 61/00 — the clamp is asked for at the doors it actually binds, not only at its
// declaration: the three no-progress decisions, the attempt-retry door and the
// drive-cycle door are all exercised through their own production surfaces.
const decideBuildProgress = _aofApplication.loop.loopProgress.decideBuildProgress;
const evaluateProgressPolicy = _aofApplication.loop.loopProgress.evaluateProgressPolicy;
const progressPolicyFromConfig = _aofApplication.loop.loopProgress.progressPolicyFromConfig;
const progressSample = _aofApplication.loop.loopProgress.progressSample;
const resolveAttemptCeiling = _aofApplication.work.commandTools.runRetry.resolveAttemptCeiling;
import { stripComments } from "../support/source-slice.mjs";
const loopCommand = _aofApplication.getCommand("work:loop");
import { loopFixture } from "./loop-command-probe.test.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const defaults = {
  startToCloseMs: DEFAULT_START_TO_CLOSE_MS,
  heartbeatMs: DEFAULT_HEARTBEAT_MS,
  scheduleToStartMs: DEFAULT_SCHEDULE_TO_START_MS,
  scheduleToCloseMs: DEFAULT_SCHEDULE_TO_CLOSE_MS,
  startupGraceMs: DEFAULT_STARTUP_GRACE_MS,
  reviewRounds: DEFAULT_REVIEW_ROUNDS,
  buildNoProgressRounds: DEFAULT_BUILD_NO_PROGRESS_ROUNDS,
  progressMaxResets: DEFAULT_PROGRESS_MAX_RESETS,
};

const malformedRows = [
  ["absent", undefined],
  ["null", null],
  ["the string 30", "30"],
  ["a boolean", true],
  ["zero", 0],
  ["a negative number", -1],
  ["a non-integer float", 1.5],
  ["not-a-number", Number.NaN],
  ["infinity", Number.POSITIVE_INFINITY],
  ["negative infinity", Number.NEGATIVE_INFINITY],
  ["an unsafe integer", Number.MAX_SAFE_INTEGER + 1],
  ["an object", {}],
  ["an array", [30]],
];

const behaviourRows = [
  ["start-to-close", "startToClose", "kill the attempt and retry it"],
  ["heartbeat", "heartbeat", "kill the attempt and retry it"],
  ["schedule-to-start", "scheduleToStart", "alert and escalate, never retry"],
  ["schedule-to-close", "scheduleToClose", "give up, escalate, preserve the tree"],
  ["startup grace", "startupGrace", "suspend the heartbeat deadline only"],
];

export const loopBoundsTests = [
  {
    name: "406 retries and answered questions share the remaining awake budget across both timers",
    run() {
      const bounds = { startToCloseMs: 300, scheduleToCloseMs: 1000, startupGraceMs: 50, heartbeatMs: 100 };
      const at = ms => new Date(ms).toISOString();
      const prior = { runId: "prior", state: "failed", createdAt: at(0), updatedAt: at(900),
        suspended: [{ from: at(100), to: at(200) }] };
      const next = { runId: "retry", retryOf: prior.runId, state: "running", createdAt: at(30000) };
      const other = { ...prior, runId: "unrelated" };
      const retry = runDeadlinePolicy(bounds, next, [other, next, prior]);
      assert.deepEqual(attemptDeadlines(retry), { checkMs: 200, hardMs: 200 });
      assert.equal(driveDeadlineMs(retry), 250);
      const answered = { ...next, asks: [{ askedAt: at(30150), answeredAt: at(80000) }] };
      const resumed = runDeadlinePolicy(bounds, next, [prior, answered]);
      assert.deepEqual(attemptDeadlines(resumed), { checkMs: 50, hardMs: 50 });
      assert.equal(driveDeadlineMs(resumed), 100);
      assert.equal(attemptDeadlines(runDeadlinePolicy(bounds, next, [next, { ...prior, updatedAt: at(1100) }])).hardMs, 0);
      assert.equal(attemptDeadlines(bounds).hardMs, 1000);
    },
  },
  {
    name: "proposed-fixes/review bound clamps every configured value to the three-round hard maximum",
    run() {
      assert.equal(resolveReviewRounds(MAX_REVIEW_ROUNDS), MAX_REVIEW_ROUNDS);
      assert.equal(resolveReviewRounds(MAX_REVIEW_ROUNDS + 1), MAX_REVIEW_ROUNDS);
      assert.equal(resolveReviewRounds(99), MAX_REVIEW_ROUNDS);
    },
  },
  {
    name: "69/00 bounds/00 an unconfigured workspace still has every documented bound and does not throw",
    run() {
      assert.doesNotThrow(() => loopBoundsFromConfig({ config: {} }));
      assert.deepEqual(loopBoundsFromConfig({ config: {} }), defaults);
    },
  },
  {
    name: "69/00 bounds/00 a declared per-attempt ceiling is used verbatim and leaves the other defaults alone",
    run() {
      assert.deepEqual(loopBoundsFromConfig({ config: { work: { loop: { startToCloseMs: 42_000 } } } }), {
        ...defaults,
        startToCloseMs: 42_000,
      });
    },
  },
  {
    name: "69/00 bounds/00 heartbeat is the reclaim threshold's one declared constant",
    async run() {
      assert.equal(loopBoundsFromConfig({ config: {} }).heartbeatMs, DEFAULT_ASSIGNMENT_HEARTBEAT_STALE_MS);
      const reclaim = await readFile(path.join(root, "packages", "mesh", "src", "assignment-reclaim.mjs"), "utf8");
      assert.match(reclaim, /DEFAULT_ASSIGNMENT_HEARTBEAT_STALE_MS\s*=\s*DEFAULT_HEARTBEAT_MS/u);
      assert.doesNotMatch(reclaim, /DEFAULT_ASSIGNMENT_HEARTBEAT_STALE_MS\s*=\s*15\s*\*/u);
    },
  },
  ...malformedRows.map(([label, value]) => ({
    name: `69/00 bounds/00 malformed row — ${label} falls back without crashing`,
    run() {
      assert.doesNotThrow(() => resolveStartToCloseMs(value));
      assert.equal(resolveStartToCloseMs(value), DEFAULT_START_TO_CLOSE_MS);
    },
  })),
  ...behaviourRows.map(([label, key, expected]) => ({
    name: `69/00 bounds/00 terminal behaviour row — ${label}`,
    run() {
      assert.equal(LOOP_BOUND_TERMINAL_BEHAVIOURS[key], expected);
    },
  })),
  {
    name: "406 partial timeouts stay fixed and the schedule ceiling can precede the first checkpoint",
    run() {
      assert.deepEqual(attemptDeadlines({ startToCloseMs: 50, spentMs: 20 }), { checkMs: 50, hardMs: 50 });
      const bounds = { startToCloseMs: 70, scheduleToCloseMs: 20, startupGraceMs: 5 };
      assert.deepEqual(attemptDeadlines(bounds), { checkMs: 20, hardMs: 20 });
      assert.equal(driveDeadlineMs(bounds), 25);
      assert.deepEqual(attemptDeadlines({ ...bounds, scheduleToCloseMs: 150 }), { checkMs: 70, hardMs: 150 });
    },
  },
  {
    name: "69/00 bounds/00 startup grace suspends heartbeat only, never either wall clock",
    run() {
      const policy = loopBoundsFromConfig({ config: {} });
      assert.deepEqual(deadlineApplicability(policy, policy.startupGraceMs - 1), {
        heartbeat: false,
        startToClose: true,
        scheduleToClose: true,
      });
    },
  },
  {
    name: "69/00 bounds/00 dispatch concurrency and maxAttempts keep their existing homes",
    async run() {
      const source = stripComments(await readFile(path.join(root, "packages/contracts/src/loop-bounds.mjs"), "utf8"));
      // The POOL bound (`work.dispatch.concurrency`) and maxAttempts keep their homes; the home's
      // OWN `work.loop.dispatch.concurrency` (129/07) is read here and is not the pool's key.
      assert.doesNotMatch(source, /work\??\.dispatch\??\.concurrency|autonomous\??\.maxAttempts|maxAttempts\s*\?\?/u);
      assert.equal(dispatchConcurrencyFromConfig({ config: { work: { dispatch: { concurrency: 7 } } } }), 7);
      const retry = await readFile(path.join(root, "packages", "work", "src", "commands", "run-retry.mjs"), "utf8");
      assert.match(retry, /maxAttemptsFromConfig\(config\)\s*\?\?\s*3/u, "the retry verb resolves the ceiling through the leaf's accessor, with its own `?? 3` (229/ADR-007 §2)");
    },
  },
];

// ── 61/00 · THE CLAMP ────────────────────────────────────────────────────────
//
// Traceability: 61/00/tasks/00_every-steppable-knob-has-a-range.feature,
// 01_a-key-that-is-two-bounds-is-refused-as-a-step.feature and
// 02_admissibility-is-the-resolvers-own-answer.feature. Every scenario and every
// Examples row of all three is exercised below, against the production leaf and
// against the real doors the bounds reach.
//
// The SOURCE legs — "no range is declared for the conflated key ANYWHERE", "the
// value-shaped map is derived from the callables", "the bounds that resolve from
// that key are counted from its call sites" — are FF-6111's, and live in
// `test/arch/loop/acd-loop-cap-single-home.test.mjs`, where the tree is read.

const REVIEW = "work.loop.reviewRounds";
const NO_PROGRESS = "work.loop.buildNoProgressRounds";
// The admitted key that is not one bound. It is DATA in this file and absent from
// the production leaf entirely — nothing branches on it, which is task 01's point.
const CONFLATED = "work.loop.maxAttempts";
const ATTEMPT_BOUND = "the attempt ceiling — how many times a failed run may be retried";
const DRIVE_BOUND = "the per-(ref, phase) drive-cycle ceiling — how many drive cycles one phase may spend";

const knobField = (key) => key.slice(key.lastIndexOf(".") + 1);
const workspaceFor = (key, value) => ({ config: { work: { loop: { [knobField(key)]: value } } } });
const valueInEffect = (key, workspace) => LOOP_BOUND_CONFIG_RESOLVERS[key](workspace);
const configuredAt = (key, value) => valueInEffect(key, workspaceFor(key, value));

// The contract's own numbers, pinned once and then CHECKED AGAINST THE RESOLVER's
// declaration below, so this table is a transcription of the .feature rather than a
// second authority that could come to disagree with the knob.
const RANGES = Object.freeze({
  [REVIEW]: Object.freeze({ floor: 1, ceiling: 3, fallback: 1 }),
  [NO_PROGRESS]: Object.freeze({ floor: 1, ceiling: 4, fallback: 2 }),
});

export const clampTests = [
  {
    name: "61/00/00 the steppable knobs' declared ranges are the resolvers' own, and the feature's numbers transcribe them",
    run() {
      assert.equal(RANGES[REVIEW].ceiling, MAX_REVIEW_ROUNDS);
      assert.equal(RANGES[REVIEW].fallback, DEFAULT_REVIEW_ROUNDS);
      assert.equal(RANGES[NO_PROGRESS].ceiling, MAX_BUILD_NO_PROGRESS_ROUNDS);
      assert.equal(RANGES[NO_PROGRESS].fallback, DEFAULT_BUILD_NO_PROGRESS_ROUNDS);
      // The clamp binds in both directions, which is what makes ADR-009 §2's probe
      // bound anything at all.
      for (const [key, range] of Object.entries(RANGES)) {
        assert.notEqual(configuredAt(key, range.ceiling + 1), range.ceiling + 1, `${key}: resolve(ceiling + 1) !== ceiling + 1`);
        assert.notEqual(configuredAt(key, range.floor - 1), range.floor - 1, `${key}: resolve(floor - 1) !== floor - 1`);
      }
    },
  },

  // Scenario Outline: a value inside the range takes effect exactly as configured.
  ...[
    [REVIEW, 1, "the floor"],
    [REVIEW, 2, "interior"],
    [REVIEW, 3, "the ceiling"],
    [NO_PROGRESS, 1, "the floor"],
    [NO_PROGRESS, 3, "interior"],
    [NO_PROGRESS, 4, "the ceiling"],
  ].map(([key, value, where]) => ({
    name: `61/00/00 inside the range — ${key} configured ${value} (${where}) takes effect exactly as configured`,
    run() {
      assert.equal(configuredAt(key, value), value);
    },
  })),

  // Scenario Outline: a value past either end is not honoured, and what takes
  // effect is inside the range.
  ...[
    [REVIEW, 0, "below the floor", 1, 1, 3],
    [REVIEW, 4, "above the ceiling", 3, 1, 3],
    [REVIEW, 99, "runaway", 3, 1, 3],
    [NO_PROGRESS, 0, "below the floor", 2, 1, 4],
    [NO_PROGRESS, 5, "above the ceiling", 4, 1, 4],
    [NO_PROGRESS, 99, "runaway", 4, 1, 4],
  ].map(([key, value, where, effect, floor, ceiling]) => ({
    name: `61/00/00 past the end — ${key} configured ${value} (${where}) is not honoured and lands at ${effect}`,
    run() {
      const landed = configuredAt(key, value);
      assert.notEqual(landed, value);
      assert.equal(landed, effect);
      assert.ok(landed >= floor && landed <= ceiling, `${landed} is no lower than ${floor} and no higher than ${ceiling}`);
    },
  })),

  // Scenario Outline: a setting that is not a whole positive number is not honoured
  // either — and it lands on the DEFAULT that knob has always had, not on its floor.
  ...[
    [REVIEW, 2.5, "not a whole number", 1],
    [REVIEW, "three", "not a number at all", 1],
    [NO_PROGRESS, -1, "not a positive number", 2],
    [NO_PROGRESS, [4], "not a number at all", 2],
  ].map(([key, value, why, effect]) => ({
    name: `61/00/00 malformed — ${key} configured ${JSON.stringify(value)} (${why}) falls back to ${effect}`,
    run() {
      const landed = configuredAt(key, value);
      assert.notEqual(landed, value);
      assert.equal(landed, effect);
      assert.equal(landed, RANGES[key].fallback, "the default that knob has always had");
    },
  })),

  // Scenario Outline: a knob nobody configured keeps the default it has always had.
  ...[[REVIEW, 1], [NO_PROGRESS, 2]].map(([key, fallback]) => ({
    name: `61/00/00 unconfigured — ${key} keeps its default of ${fallback}, which is inside its range`,
    run() {
      assert.equal(valueInEffect(key, { config: {} }), fallback);
      assert.ok(fallback >= RANGES[key].floor && fallback <= RANGES[key].ceiling);
    },
  })),

  {
    name: "61/00/00 a value above the ceiling comes back to the CEILING rather than to the default",
    run() {
      for (const [key, range] of Object.entries(RANGES)) {
        const landed = configuredAt(key, range.ceiling + 1);
        assert.equal(landed, range.ceiling, `${key}: above the ceiling lands on the ceiling`);
        assert.notEqual(landed, range.fallback, `${key}: and not on the default`);
      }
      // …and the two landings are genuinely different places, or the rows above
      // would pass over a knob whose ceiling happened to be its default.
      assert.notEqual(RANGES[REVIEW].ceiling, RANGES[REVIEW].fallback);
      assert.notEqual(RANGES[NO_PROGRESS].ceiling, RANGES[NO_PROGRESS].fallback);
    },
  },
  {
    name: "61/00/00 the two steppable knobs do not share one range — both configured at 4",
    run() {
      assert.equal(configuredAt(NO_PROGRESS, 4), 4, "the knob whose ceiling is 4 is in effect at 4");
      assert.equal(configuredAt(REVIEW, 4), 3, "the knob whose ceiling is 3 is in effect at 3");
    },
  },
  {
    name: "61/00/00 a ceiling bounds a knob without raising it — a value below the ceiling is kept",
    run() {
      assert.equal(configuredAt(NO_PROGRESS, 3), 3);
      assert.notEqual(configuredAt(NO_PROGRESS, 3), MAX_BUILD_NO_PROGRESS_ROUNDS);
    },
  },
  {
    name: "61/00/00 the ceiling holds wherever the bounded value is asked for — every no-progress decision is bounded at 4 and none of them sees 99",
    run() {
      const workspace = workspaceFor(NO_PROGRESS, 99);
      const policy = progressPolicyFromConfig(workspace);
      assert.equal(policy.maxStalls, 4);

      const sample = (at) => progressSample({ at, runId: "run-1", filesTouched: ["a.mjs"], linesChanged: 7, commitsMade: 0, failingScenarios: 3 });
      const stalled = ["10:00", "10:01", "10:02", "10:03", "10:04"].map((minute) => sample(`2026-08-30T${minute}:00.000Z`));
      const evaluated = evaluateProgressPolicy(stalled, { maxStalls: 99, maxResets: 2 });
      assert.notEqual(evaluated.action, "continue", "with the ceiling applied, four stalls are already past the bound");
      assert.equal(evaluated.stalls, 4);

      const decided = decideBuildProgress([5, 5, 5, 5, 5], { maxStalls: 99 });
      assert.equal(decided.action, "halt");
      assert.equal(decided.stop, "no-progress");
      assert.equal(decided.noProgressRounds, 4);

      for (const decision of [policy, evaluated, decided]) {
        assert.ok(!Object.values(decision).includes(99), `none of them sees 99: ${JSON.stringify(decision)}`);
      }
    },
  },
  {
    name: "61/00/00 the key that is not a single bound is given NO range here, and none is invented so that it has one",
    run() {
      assert.ok(!LOOP_BOUND_CONFIG_KEYS.includes(CONFLATED), "no config-shaped resolver declares it");
      assert.ok(!LOOP_BOUND_VALUE_KEYS.includes(CONFLATED), "and no value-shaped one does either");
      const probed = rangeProbe(CONFLATED, 4);
      assert.equal(probed.code, NO_DECLARED_RANGE);
      assert.equal(probed.inEffect, null, "no floor and no ceiling are declared for it, so there is nothing to answer with");
      assert.equal(probed.admissible, false);
    },
  },

  // ── task 01 · a key that is two bounds is refused as a step ────────────────
  // Scenario Outline: what a one-notch step on each admitted key is answered with.
  ...[
    [REVIEW, ["the review-round bound"], "one", false],
    [NO_PROGRESS, ["the no-progress-round bound"], "one", false],
    [CONFLATED, [ATTEMPT_BOUND, DRIVE_BOUND], "two", true],
  ].map(([key, bounds, count, refused]) => ({
    name: `61/00/01 a one-notch step on ${key} (${count} bound${count === "one" ? "" : "s"}) is ${refused ? "" : "not "}refused as a compound step`,
    run() {
      const refusal = compoundStepRefusal({ key, bounds });
      if (!refused) {
        assert.equal(refusal, null, "a single-bound key earns no compound refusal");
        return;
      }
      assert.equal(refusal?.code, STEP_WOULD_BE_COMPOUND);
    },
  })),
  {
    name: "61/00/01 the refusal is reported by its own name, is not a value that fell outside a range, and names the bounds the one write would have moved",
    run() {
      const refusal = compoundStepRefusal({ key: CONFLATED, bounds: [ATTEMPT_BOUND, DRIVE_BOUND] });
      assert.equal(refusal.code, "step-would-be-compound");
      assert.equal(refusal.code, STEP_WOULD_BE_COMPOUND);
      assert.notEqual(refusal.code, OUTSIDE_DECLARED_RANGE);
      assert.deepEqual(refusal.bounds, [ATTEMPT_BOUND, DRIVE_BOUND]);
      // …and it carries nothing range-shaped to be mistaken for one: no proposed
      // value, no value in effect, no floor and no ceiling.
      assert.deepEqual(Object.keys(refusal).sort(), ["bounds", "code", "key"]);
    },
  },
  {
    name: "61/00/01 the refusal is computed from the COUNT of bounds, not from the key's name — the same key resolving one bound is not refused",
    async run() {
      assert.equal(compoundStepRefusal({ key: CONFLATED, bounds: [ATTEMPT_BOUND] }), null);
      assert.equal(compoundStepRefusal({ key: CONFLATED, bounds: [] }), null);
      // And nothing has to be edited anywhere for the refusal to stop applying:
      // the production leaf holds no fact about the key's name, so there is no
      // record of it to remember to delete on the day it means one thing.
      const source = await readFile(path.join(root, "packages/contracts/src/loop-bounds.mjs"), "utf8");
      // 229/ADR-007 §2 re-pin: the key moved into `work.loop.*`, whose one reader is this leaf (FF-6901), so the leaf now
      // spells it ONCE, in the raw accessor the four resolution sites read through. It still holds no fact about the key in
      // the step machinery: the refusal above is computed from the bounds' count, and no resolver map carries the key.
      const spelled = stripComments(source).split("\n").filter((line) => /maxAttempts/u.test(line));
      assert.equal(spelled.length, 1, `the leaf spells the key once: ${spelled.join(" | ")}`);
      assert.match(spelled[0], /^export const maxAttemptsFromConfig = \(config\) => loopConfig\(\{ config \}\)\?\.maxAttempts;$/u);
      assert.ok(!Object.hasOwn(loopBoundsModule.LOOP_BOUND_VALUE_RESOLVERS, "work.loop.maxAttempts"), "…and neither resolver map carries it");
    },
  },
  {
    name: "61/00/01 any key this machinery has never been told about that resolves to two bounds earns the same answer, from the same reasoning",
    run() {
      const unheard = compoundStepRefusal({ key: "work.something.nobodyDeclared", bounds: ["a bound", "another bound"] });
      const named = compoundStepRefusal({ key: CONFLATED, bounds: ["a bound", "another bound"] });
      assert.equal(unheard.code, STEP_WOULD_BE_COMPOUND);
      assert.deepEqual({ ...unheard, key: null }, { ...named, key: null }, "the same answer, differing only in the key it names");
    },
  },
  {
    name: "61/00/01 only the number of bounds can lift the refusal — more evidence, a larger budget and a moved configured value change nothing",
    run() {
      const base = { key: CONFLATED, bounds: [ATTEMPT_BOUND, DRIVE_BOUND] };
      const refusal = compoundStepRefusal(base);
      for (const context of [
        { ...base, evidence: 47, rulings: 8 },
        { ...base, budget: 1_000_000 },
        { ...base, configured: 4, proposed: 5 },
        { ...base, evidence: 4096, budget: Number.MAX_SAFE_INTEGER, configured: 99 },
      ]) {
        assert.deepEqual(compoundStepRefusal(context), refusal, "none of these is an input to the refusal");
      }
      assert.equal(compoundStepRefusal({ ...base, bounds: [ATTEMPT_BOUND] }), null, "the refusal lifts only where the key comes to resolve a single bound");
    },
  },
  {
    name: "61/00/01 the key stays proposable — the declared tunable set still names it, and this task removes nothing from that set",
    async run() {
      const record = await readFile(path.join(root, "packages", "acd", "assets", "controls", "speed-thoroughness-autonomy.md"), "utf8");
      const declared = /^parameter-tuning:\s*\[([^\]]*)\]/mu.exec(record);
      assert.ok(declared != null, "the arbiter record declares a parameter-tuning edge");
      const keys = declared[1].split(",").map((entry) => entry.trim());
      assert.deepEqual(keys, [`config:${REVIEW}`, `config:${NO_PROGRESS}`, `config:${CONFLATED}`]);
      assert.ok(keys.includes(`config:${CONFLATED}`), "what is refused is COMMITTING a step on the key, not proposing one");
    },
  },
  // Scenario Outline: refusing the step changes nothing about what the key does at
  // either door — first the retry-attempt door.
  ...[[99, 99], [4, 4], ["unset", 3]].map(([configured, effect]) => ({
    name: `61/00/01 door — configured ${configured}, how many times a failed run may be retried is ${effect}`,
    run() {
      const config = configured === "unset" ? { work: {} } : { work: { loop: { maxAttempts: configured } } };
      assert.equal(resolveAttemptCeiling(config), effect);
    },
  })),
  // …then the drive-cycle door, through the loop's own read-only probe.
  ...[[99, 99], [4, 4], ["unset", 3]].map(([configured, effect]) => ({
    name: `61/00/01 door — configured ${configured}, how many drive cycles one phase may spend is ${effect}`,
    async run() {
      const fx = await loopFixture();
      try {
        const config = configured === "unset"
          ? { work: { dir: "wiki/work" } }
          : { work: { dir: "wiki/work", loop: { maxAttempts: configured } } };
        const result = await loopCommand.run({ scope: "03" }, { workspace: { ...fx.workspace, config } });
        assert.equal(result.cap, effect);
      } finally {
        await fx.cleanup();
      }
    },
  })),
  {
    name: "61/00/01 a drive ceiling asked for explicitly is still exactly what was asked for — no bound derived from an attempt count has lowered it",
    async run() {
      const fx = await loopFixture({ cap: 3 });
      try {
        const result = await loopCommand.run({ scope: "03", cap: 5 }, fx.ctx);
        assert.equal(result.cap, 5);
        assert.notEqual(result.cap, MAX_BUILD_NO_PROGRESS_ROUNDS, "the clamp landed on the no-progress knob, never on the drive ceiling");
      } finally {
        await fx.cleanup();
      }
    },
  },

  // ── task 02 · admissibility is the resolver's own answer ───────────────────
  // Scenario Outline: a proposed value is admissible exactly when it resolves to
  // itself — the same number admissible for one knob and refused for another.
  ...[
    [REVIEW, 1, true],
    [REVIEW, 3, true],
    [REVIEW, 4, false],
    [REVIEW, 0, false],
    [NO_PROGRESS, 1, true],
    [NO_PROGRESS, 4, true],
    [NO_PROGRESS, 5, false],
    [NO_PROGRESS, 0, false],
    [NO_PROGRESS, 99, false],
  ].map(([key, proposed, admissible]) => ({
    name: `61/00/02 proposal — ${proposed} for ${key} is ${admissible ? "admissible" : "refused"}`,
    run() {
      const probed = rangeProbe(key, proposed);
      assert.equal(probed.admissible, admissible);
      assert.equal(probed.code, admissible ? null : OUTSIDE_DECLARED_RANGE);
    },
  })),
  // Scenario Outline: a one-notch step at the boundary is where the ratchet stops.
  ...[
    [REVIEW, 2, 1, true],
    [REVIEW, 3, 1, false],
    [REVIEW, 3, -1, true],
    [REVIEW, 1, -1, false],
    [NO_PROGRESS, 3, 1, true],
    [NO_PROGRESS, 4, 1, false],
    [NO_PROGRESS, 2, -1, true],
    [NO_PROGRESS, 1, -1, false],
  ].map(([key, current, step, admissible]) => ({
    name: `61/00/02 step — ${key} in effect at ${current}, a step of ${step > 0 ? "+1" : "-1"} is ${admissible ? "admissible" : "refused"}`,
    run() {
      const probed = stepProbe(key, current, step);
      assert.equal(probed.admissible, admissible);
      assert.equal(probed.from, current);
      assert.equal(probed.proposed, current + step);
    },
  })),
  {
    name: "61/00/02 the verdict and the value in effect never disagree — admissible exactly where the resolved value is the proposed one",
    run() {
      for (const key of Object.keys(RANGES)) {
        for (const proposed of [-2, -1, 0, 1, 2, 3, 4, 5, 8, 99, 2.5, "3", null, undefined]) {
          const probed = rangeProbe(key, proposed);
          assert.equal(probed.admissible, probed.inEffect === proposed, `${key} @ ${String(proposed)}: the verdict is the resolver's own answer`);
          assert.equal(probed.code, probed.admissible ? null : OUTSIDE_DECLARED_RANGE);
        }
      }
    },
  },
  {
    name: "61/00/02 every knob that resolves a configured value can also be asked about a proposed one, and nothing else answers",
    run() {
      assert.deepEqual([...LOOP_BOUND_VALUE_KEYS].sort(), [...LOOP_BOUND_CONFIG_KEYS].sort(), "the value-shaped key set equals the config-shaped one, in both directions");
      assert.ok(LOOP_BOUND_VALUE_KEYS.length >= 8, `the map is non-vacuous: ${LOOP_BOUND_VALUE_KEYS.length} knobs`);
      for (const key of LOOP_BOUND_VALUE_KEYS) {
        assert.equal(typeof LOOP_BOUND_VALUE_RESOLVERS[key], "function", `${key} answers`);
        assert.equal(typeof rangeProbe(key, 1).admissible, "boolean", `${key} answers a proposal`);
        assert.equal(typeof LOOP_BOUND_CONFIG_RESOLVERS[key], "function", `${key} has a configured value of its own`);
      }
    },
  },
  {
    name: "61/00/02 a key that declares no range is never answered admissible, and that answer is distinguishable from one refused for falling outside a range",
    run() {
      const silent = rangeProbe(CONFLATED, 4);
      const outside = rangeProbe(REVIEW, 4);
      assert.equal(silent.admissible, false);
      assert.equal(outside.admissible, false);
      assert.equal(silent.code, NO_DECLARED_RANGE);
      assert.equal(outside.code, OUTSIDE_DECLARED_RANGE);
      assert.notEqual(silent.code, outside.code, "silence and out-of-range are different answers");
      assert.equal(silent.inEffect, null, "there is no value to report instead");
      assert.equal(outside.inEffect, 3, "and here there is");
    },
  },
  {
    name: "61/00/02 over a knob with no ceiling the probe admits anything — which is why the range has to come first",
    run() {
      const absurd = 10 ** 12;
      const unbounded = rangeProbe("work.loop.startToCloseMs", absurd);
      assert.equal(unbounded.admissible, true, "an unbounded resolution returns whatever it is handed");
      assert.equal(rangeProbe(REVIEW, absurd).admissible, false, "the same value proposed for a knob that has a ceiling is refused");
      assert.equal(rangeProbe(NO_PROGRESS, absurd).admissible, false);
    },
  },
  {
    name: "61/00/02 a refusal reports the value that would take effect instead, and names the knob the answer came from",
    run() {
      const refused = rangeProbe(NO_PROGRESS, 99);
      assert.equal(refused.key, NO_PROGRESS);
      assert.equal(refused.proposed, 99);
      assert.equal(refused.inEffect, 4);
      assert.equal(refused.inEffect, configuredAt(NO_PROGRESS, 99), "the value reported is the one that would actually take effect");
    },
  },
  {
    name: "61/00/02 a record declaring a wider range does not widen it — there is nothing written down to edit",
    run() {
      const record = Object.freeze({ key: NO_PROGRESS, floor: 1, ceiling: 99, why: "a record that would like a wider range" });
      const withRecord = rangeProbe(record.key, 9);
      const without = rangeProbe(NO_PROGRESS, 9);
      assert.equal(withRecord.admissible, false, "inside the record's declared range and outside the knob's own — the knob wins");
      assert.deepEqual(withRecord, without, "the answer is the same as it is with no such record present");
      assert.equal(rangeProbe.length, 2, "the probe takes a key and a value; there is nowhere to hand it a range");
    },
  },
  {
    name: "61/00/02 a step is taken from the value in effect, never from what the config file says",
    run() {
      const workspace = workspaceFor(NO_PROGRESS, 99);
      assert.equal(valueInEffect(NO_PROGRESS, workspace), 4, "configured above its ceiling, the knob is in effect at the ceiling");
      const up = stepProbeFromConfig(workspace, NO_PROGRESS, 1);
      assert.equal(up.from, 4);
      assert.equal(up.proposed, 5);
      assert.equal(up.admissible, false);
      const down = stepProbeFromConfig(workspace, NO_PROGRESS, -1);
      assert.equal(down.proposed, 3, "one below the ceiling, not one below the configured value");
      assert.notEqual(down.proposed, 98);
      assert.equal(down.admissible, true);
      // …and a key with no declared range has no value in effect to step from.
      const silent = stepProbeFromConfig(workspace, CONFLATED, 1);
      assert.equal(silent.code, NO_DECLARED_RANGE);
      assert.equal(silent.from, null);
      assert.equal(silent.admissible, false);
    },
  },
  {
    name: "61/00/02 asking is a read — the value in effect is unchanged and no configuration is written",
    run() {
      const workspace = workspaceFor(NO_PROGRESS, 3);
      const before = JSON.stringify(workspace);
      const wasInEffect = valueInEffect(NO_PROGRESS, workspace);
      for (const proposed of [0, 1, 2, 3, 4, 5, 99]) {
        assert.equal(typeof rangeProbe(NO_PROGRESS, proposed).admissible, "boolean");
      }
      for (const step of [1, -1]) stepProbeFromConfig(workspace, NO_PROGRESS, step);
      assert.equal(JSON.stringify(workspace), before, "no configuration is written");
      assert.equal(valueInEffect(NO_PROGRESS, workspace), wasInEffect, "the value in effect for that knob is unchanged");
      assert.ok(Object.isFrozen(rangeProbe(NO_PROGRESS, 3)), "and the answer itself is immutable");
    },
  },

  // ── 129/01 task 00 · the concurrency MODE resolves in the bounds' one home ──
  //
  // Traceability: 129/01/tasks/00_the-mode-has-one-home.feature (129/ADR-001 §1; 69/ADR-001's
  // single home; 61/ADR-009 §2's probe). Every scenario and every Examples row is exercised
  // here, against the production leaf. The two record-side scenarios live where each record
  // side already is: the registry loader admitting the key is a grammar row of
  // `work-loops-resolved-ceilings.test.mjs` (the loader's home); a record citing it as a ceiling
  // carrying no string bound is in `loop-record-projection.test.mjs`, beside the projection.
  {
    name: "129/01/00 the mode list and the default are frozen facts",
    run() {
      assert.deepEqual([...LOOP_CONCURRENCY_MODES], ["sequential", "refine_first"]);
      assert.equal(Object.isFrozen(LOOP_CONCURRENCY_MODES), true);
      assert.equal(DEFAULT_LOOP_CONCURRENCY, "sequential");
    },
  },
  // Scenario Outline: the config reader answers the configured mode and sequential for everything else.
  ...[
    ["undefined", undefined, "sequential"],
    ["{}", {}, "sequential"],
    ["{ config: {} }", { config: {} }, "sequential"],
    ["{ config: { work: { loop: null } } }", { config: { work: { loop: null } } }, "sequential"],
    ["{ config: { work: { loop: {} } } }", { config: { work: { loop: {} } } }, "sequential"],
    ["concurrency: \"sequential\"", { config: { work: { loop: { concurrency: "sequential" } } } }, "sequential"],
    ["concurrency: \"refine_first\"", { config: { work: { loop: { concurrency: "refine_first" } } } }, "refine_first"],
    ["concurrency: \"parallel\"", { config: { work: { loop: { concurrency: "parallel" } } } }, "sequential"],
    ["concurrency: 2", { config: { work: { loop: { concurrency: 2 } } } }, "sequential"],
  ].map(([label, workspace, answer]) => ({
    name: `129/01/00 config reader — a workspace of ${label} answers "${answer}"`,
    run() {
      assert.equal(loopConcurrencyFromConfig(workspace), answer);
    },
  })),
  // Scenario Outline: the value resolver answers a member verbatim and the default otherwise —
  // no trim, no case-fold, no coercion, and never a throw.
  ...[
    ["\"sequential\"", "sequential", "sequential"],
    ["\"refine_first\"", "refine_first", "refine_first"],
    ["\"parallel\"", "parallel", "sequential"],
    ["\"REFINE_FIRST\"", "REFINE_FIRST", "sequential"],
    ["\"refine-first\"", "refine-first", "sequential"],
    ["\" refine_first\"", " refine_first", "sequential"],
    ["\"\"", "", "sequential"],
    ["undefined", undefined, "sequential"],
    ["null", null, "sequential"],
    ["1", 1, "sequential"],
    ["true", true, "sequential"],
    ["[\"refine_first\"]", ["refine_first"], "sequential"],
    ["{ }", {}, "sequential"],
  ].map(([label, value, answer]) => ({
    name: `129/01/00 value resolver — ${label} answers "${answer}" and does not throw`,
    run() {
      assert.doesNotThrow(() => resolveLoopConcurrency(value));
      assert.equal(resolveLoopConcurrency(value), answer);
    },
  })),
  {
    name: "129/01/00 the key is a member of BOTH resolver maps and of both key lists — the ninth, after the eight deadlines and caps (129/07's three follow it)",
    run() {
      assert.equal(LOOP_BOUND_VALUE_RESOLVERS["work.loop.concurrency"], resolveLoopConcurrency);
      assert.equal(LOOP_BOUND_CONFIG_RESOLVERS["work.loop.concurrency"], loopConcurrencyFromConfig);
      assert.deepEqual([...LOOP_BOUND_VALUE_KEYS].sort(), [...LOOP_BOUND_CONFIG_KEYS].sort());
      // 147/00 added repair, 154 the default runtime, 156 phase runtimes, and 215 the auto-approve opt-in.
      assert.equal(LOOP_BOUND_VALUE_KEYS.length, 17);
      assert.equal(LOOP_BOUND_CONFIG_KEYS.length, 17);
      // THE NINTH: the eight keys 69 and 61 declared keep their order in both lists, the mode
      // follows them, and 129/07's three follow the mode.
      assert.equal(LOOP_BOUND_CONFIG_KEYS[8], "work.loop.concurrency");
      assert.equal(LOOP_BOUND_VALUE_KEYS[8], "work.loop.concurrency");
      assert.deepEqual(LOOP_BOUND_CONFIG_KEYS.slice(0, 8), Object.keys(defaults).map((field) => `work.loop.${field}`), "the eight before it are the deadline policy's, in its order");
      assert.equal(resolvesLoopBoundConfigKey("work.loop.concurrency"), true);
    },
  },
  // ── 129/07 task 00 — the three self-contained keys ───────────────────────────
  {
    name: "129/07 task00 both maps retain the three ordered mode keys alongside later phase policy keys",
    run() {
      const three = ["work.loop.dispatch.concurrency", "work.loop.agents.refine.mode", "work.loop.agents.build.mode"];
      // 143/01 appended a thirteenth, `work.loop.refine`, after the three; 147/00 a fourteenth, `work.loop.repair`;
      // 215 the seventeenth, `work.loop.autoApprove`.
      assert.equal(LOOP_BOUND_CONFIG_KEYS.length, 17);
      assert.equal(LOOP_BOUND_VALUE_KEYS.length, 17);
      assert.deepEqual([...LOOP_BOUND_VALUE_KEYS].sort(), [...LOOP_BOUND_CONFIG_KEYS].sort());
      assert.deepEqual(LOOP_BOUND_CONFIG_KEYS.slice(9, 12), three, "indices 9–11 are the three, in order");
      assert.deepEqual(LOOP_BOUND_VALUE_KEYS.slice(9, 12), three, "…in both lists");
      assert.deepEqual(LOOP_BOUND_CONFIG_KEYS.slice(0, 9), [...Object.keys(defaults).map((field) => `work.loop.${field}`), "work.loop.concurrency"], "indices 0–8 are unchanged");
      for (const key of three) assert.equal(resolvesLoopBoundConfigKey(key), true, `${key} resolves`);
      assert.equal(LOOP_BOUND_VALUE_RESOLVERS["work.loop.dispatch.concurrency"], resolveLoopDispatchConcurrency);
      assert.equal(LOOP_BOUND_CONFIG_RESOLVERS["work.loop.dispatch.concurrency"], loopDispatchConcurrencyFromConfig);
      assert.equal(LOOP_BOUND_VALUE_RESOLVERS["work.loop.agents.refine.mode"], resolveLoopAgentMode);
      assert.equal(LOOP_BOUND_VALUE_RESOLVERS["work.loop.agents.build.mode"], resolveLoopAgentMode);
      assert.equal(LOOP_BOUND_CONFIG_RESOLVERS["work.loop.agents.refine.mode"], loopAgentRefineModeFromConfig);
      assert.equal(LOOP_BOUND_CONFIG_RESOLVERS["work.loop.agents.build.mode"], loopAgentBuildModeFromConfig);
      assert.deepEqual([...LOOP_AGENT_MODES], ["solo", "orchestrated"]);
    },
  },
  ...[
    ["resolveLoopDispatchConcurrency", 2, 2],
    ["resolveLoopDispatchConcurrency", 1, 1],
    ["resolveLoopDispatchConcurrency", 0, null],
    ["resolveLoopDispatchConcurrency", -1, null],
    ["resolveLoopDispatchConcurrency", 2.5, null],
    ["resolveLoopDispatchConcurrency", "2", null],
    ["resolveLoopDispatchConcurrency", undefined, null],
    ["resolveLoopDispatchConcurrency", null, null],
    ["resolveLoopAgentMode", "solo", "solo"],
    ["resolveLoopAgentMode", "orchestrated", "orchestrated"],
    ["resolveLoopAgentMode", "Solo", null],
    ["resolveLoopAgentMode", " solo", null],
    ["resolveLoopAgentMode", "inline", null],
    ["resolveLoopAgentMode", 1, null],
    ["resolveLoopAgentMode", undefined, null],
  ].map(([resolver, value, answer]) => ({
    name: `129/07 task00 value resolver — ${resolver}(${JSON.stringify(value)}) answers ${JSON.stringify(answer)} verbatim-or-null and does not throw`,
    run() {
      const resolve = { resolveLoopDispatchConcurrency, resolveLoopAgentMode }[resolver];
      assert.doesNotThrow(() => resolve(value));
      assert.equal(resolve(value), answer);
    },
  })),
  ...[
    ["loopDispatchConcurrencyFromConfig", { dispatch: { concurrency: 2 } }, 2],
    ["loopDispatchConcurrencyFromConfig", { dispatch: { concurrency: 0 } }, null],
    ["loopDispatchConcurrencyFromConfig", { dispatch: {} }, null],
    ["loopDispatchConcurrencyFromConfig", {}, null],
    ["loopDispatchConcurrencyFromConfig", undefined, null],
    ["loopAgentRefineModeFromConfig", { agents: { refine: { mode: "solo" } } }, "solo"],
    ["loopAgentRefineModeFromConfig", { agents: { build: { mode: "solo" } } }, null],
    ["loopAgentBuildModeFromConfig", { agents: { build: { mode: "orchestrated" } } }, "orchestrated"],
    ["loopAgentBuildModeFromConfig", { agents: { refine: { mode: "orchestrated" } } }, null],
    ["loopAgentBuildModeFromConfig", { agents: { build: { mode: "SOLO" } } }, null],
    ["loopAgentBuildModeFromConfig", { agents: "solo" }, null],
  ].map(([resolver, loop, answer]) => ({
    name: `129/07 task00 config resolver — ${resolver} over work.loop ${JSON.stringify(loop)} answers ${JSON.stringify(answer)}`,
    run() {
      const resolve = { loopDispatchConcurrencyFromConfig, loopAgentRefineModeFromConfig, loopAgentBuildModeFromConfig }[resolver];
      const workspace = loop === undefined ? { config: { work: {} } } : { config: { work: { loop } } };
      assert.equal(resolve(workspace), answer);
      assert.equal(LOOP_BOUND_CONFIG_RESOLVERS[{
        loopDispatchConcurrencyFromConfig: "work.loop.dispatch.concurrency",
        loopAgentRefineModeFromConfig: "work.loop.agents.refine.mode",
        loopAgentBuildModeFromConfig: "work.loop.agents.build.mode",
      }[resolver]](workspace), answer, "the map answers the same");
    },
  })),
  {
    name: "129/07 task00 loopAgentModeFromConfig(workspace, phase) answers the phase's key, and null for a phase that resolves no mode",
    run() {
      const workspace = { config: { work: { loop: { agents: { refine: { mode: "solo" }, build: { mode: "orchestrated" } } } } } };
      assert.equal(loopAgentModeFromConfig(workspace, "refine"), "solo");
      assert.equal(loopAgentModeFromConfig(workspace, "build"), "orchestrated");
      assert.equal(loopAgentModeFromConfig(workspace, "verify"), null, "verify resolves no mode");
      assert.deepEqual(Object.keys(LOOP_AGENT_MODE_RESOLVERS), ["refine", "build"]);
    },
  },
  // ── 155/00 — the chain and its default have one home ────────────────────────
  //
  // `155_story_one-agent-mode-setting/tasks/00_the-loop-falls-back-to-the-workspace-mode.feature`,
  // superseding 140/01's LOOP_AGENT_MODE_DEFAULTS. The bounds home answers the loop key alone; the
  // fallback to work.agents.mode and then to solo is agent-mode.mjs's. The per-key resolvers keep
  // answering null for unset, so the range probe and the tuner still step from null.
  {
    name: "155/00 the chain and its default have one home — agent-mode.mjs, over the bounds home's loop key",
    run() {
      assert.equal(AGENT_MODE_DEFAULT, "solo");
      assert.ok(LOOP_AGENT_MODES.includes(AGENT_MODE_DEFAULT), "the default is a member of LOOP_AGENT_MODES");
      assert.equal(Object.hasOwn(loopBoundsModule, "LOOP_AGENT_MODE_DEFAULTS"), false, "the bounds home exports no per-phase default");
      const ws = (work) => ({ config: { work } });
      const unset = ws({});
      assert.equal(agentModeFromConfig(unset), "solo", "unset → the default");
      assert.equal(agentModeFromConfig(ws({ agents: { mode: "orchestrated" } })), "orchestrated");
      assert.equal(agentModeFromConfig(ws({ agents: { mode: "solo" } })), "solo");
      assert.equal(agentModeFromConfig(ws({ agents: { mode: "Orchestrated" } })), "solo", "a non-member answers the default");
      assert.equal(agentModeFromConfig(undefined), "solo", "no workspace answers the default");
      const loopSet = ws({ agents: { mode: "solo" }, loop: { agents: { refine: { mode: "orchestrated" }, build: { mode: "orchestrated" } } } });
      assert.equal(loopAgentModeFromConfig(loopSet, "refine"), "orchestrated", "a set loop key answers its value");
      assert.equal(loopAgentModeFromConfig(loopSet, "build"), "orchestrated");
      assert.equal(loopAgentModeFromConfig(unset, "refine"), null, "an unset loop key answers null — no default here");
      assert.equal(loopAgentModeFromConfig(ws({ agents: { mode: "orchestrated" } }), "build"), null, "the bounds home never reads the workspace key");
      assert.equal(loopAgentModeFromConfig(ws({ loop: { agents: { build: { mode: "Solo" } } } }), "build"), null, "a non-member is unset");
      assert.equal(loopAgentModeFromConfig(loopSet, "verify"), null, "verify resolves no mode");
      for (const phase of ["refine", "build"]) {
        assert.equal(sessionAgentMode(loopSet, phase), "orchestrated", `${phase}: the loop key wins`);
        assert.equal(sessionAgentMode(ws({ agents: { mode: "orchestrated" } }), phase), "orchestrated", `${phase}: else work.agents.mode`);
        assert.equal(sessionAgentMode(unset, phase), "solo", `${phase}: else the default`);
        assert.equal(sessionAgentMode(ws({ agents: { mode: "orchestrated" }, loop: { agents: { [phase]: { mode: "Solo" } } } }), phase), "orchestrated", `${phase}: a misspelt loop key falls through`);
      }
      assert.equal(sessionAgentMode(ws({ agents: { mode: "orchestrated" } }), "verify"), null, "verify resolves no mode");
      assert.equal(resolveLoopAgentMode(undefined), null, "the value resolver still answers null for unset");
      assert.equal(loopAgentRefineModeFromConfig(unset), null, "…and so do the per-key config resolvers");
      assert.equal(loopAgentBuildModeFromConfig(unset), null);
      assert.equal(LOOP_BOUND_CONFIG_RESOLVERS["work.loop.agents.refine.mode"](unset), null, "the registry map answers null too");
    },
  },
  {
    name: "155/00 the bounds home and the drive spell no default of their own — neither reads work.agents.mode",
    async run() {
      for (const file of ["packages/contracts/src/loop-bounds.mjs", "packages/work-loop/src/commands/drive.mjs"]) {
        const code = stripComments(await readFile(new URL(`../../${file}`, import.meta.url), "utf8"));
        assert.doesNotMatch(code, /agents\??\.mode\b/u, `${file}: work.agents.mode is not read`);
        assert.doesNotMatch(code, /work\??\.agents\??\.mode/u, `${file}: nor spelled as a key`);
      }
    },
  },
  ...[
    ["work.loop.dispatch.concurrency", 1, true, null],
    ["work.loop.dispatch.concurrency", 3, true, null],
    ["work.loop.dispatch.concurrency", 0, false, OUTSIDE_DECLARED_RANGE],
    ["work.loop.dispatch.concurrency", "3", false, OUTSIDE_DECLARED_RANGE],
    ["work.loop.agents.refine.mode", "solo", true, null],
    ["work.loop.agents.refine.mode", "orchestrated", true, null],
    ["work.loop.agents.refine.mode", "parallel", false, OUTSIDE_DECLARED_RANGE],
    ["work.loop.agents.build.mode", "solo", true, null],
    ["work.loop.agents.build.mode", 1, false, OUTSIDE_DECLARED_RANGE],
  ].map(([key, proposed, admissible, code]) => ({
    name: `129/07 task00 range probe — ${JSON.stringify(proposed)} for ${key} is ${admissible ? "admissible" : "refused"}`,
    run() {
      const probed = rangeProbe(key, proposed);
      assert.equal(probed.admissible, admissible);
      assert.equal(probed.code, code);
      assert.equal(probed.key, key);
    },
  })),
  {
    name: "129/07 task00 the deadline policy is untouched and the home reads no workspace twin",
    async run() {
      const workspace = { config: { work: { loop: { dispatch: { concurrency: 1 }, agents: { refine: { mode: "solo" } } } } } };
      assert.deepEqual(Object.keys(loopBoundsFromConfig(workspace)), Object.keys(defaults), "the eight of HEAD, no more");
      const home = stripComments(await readFile(new URL("../../packages/contracts/src/loop-bounds.mjs", import.meta.url), "utf8"));
      assert.doesNotMatch(home, /work\??\.dispatch\??\.concurrency/u, "the pool bound is not read here");
      assert.doesNotMatch(home, /agents\??\.mode\b/u, "work.agents.mode is not read here");
      assert.doesNotMatch(home, /work\??\.agents\b/u, "work.agents is not read here");
      assert.match(home, /loopConfig\(workspace\)\?\.dispatch\?\.concurrency/u, "the home's own read is the loop key's");
    },
  },
  // Scenario Outline: the range probe admits exactly the two modes — through the resolver
  // alone (`resolve(p) === p`), with no table anywhere to widen.
  ...[
    ["\"sequential\"", "sequential", true, null, "sequential"],
    ["\"refine_first\"", "refine_first", true, null, "refine_first"],
    ["\"parallel\"", "parallel", false, OUTSIDE_DECLARED_RANGE, "sequential"],
    ["\"Sequential\"", "Sequential", false, OUTSIDE_DECLARED_RANGE, "sequential"],
    ["3", 3, false, OUTSIDE_DECLARED_RANGE, "sequential"],
    ["undefined", undefined, false, OUTSIDE_DECLARED_RANGE, "sequential"],
    ["null", null, false, OUTSIDE_DECLARED_RANGE, "sequential"],
  ].map(([label, proposed, admissible, code, inEffect]) => ({
    name: `129/01/00 range probe — ${label} for work.loop.concurrency is ${admissible ? "admissible" : "refused"} (in effect "${inEffect}")`,
    run() {
      const probed = rangeProbe("work.loop.concurrency", proposed);
      assert.equal(probed.admissible, admissible);
      assert.equal(probed.code, code);
      assert.equal(probed.inEffect, inEffect);
      assert.equal(probed.key, "work.loop.concurrency");
      assert.equal(probed.admissible, probed.inEffect === proposed, "the verdict is the resolver's own answer");
    },
  })),
  // Scenario Outline: no one-notch step on the mode is admissible, from either mode in either
  // direction. `from + step` on a string is a string the resolver does not know, so the SAME
  // arithmetic that bounds a number refuses the mode — nothing is special-cased for it.
  ...[
    ["sequential", 1],
    ["sequential", -1],
    ["refine_first", 1],
    ["refine_first", -1],
  ].map(([from, step]) => ({
    name: `129/01/00 step probe — from "${from}" a step of ${step > 0 ? "+1" : "-1"} on work.loop.concurrency is refused`,
    run() {
      const probed = stepProbe("work.loop.concurrency", from, step);
      assert.equal(probed.admissible, false);
      assert.equal(probed.code, OUTSIDE_DECLARED_RANGE);
      assert.equal(probed.inEffect, "sequential");
      assert.equal(probed.from, from);
      assert.equal(probed.step, step);
    },
  })),
  {
    name: "129/01/00 a step taken from the configured mode is refused the same way",
    run() {
      const workspace = { config: { work: { loop: { concurrency: "refine_first" } } } };
      const probed = stepProbeFromConfig(workspace, "work.loop.concurrency", 1);
      assert.equal(probed.admissible, false);
      assert.equal(probed.code, OUTSIDE_DECLARED_RANGE);
      assert.equal(probed.from, "refine_first");
      assert.equal(probed.step, 1);
    },
  },
  {
    name: "129/01/00 the deadline policy gains no mode — loopBoundsFromConfig is eight keys, with or without the key configured",
    run() {
      const configured = loopBoundsFromConfig({ config: { work: { loop: { concurrency: "refine_first" } } } });
      assert.deepEqual(Object.keys(configured), [
        "startToCloseMs", "heartbeatMs", "scheduleToStartMs", "scheduleToCloseMs",
        "startupGraceMs", "reviewRounds", "buildNoProgressRounds", "progressMaxResets",
      ]);
      assert.equal(Object.keys(configured).includes("concurrency"), false);
      assert.deepEqual(configured, loopBoundsFromConfig({ config: {} }), "byte-identical to a workspace with no work.loop block");
      assert.deepEqual(configured, defaults);
    },
  },
];

// ── 143/01 task 00 — the refine scope resolves verbatim or to the default ─────────────────────
loopBoundsTests.push(
  ...[
    [undefined, "per-story"],
    ["per-story", "per-story"],
    ["whole-item", "whole-item"],
    ["Whole-Item", "per-story"],
    // 2026-11-29 — `whole_item` is the member's alias (it matches `refine_first`), so it answers the member.
    ["whole_item", "whole-item"],
    ["Whole_Item", "per-story"],
    [true, "per-story"],
  ].map(([configured, resolved]) => ({
    name: `143/01 task00 work.loop.refine ${configured === undefined ? "unset" : JSON.stringify(configured)} → ${resolved}`,
    run() {
      const workspace = { config: { work: configured === undefined ? {} : { loop: { refine: configured } } } };
      assert.doesNotThrow(() => loopRefineFromConfig(workspace));
      assert.equal(loopRefineFromConfig(workspace), resolved);
      assert.equal(resolveLoopRefine(configured), resolved);
    },
  })),
  {
    name: "143/01 task00 the refine scope remains in both resolver maps before repair and runtime settings",
    run() {
      assert.equal(LOOP_BOUND_CONFIG_RESOLVERS["work.loop.refine"], loopRefineFromConfig);
      assert.equal(LOOP_BOUND_VALUE_RESOLVERS["work.loop.refine"], resolveLoopRefine);
      // The original refine/repair positions remain; 156 adds the phase map before the default runtime,
      // and 215 appends the auto-approve opt-in after it.
      assert.equal(LOOP_BOUND_CONFIG_KEYS.at(-5), "work.loop.refine");
      assert.equal(LOOP_BOUND_VALUE_KEYS.at(-5), "work.loop.refine");
      assert.equal(LOOP_BOUND_CONFIG_KEYS.at(-4), "work.loop.repair");
      assert.equal(LOOP_BOUND_VALUE_KEYS.at(-4), "work.loop.repair");
      assert.equal(LOOP_BOUND_CONFIG_KEYS.at(-3), "work.loop.runtimes");
      assert.equal(LOOP_BOUND_VALUE_KEYS.at(-3), "work.loop.runtimes");
      assert.equal(LOOP_BOUND_CONFIG_KEYS.at(-2), "work.loop.runtime");
      assert.equal(LOOP_BOUND_VALUE_KEYS.at(-2), "work.loop.runtime");
      assert.equal(LOOP_BOUND_CONFIG_KEYS.at(-1), "work.loop.autoApprove");
      assert.equal(LOOP_BOUND_VALUE_KEYS.at(-1), "work.loop.autoApprove");
      assert.deepEqual([...LOOP_REFINE_MODES], ["per-story", "whole-item"]);
      assert.equal(Object.isFrozen(LOOP_REFINE_MODES), true);
    },
  },
);

// ── story 215, task 00 — the auto-approve opt-in is a per-person `work.loop` key ──────────────────
// (00_the-opt-in-is-a-per-person-key.feature). Resolution is asked through the real `loadWorkspace`
// over a real git checkout, so the project file's copy is dropped and a lane's worktree reaches the
// main checkout's local file exactly as a loop lane does; the launch refusal through the real loop body.
const loadWorkspace215 = _aofWorkspace.work.loadWorkspace;
const runLoopBody215 = _aofApplication.loop.commandTools.loop.runLoopBody;
const FULL_OPT_IN = { trust: true, mcpServers: { enable: ["aspire"], decline: ["portal-api"] } };

export const MALFORMED_AUTO_APPROVE = Object.freeze([
  [true, "work.loop.autoApprove"],
  [{ trust: "yes" }, "work.loop.autoApprove.trust"],
  [{ mcpServers: { enable: ["aspire"] } }, "work.loop.autoApprove.trust"],
  [{ trust: true, mcpServers: { enable: "aspire" } }, "work.loop.autoApprove.mcpServers.enable"],
  [{ trust: true, mcpServers: { enable: ["aspire"], decline: ["aspire"] } }, "work.loop.autoApprove.mcpServers"],
]);

async function withAutoApprovePortal(options, body) {
  const p = await autoApprovePortal(options);
  try {
    await body(p);
  } finally {
    await p.cleanup();
  }
}

export const autoApproveKeyTests = [
  {
    name: "215 task00 E11 — a teammate's clone carries no opt-in",
    run: () => withAutoApprovePortal({}, async (p) => {
      assert.equal(loopAutoApproveFromConfig(await loadWorkspace215(p.root)), AUTO_APPROVE_OFF);
      assert.equal(resolveLoopAutoApprove(undefined).trust, false, "it answers off");
    }),
  },
  {
    name: "215 task00 E12 — a committed opt-in is not honoured",
    run: () => withAutoApprovePortal({}, async (p) => {
      await writeFile(p.projectConfigPath, JSON.stringify({ work: { dir: "wiki/work", loop: { autoApprove: { trust: true } } } }, null, 2));
      const workspace = await loadWorkspace215(p.root);
      assert.equal(workspace.config.work.loop?.autoApprove, undefined, "the project file's copy is never loaded");
      assert.equal(loopAutoApproveFromConfig(workspace), AUTO_APPROVE_OFF, "it answers off");
    }),
  },
  ...[
    ["<portal>", (p) => p.root],
    ["<portal>/.aof/mesh/dispatch-worktrees/dispatch-14-04", (p) => p.worktree],
  ].map(([label, cwdOf]) => ({
    name: `215 task00 outline — the local file's opt-in is honoured from the main checkout and from a lane's worktree [${label}]`,
    run: () => withAutoApprovePortal({ lane: true, local: { work: { loop: { autoApprove: FULL_OPT_IN } } } }, async (p) => {
      const resolved = loopAutoApproveFromConfig(await loadWorkspace215(cwdOf(p)));
      assert.deepEqual({ ...resolved, enable: [...resolved.enable], decline: [...resolved.decline] }, { trust: true, enable: ["aspire"], decline: ["portal-api"] });
      assert.equal(Object.isFrozen(resolved), true);
    }),
  })),
  ...MALFORMED_AUTO_APPROVE.map(([value, at]) => ({
    name: `215 task00 outline — a malformed opt-in refuses the loop's launch by name [${JSON.stringify(value)} → ${at}]`,
    run: () => withAutoApprovePortal({ local: { work: { loop: { autoApprove: value } } } }, async (p) => {
      const workspace = await loadWorkspace215(p.root);
      assert.equal(loopAutoApproveFromConfig(workspace), null, "it resolves to nothing");
      let spawned = 0;
      await assert.rejects(
        runLoopBody215({ scope: "14" }, { workspace, agentSessionDriverOptions: { ptySpawn: async () => { spawned += 1; throw new Error("no lane opens"); } } }),
        (error) => error.code === "loop-bound-unresolved" && /work\.loop\.autoApprove/u.test(error.message) && error.detail?.field === "work.loop.autoApprove",
      );
      assert.equal(spawned, 0, "refused before any lane opens");
      await rm(p.localPath, { force: true });
    }),
  })),
];
