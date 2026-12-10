import { defaultApplication as _aofApplication } from "aof/default-application";
// Traceability: 69/00/tasks/03_the-cap-binds-the-loop.feature (authoritative
// amended contract supplied from the orchestrator's main checkout).
import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { PassThrough } from "node:stream";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { MAX_REVIEW_ROUNDS, reviewRoundsFromConfig } from "@aof/contracts/loop-bounds";
import {
  REVIEW_BLOCKER_CLASSES,
  decideReviewGate,
  isReviewBlockerClaim,
  reviewBlockerClaim,
} from "../../packages/work-loop/src/engine.mjs";
const loopCommand = _aofApplication.getCommand("work:loop");
const runLoopBody = _aofApplication.loop.commandTools.loop.runLoopBody;
import { completingDriver, loopFixture } from "./loop-command-probe.test.mjs";
import { functionBody } from "../support/source-slice.mjs";
import {
  STORY as CR_STORY, addStory, blocker as crBlocker, codeReviewFixture, codeReviewRegistry, important as crImportant, nit as crNit,
  recordReview, runLoop as runCodeReviewLoop, setStoryStatus as setCrStoryStatus, statusAt, storyRuns, storyStatus,
} from "../support/loop/code-review-fixture.mjs";
const aofInvoke = _aofApplication.invoke;
const resolveCrItem = (fx, ref) => _aofApplication.work.commandTools.resolve.resolveItemExact({ workspace: fx.workspace }, ref);
const startCrRun = _aofApplication.execution.runs.startRun;
const completeCrRun = _aofApplication.execution.runs.completeRun;
const settleCrStoryCycle = _aofApplication.loop.cycle.settleStoryCycle;
const CR_NOW = "2026-12-07T06:00:00.000Z";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

// THE SIX BOUNDS THE SHELL RESOLVES THROUGH loop-bounds, asserted as MEMBERSHIP of its one import
// from that module rather than as the literal spelling of the import statement (129/04: the shell
// also imports the concurrency MODE and the two child-deadline bounds from the same home, and a pin
// on the exact six-name statement would red on the seventh name without protecting anything more).
const LOOP_BOUND_IMPORTS = Object.freeze(["MAX_REVIEW_ROUNDS", "buildNoProgressRoundsFromConfig", "heartbeatFromConfig", "progressMaxResetsFromConfig", "reviewRoundsFromConfig", "scheduleToCloseFromConfig"]);
function assertLoopBoundsImport(source) {
  const statement = /import \{([^}]+)\} from "@aof\/contracts\/loop-bounds"/u.exec(source);
  assert.ok(statement, "the shell imports its bounds through @aof/contracts/loop-bounds");
  const names = statement[1].split(",").map((name) => name.replace(/\/\/[^\n]*/gu, "").trim()).filter(Boolean);
  for (const name of LOOP_BOUND_IMPORTS) assert.ok(names.includes(name), `${name} is resolved through loop-bounds`);
  assert.equal((source.match(/from "@aof\/contracts\/loop-bounds"/gu) ?? []).length, 1, "one import statement from the bounds home");
}
const plainFinding = (problem = "the locked contract is still red") => ({ path: "tasks/00.feature", problem });
const claimedFinding = (blockerClass, problem = "the blocker remains") => ({
  ...plainFinding(problem),
  blockerClaim: reviewBlockerClaim(blockerClass, problem, { producer: "review" }),
});

function decision({ consumed, cap = 1, findings }) {
  return decideReviewGate({ completedRounds: consumed, cap, findings });
}

const truthRows = [
  [0, null, true],
  [0, "production-defect", true],
  [1, null, false],
  [1, "production-defect", true],
  [1, "guard-protects-nothing", true],
  [1, "locked-contract-violation", true],
  [2, null, false],
  [2, "locked-contract-violation", true],
];

const claimRows = [
  ["an admitted class, declared as a claim", reviewBlockerClaim("production-defect", "production is broken"), true],
  ["a class outside the admitted set", { class: "preference", finding: "rename this" }, false],
  ["a finding record carrying a path and a problem", plainFinding(), false],
  ["reviewer prose naming a class in passing", "this is a production-defect", false],
  ["an empty claim", {}, false],
  ["a malformed claim", { class: "production-defect" }, false],
  ["nothing at all", null, false],
];

export const workLoopProductionReviewBoundTests = [
  {
    name: "69/00 task03 the first findings-bearing gate re-drives without a blocker claim",
    run() {
      const result = decision({ consumed: 0, findings: [plainFinding()] });
      assert.equal(result.admitted, true);
      assert.equal(result.act, "drive");
      assert.equal(result.phase, "continue");
      assert.equal(result.round, 1);
      assert.equal(result.blocker, null);
    },
  },
  {
    name: "69/00 task03 an exhausted unclaimed production decision halts with measured rounds and admitting classes",
    run() {
      const result = decision({ consumed: 1, findings: [plainFinding()] });
      assert.equal(result.act, "halt");
      assert.equal(result.stop, "cap-exhausted");
      assert.equal(result.round, 1);
      assert.equal(result.cap, 1);
      assert.deepEqual(result.blockerClasses, REVIEW_BLOCKER_CLASSES);
    },
  },
  {
    name: "69/00 task03 an admitted structured claim re-drives and is carried on the production decision",
    run() {
      const claim = reviewBlockerClaim("production-defect", "the shipped path crashes");
      const result = decision({ consumed: 1, findings: [{ ...plainFinding(), blockerClaim: claim }] });
      assert.equal(result.act, "drive");
      assert.equal(result.round, 2);
      assert.deepEqual(result.blocker, claim);
    },
  },
  {
    name: "69/00 task03 refused findings survive the halt as undiscarded work items",
    run() {
      const findings = [plainFinding("first"), plainFinding("second")];
      const result = decision({ consumed: 1, findings });
      assert.deepEqual(result.findings, findings);
      assert.deepEqual(result.workItems, findings.map((finding) => ({ finding, disposition: "work-item" })));
    },
  },
  ...truthRows.map(([consumed, blockerClass, admitted]) => ({
    name: `69/00 task03 production truth row — consumed ${consumed}, claim ${blockerClass ?? "none"}`,
    run() {
      const findings = [blockerClass === null ? plainFinding() : claimedFinding(blockerClass)];
      const result = decision({ consumed, findings });
      assert.equal(result.admitted === true, admitted);
      assert.equal(result.act, admitted ? "drive" : "halt");
      if (admitted && blockerClass !== null) assert.equal(result.blocker.class, blockerClass);
    },
  })),
  ...claimRows.map(([label, carried, blocker]) => ({
    name: `69/00 task03 claim-classification row — ${label}`,
    run() {
      const finding = plainFinding();
      if (label === "a finding record carrying a path and a problem") {
        finding.blockerClaim = carried;
      } else if (carried !== null) {
        finding.blockerClaim = carried;
      }
      const result = decision({ consumed: 1, findings: [finding] });
      assert.equal(isReviewBlockerClaim(carried), blocker);
      assert.equal(result.admitted === true, blocker);
    },
  })),
  {
    name: "69/00 task03 remaining engine cycles cannot buy an unclaimed review round",
    run() {
      const result = decideReviewGate({
        completedRounds: 1,
        cap: 1,
        findings: [plainFinding()],
        engineCycle: 2,
        engineCap: 9,
      });
      assert.equal(result.stop, "cap-exhausted");
      assert.equal(result.cap, 1);
      assert.notEqual(result.cap, 9);
    },
  },
  {
    name: "69/00 task03 a configured round count changes the production decision",
    run() {
      const configuredCap = reviewRoundsFromConfig({ config: { work: { loop: { reviewRounds: 2 } } } });
      const defaultCap = reviewRoundsFromConfig({ config: {} });
      assert.equal(decision({ consumed: 1, cap: configuredCap, findings: [plainFinding()] }).act, "drive");
      assert.equal(decision({ consumed: 1, cap: defaultCap, findings: [plainFinding()] }).act, "halt");
    },
  },
  {
    name: "69/00 task03 the production command resolves the number from loop-bounds once and declares no literal",
    async run() {
      const source = await readFile(path.join(root, "packages", "work-loop", "src", "commands", "loop.mjs"), "utf8");
      const body = functionBody(source, "async function runLoopBody(");
      assert.ok(body != null, "the production loop body was found");
      assertLoopBoundsImport(source);
      assert.equal((body.match(/reviewRoundsFromConfig\(/gu) ?? []).length, 1);
      assert.doesNotMatch(body, /reviewCap\s*=\s*1\b|DEFAULT_REVIEW_ROUNDS/u);
    },
  },
  {
    name: "69/00 blocker fix the production command resolves heartbeat staleness only through loop-bounds",
    async run() {
      const source = await readFile(path.join(root, "packages", "work-loop", "src", "commands", "loop.mjs"), "utf8");
      assertLoopBoundsImport(source);
      assert.equal((source.match(/heartbeatFromConfig\(/gu) ?? []).length, 2);
      assert.doesNotMatch(source, /heartbeatStaleMs|DEFAULT_HEARTBEAT_STALE_MS/u);
    },
  },
  {
    name: "69/00 task03 the exhausted refusal is reachable from the production loop command",
    async run() {
      const fx = await loopFixture({ cap: 5, reviewRounds: 1 });
      const reports = [];
      try {
        writeFileSync(path.join(fx.storyDir, "tasks", "00_ready.feature"), "Feature: Invalid\n  Scenario: missing lane\n    Given a fixture\n");
        const driver = completingDriver(fx);
        const state = await runLoopBody({ scope: "03" }, {
          ...fx.ctx,
          agentSessionDriverOptions: driver.options,
          report: (line) => { reports.push(line); },
        });
        assert.equal(state.cap, 5, "engine cycles remain available");
        assert.equal(state.act.stop, "cap-exhausted");
        assert.equal(state.act.producer, "review:rounds>=cap");
        assert.equal(state.act.round, 1);
        assert.equal(state.act.cap, 1, "machine state carries the review cap, not the engine cap");
        assert.deepEqual(state.act.findings.map((finding) => finding.problem), state.act.workItems.map((item) => item.finding.problem));
        assert.ok(state.act.workItems.every((item) => item.disposition === "work-item"));
        assert.equal(driver.typed.length, 2, "initial maker drive plus the one declared findings-driven re-drive");
        assert.match(reports.at(-1), /round=1; reviewCap=1/u);
        assert.match(reports.at(-1), /workItems=/u);
      } finally {
        await fx.cleanup();
      }
    },
  },
  {
    name: "69/00 task03 production gate transports valid explicit claims at consumed rounds one and two",
    async run() {
      const fx = await loopFixture({ cap: 6, reviewRounds: 1 });
      try {
        writeFileSync(path.join(fx.storyDir, "tasks", "00_ready.feature"), "Feature: Invalid\n  Scenario: missing lane\n    Given a fixture\n");
        const driver = completingDriver(fx);
        const state = await runLoopBody({
          scope: "03",
          reviewClaims: [
            { ref: "03/01", completedRounds: 1, claims: [
              reviewBlockerClaim("production-defect", "the production path still fails", { producer: "review" }),
              reviewBlockerClaim("guard-protects-nothing", "the regression guard is inert", { producer: "review" }),
            ] },
            { ref: "03/01", completedRounds: 2, claim: reviewBlockerClaim("locked-contract-violation", "the locked scenario is still red", { producer: "review" }) },
          ],
        }, { ...fx.ctx, agentSessionDriverOptions: driver.options, report: () => {} });
        assert.equal(state.act.producer, "review:rounds>=hard-cap");
        assert.equal(state.act.round, 3, "both explicit post-cap claims admitted a production re-drive");
        assert.equal(driver.typed.length, 4, "initial drive, default round, and both claimed rounds ran");
        assert.deepEqual(state.driven.filter((row) => row.phase === "continue").map((row) => row.cycle), [1, 2, 3, 4]);
      } finally {
        await fx.cleanup();
      }
    },
  },
  {
    name: "69/00 task03 malformed and non-claims traverse the production gate but admit no post-cap drive",
    async run() {
      const rows = [
        ["outside class", { class: "preference", finding: "rename it" }],
        ["path/problem finding", plainFinding()],
        ["reviewer prose", "a production-defect is mentioned"],
        ["empty", {}],
        ["malformed", { class: "production-defect" }],
        ["null", null],
      ];
      for (const [label, claim] of rows) {
        const fx = await loopFixture({ cap: 5, reviewRounds: 1 });
        try {
          writeFileSync(path.join(fx.storyDir, "tasks", "00_ready.feature"), "Feature: Invalid\n  Scenario: missing lane\n    Given a fixture\n");
          const driver = completingDriver(fx);
          const state = await runLoopBody({
            scope: "03",
            reviewClaims: [{ ref: "03/01", completedRounds: 1, claim }],
          }, { ...fx.ctx, agentSessionDriverOptions: driver.options, report: () => {} });
          assert.equal(state.act.producer, "review:rounds>=cap", label);
          assert.equal(driver.typed.length, 2, `${label}: no third maker drive`);
          assert.ok(state.act.workItems.length > 0, `${label}: refused findings remain machine-readable`);
        } finally {
          await fx.cleanup();
        }
      }
    },
  },
  {
    name: "69/00 task03 explicit resume enforces reconstructed review admission before spawning a pending fix",
    async run() {
      const fx = await loopFixture({ cap: 5, reviewRounds: 1 });
      try {
        writeFileSync(path.join(fx.storyDir, "tasks", "00_ready.feature"), "Feature: Invalid\n  Scenario: missing lane\n    Given a fixture\n");
        const firstDriver = completingDriver(fx);
        const first = await runLoopBody({ scope: "03" }, { ...fx.ctx, agentSessionDriverOptions: firstDriver.options, report: () => {} });
        assert.equal(first.act.producer, "review:rounds>=cap");

        const resumedDriver = completingDriver(fx);
        const resumed = await runLoopBody({ scope: "03", resume: true }, { ...fx.ctx, agentSessionDriverOptions: resumedDriver.options, report: () => {} });
        assert.equal(resumed.loopRunId, first.loopRunId);
        assert.equal(resumed.act.producer, "review:rounds>=cap");
        assert.equal(resumed.act.round, 1);
        assert.equal(resumedDriver.spawnCalls.length, 0, "the refused pending fix never reaches the session driver");
        assert.ok(resumed.act.findings.length > 0);
        assert.equal(resumed.act.findings.length, resumed.act.workItems.length);
      } finally {
        await fx.cleanup();
      }
    },
  },
  {
    name: "69/00 task03 a non-resume invocation mints a fresh loop id and fresh engine/review budgets",
    async run() {
      const fx = await loopFixture({ cap: 5, reviewRounds: 1 });
      try {
        writeFileSync(path.join(fx.storyDir, "tasks", "00_ready.feature"), "Feature: Invalid\n  Scenario: missing lane\n    Given a fixture\n");
        const firstDriver = completingDriver(fx);
        const first = await runLoopBody({ scope: "03" }, { ...fx.ctx, agentSessionDriverOptions: firstDriver.options, report: () => {} });
        const secondDriver = completingDriver(fx);
        const second = await runLoopBody({ scope: "03" }, { ...fx.ctx, agentSessionDriverOptions: secondDriver.options, report: () => {} });
        assert.notEqual(second.loopRunId, first.loopRunId);
        assert.deepEqual(first.driven.map((row) => row.cycle), [1, 2]);
        assert.deepEqual(second.driven.map((row) => row.cycle), [1, 2], "engine cycles restart only without --resume");
        assert.equal(first.act.round, 1);
        assert.equal(second.act.round, 1, "review admission also starts from a fresh budget");
      } finally {
        await fx.cleanup();
      }
    },
  },
  {
    name: "69/00 task03 the CLI adapter carries structured review claims as JSON, never prose classification",
    run() {
      const reviewClaims = [{
        ref: "03/01",
        completedRounds: 1,
        claim: reviewBlockerClaim("production-defect", "still failing", { producer: "review" }),
      }];
      assert.deepEqual(
        loopCommand.cli.argv(["03"], { reviewClaims: JSON.stringify(reviewClaims) }).reviewClaims,
        reviewClaims,
      );
    },
  },
];

// ── 222/02 · the independent code review before verify (ADR-002, ADR-003) ──────────────────────
//
// Driven through the real loop body, run store, ladder and status verb (`code-review-fixture.mjs`);
// only the sessions are doubles. Tasks: 00 (R1, order), 01 (R2, bounded fixes), 02 (R3, recovery).
const ids = (seam) => seam.calls.map((call) => `${call.id.replace("work:drive-", "")}@${call.ref}`);
const storyCalls = (seam, id) => seam.of(id).filter((call) => call.ref === CR_STORY);
const inReviewMoves = (seam) => seam.statuses.filter((move) => move.ref === CR_STORY && move.to === "in-review");
const reviewRunsOf = async (fx) => (await storyRuns(fx)).filter((run) => run.brief?.loop?.phase === "review");
const died = (predicate) => {
  let fired = false;
  return async (id, input, seam) => {
    if (!fired && predicate(id, input, seam)) {
      fired = true;
      throw Object.assign(new Error("the loop process died here"), { code: "fixture-death" });
    }
  };
};
async function runToDeath(fx, seam, input = {}) {
  let narrated = null;
  await assert.rejects(runCodeReviewLoop(fx, seam, input), (error) => {
    narrated = error.lines ?? [];
    return error.code === "fixture-death";
  });
  return narrated;
}
async function withCodeReview(options, body) {
  const fx = await codeReviewFixture(options);
  try { return await body(fx); } finally { await fx.cleanup(); }
}

const codeReviewOrderTests = [
  {
    name: "222/02 task00 E1 · A clean review opens verify — in-progress through the review, then one move to in-review before verify",
    async run() {
      await withCodeReview({}, async (fx) => {
        const seam = codeReviewRegistry(fx, { reviews: [[]] });
        await runCodeReviewLoop(fx, seam);
        assert.deepEqual(ids(seam).slice(0, 3), [`continue@${CR_STORY}`, `review@${CR_STORY}`, `verify@${CR_STORY}`]);
        const [build] = storyCalls(seam, "work:drive-continue");
        const [review] = storyCalls(seam, "work:drive-review");
        const [verify] = storyCalls(seam, "work:drive-verify");
        assert.equal(build.status, "in-progress", "the maker leaves the story in-progress");
        assert.equal(review.status, "in-progress", "the story is in-progress while it is reviewed");
        assert.equal(review.review.buildRun.runId, build.runId, "the pass names the green build");
        assert.deepEqual(inReviewMoves(seam), [{ ref: CR_STORY, to: "in-review", from: "in-progress" }], "exactly one move to in-review");
        assert.equal(verify.status, "in-review", "verify receives the story only after the move");
      });
    },
  },
  {
    name: "222/02 task00 E2 · Honor the cheap gate — a red gate goes back to build-to-green and launches no review session",
    async run() {
      await withCodeReview({}, async (fx) => {
        let validations = 0;
        const seam = codeReviewRegistry(fx, {
          reviews: [[]],
          overrides: { "work:validate": async () => (++validations === 1 ? { findings: [{ code: "case-failed", path: "tasks/00_ready.feature", message: "ready is still red" }] } : { findings: [] }) },
        });
        await runCodeReviewLoop(fx, seam);
        assert.deepEqual(ids(seam).slice(0, 3), [`continue@${CR_STORY}`, `continue@${CR_STORY}`, `review@${CR_STORY}`], "the red build is re-driven before any review");
        const [first, fix] = storyCalls(seam, "work:drive-continue");
        assert.equal(first.fix, null);
        assert.deepEqual(fix.fix.findings.map((finding) => finding.code), ["case-failed"], "the existing build-to-green fix carries the gate's finding");
        assert.equal(storyCalls(seam, "work:drive-review")[0].review.buildRun.runId, fix.runId, "the one review judges the green build");
      });
    },
  },
  {
    name: "222/02 task00 E3 · Keep wave stories separate — the clean lane story reaches in-review and the fix names only the blocked story",
    async run() {
      await withCodeReview({}, async (fx) => {
        const other = await addStory(fx);
        const seam = codeReviewRegistry(fx);
        const spawned = [];
        // A lane's review is a child of its own, through the spawn the lane hands its ladder (wave.mjs): read its pass
        // transport off the file the argv names, then record what the reviewer found.
        const spawnPhaseDrive = async (args) => {
          spawned.push(args);
          const transport = JSON.parse(await readFile(args.reviewFile, "utf8"));
          const findings = args.ref === other.ref ? [crBlocker("the other story drops its last row")] : [];
          await recordReview(fx.workspace, { ref: args.ref, runId: args.runId, buildRunId: transport.buildRun.runId, findings });
          return { outcome: "document", document: { outcome: "done", sessionId: `lane-reviewer-${args.ref}` } };
        };
        const ctx = { workspace: fx.workspace, invokeRegistered: seam, readChangeUnderReview: async () => "" };
        const bookkeeping = { pendingFixes: new Map(), pendingGrades: new Map(), progressStates: new Map(), reviewRounds: new Map(), reviewBlockerCounts: new Map(), cycles: new Map(), driven: [] };
        const options = {
          crossToVerify: false, narrate: () => {}, now: CR_NOW, loopRunId: "lr-wave", startedAt: CR_NOW,
          resolved: { scope: "03", level: "L2", cap: 6, l3Gate: null, codeReview: { on: true, source: "settings" } },
          facts: { tasks: { tasks: [{ counts: { uat: 0 } }] } },
          invokeReviewGate: async () => ({ gate: "work:doctor", findings: [] }),
          haltDecision: (stop, ref, producer) => ({ act: "halt", stop, ref, producer }),
          bounds: { reviewCap: 1, progressBound: 2, progressResetBound: 2 },
          declarationFor: (declaration) => ({ loopRunId: declaration.loopRunId, phase: declaration.phase, cycle: declaration.cycle, scope: "03" }),
        };
        const settled = {};
        const builds = {};
        for (const ref of [CR_STORY, other.ref]) {
          const item = await resolveCrItem(fx, ref);
          const minted = await startCrRun(item, { brief: { loop: { loopRunId: "lr-wave", phase: "continue", cycle: 1, scope: "03" } }, now: CR_NOW });
          const record = await completeCrRun(item, { runId: minted.runId, outcome: "done", now: CR_NOW });
          builds[ref] = record.runId;
          const phaseRun = { item, record, outcome: { outcome: "done" }, cycle: 1, phase: "continue", changeBaseline: null, progressBaseCommit: null, gradeAbsent: null };
          settled[ref] = await settleCrStoryCycle(phaseRun, bookkeeping, ctx, { ...options, ctx, spawnReviewDrive: spawnPhaseDrive, next: { state: "ready", ref, type: "story" } });
        }
        assert.deepEqual(spawned.map((args) => [args.ref, args.phase, typeof args.reviewFile]), [[CR_STORY, "review", "string"], [other.ref, "review", "string"]], "one review child per lane story");
        assert.equal(settled[CR_STORY].next, "verify");
        assert.equal(settled[other.ref].next, "continue");
        assert.equal(await statusAt(fx.storyDir), "in-review", "the clean story is promoted");
        assert.equal(await statusAt(other.dir), "in-progress", "the blocked story is not");
        assert.deepEqual([...bookkeeping.pendingFixes.keys()], [other.ref], "a fix is owed for the blocked story alone");
        const fix = bookkeeping.pendingFixes.get(other.ref);
        assert.equal(fix.buildRun.runId, builds[other.ref], "the fix brief names the blocked story's own build");
        assert.deepEqual(fix.blockers.map((claim) => claim.finding), ["the other story drops its last row"]);
      });
    },
  },
  ...[
    ["a read-only loop level", "existing read-only behavior", { input: { level: "L1" } }, (seam, state) => {
      assert.deepEqual(seam.calls, [], "L1 drives nothing");
      assert.equal(state.act.act, "drive", "it answers what it would do");
    }],
    ["a legacy operator-built story already in-review", "existing gate path", { status: "in-review" }, (seam) => {
      assert.deepEqual(ids(seam)[0], `verify@${CR_STORY}`, "the fresh gate crosses straight to verify");
      assert.deepEqual(storyCalls(seam, "work:drive-review"), [], "no code review session");
      assert.deepEqual(inReviewMoves(seam), [], "no second move");
    }],
    ["a verify run with UAT outstanding", "existing UAT boundary", { fixture: { uat: true } }, (seam, state) => {
      assert.deepEqual(ids(seam), [`continue@${CR_STORY}`, `review@${CR_STORY}`, `verify@${CR_STORY}`], "the review comes before verify, and the loop goes no further");
      assert.equal(state.act.stop, "uat-gate", "the UAT gate still holds");
    }],
    ["a completed refine phase with no build", "no independent review", { fixture: { tasks: false } }, (seam) => {
      assert.ok(seam.of("work:drive-refine").length > 0, "refine was driven");
      assert.deepEqual(seam.of("work:drive-review"), [], "a refine earns no code review");
    }],
    ["an interrupted build", "existing recovery before review", { continues: [{ outcome: "failed", failureReason: "timeout" }] }, async (seam, state, fx) => {
      const [interrupted, recovered] = storyCalls(seam, "work:drive-continue");
      const [review] = storyCalls(seam, "work:drive-review");
      assert.ok(interrupted && recovered, "the build is retried first");
      assert.equal(review.review.buildRun.runId, recovered.runId, "the one review judges the recovered build");
      assert.equal((await storyRuns(fx)).find((run) => run.runId === interrupted.runId).state, "failed");
    }],
    ["a build in a run with code review off", "today's gate path with no code-review session", { fixture: { codeReview: null } }, (seam) => {
      assert.deepEqual(ids(seam).slice(0, 2), [`continue@${CR_STORY}`, `verify@${CR_STORY}`]);
      assert.deepEqual(seam.of("work:drive-review"), []);
    }],
  ].map(([example, route, setup, check]) => ({
    name: `222/02 task00 outline · ${example} follows ${route}`,
    async run() {
      await withCodeReview(setup.fixture ?? {}, async (fx) => {
        if (setup.status) await setCrStoryStatus(fx, setup.status);
        const seam = codeReviewRegistry(fx, { reviews: [[]], continues: setup.continues ?? [] });
        const { state } = await runCodeReviewLoop(fx, seam, setup.input ?? {});
        await check(seam, state, fx);
      });
    },
  })),
];

const codeReviewFixTests = [
  {
    name: "222/02 task01 E4 · Review the fix independently — one Blocker reaches the maker and a fresh reviewer checks the fix before promotion",
    async run() {
      await withCodeReview({}, async (fx) => {
        const seam = codeReviewRegistry(fx, { reviews: [[crBlocker("the list crashes when empty", "structural"), crBlocker("the list crashes when empty", "behavioural")], []] });
        await runCodeReviewLoop(fx, seam);
        const [build, fix] = storyCalls(seam, "work:drive-continue");
        const [first, delta] = storyCalls(seam, "work:drive-review");
        assert.equal(fix.fix.blockerCount, 1, "two lenses, one defect: one Blocker reaches the maker");
        assert.deepEqual(fix.fix.blockers.map((claim) => claim.finding), ["the list crashes when empty"]);
        assert.equal(first.review.buildRun.runId, build.runId);
        assert.equal(delta.review.buildRun.runId, fix.runId, "the second pass judges the fix");
        assert.notEqual(delta.runId, first.runId, "in a fresh review run");
        assert.notEqual(delta.runId, fix.runId, "never the maker's session");
        assert.deepEqual(delta.review.priorBlockers.map((claim) => claim.finding), ["the list crashes when empty"], "as a delta over the admitted Blocker");
        assert.equal(delta.status, "in-progress");
        assert.equal(inReviewMoves(seam).length, 1, "promoted once, after the clean delta pass");
      });
    },
  },
  {
    name: "222/02 task01 E5 · Halt on a non-decreasing Blocker count — both counts recorded, no further fix or verify",
    async run() {
      await withCodeReview({ reviewRounds: 3 }, async (fx) => {
        const seam = codeReviewRegistry(fx, { reviews: [[crBlocker("a")], [crBlocker("a")]] });
        const { state, lines } = await runCodeReviewLoop(fx, seam);
        assert.equal(state.act.stop, "no-progress");
        assert.equal(state.act.producer, "review:blocker-count-not-decreasing");
        assert.equal(state.act.blockerCount, 1);
        assert.equal(state.act.previousBlockerCount, 1);
        assert.match(lines.at(-1), /blockerCount=1; previousBlockerCount=1/u, "the halt line carries both counts");
        assert.equal(storyCalls(seam, "work:drive-continue").length, 2, "no further fix");
        assert.deepEqual(seam.of("work:drive-verify"), [], "no verify");
        assert.equal(await storyStatus(fx), "in-progress");
        const decisions = (await reviewRunsOf(fx)).map((run) => run.brief.reviewDecision.act);
        assert.deepEqual(decisions, ["fix", "halt"], "the halt is durable on the review run");
      });
    },
  },
  {
    name: "222/02 task01 E6 · Respect the hard ceiling — after MAX_REVIEW_ROUNDS admitted fixes the hard-cap halt keeps the findings",
    async run() {
      await withCodeReview({ reviewRounds: 1 }, async (fx) => {
        const counted = (n) => ["a", "b", "c", "d"].slice(0, n).map((id) => crBlocker(`defect ${id}`));
        const seam = codeReviewRegistry(fx, { reviews: [counted(4), counted(3), counted(2), counted(1)] });
        const { state } = await runCodeReviewLoop(fx, seam);
        assert.equal(storyCalls(seam, "work:drive-continue").length, 1 + MAX_REVIEW_ROUNDS, "exactly MAX_REVIEW_ROUNDS fixes");
        assert.equal(state.act.stop, "cap-exhausted");
        assert.equal(state.act.producer, "review:rounds>=hard-cap");
        assert.equal(state.act.round, MAX_REVIEW_ROUNDS);
        assert.deepEqual(state.act.workItems.map((item) => item.finding.summary), ["defect a"], "the finding is preserved as a work item");
        assert.deepEqual(seam.of("work:drive-verify"), []);
      });
    },
  },
  ...[
    ["only an Important and a Nit", "records their established dispositions without a Blocker cycle", { reviews: [[crImportant(), crNit()]] }, async (fx, seam) => {
      assert.equal(storyCalls(seam, "work:drive-continue").length, 1, "no fix cycle");
      const [run] = await reviewRunsOf(fx);
      assert.equal(run.brief.reviewDecision.act, "promote");
      assert.deepEqual(run.brief.reviewDecision.workItems.map((item) => [item.finding.severity, item.disposition]), [["important", "work-item"], ["nit", "work-item"]]);
      assert.equal(inReviewMoves(seam).length, 1);
    }],
    ["a decreasing positive count within the hard cap", "uses the existing admissible Blocker fix route", { reviewRounds: 1, reviews: [[crBlocker("a"), crBlocker("b")], [crBlocker("a")], []] }, async (fx, seam) => {
      const decisions = (await reviewRunsOf(fx)).map((run) => run.brief.reviewDecision);
      assert.deepEqual(decisions.map((decision) => [decision.act, decision.round ?? null]), [["fix", 1], ["fix", 2], ["promote", null]]);
      assert.equal(storyCalls(seam, "work:drive-continue").length, 3);
    }],
    ["an increased Blocker count", "halts for no progress", { reviewRounds: 3, reviews: [[crBlocker("a")], [crBlocker("a"), crBlocker("b")]] }, async (fx, seam, state) => {
      assert.equal(state.act.stop, "no-progress");
      assert.equal(state.act.blockerCount, 2);
      assert.equal(state.act.previousBlockerCount, 1);
      assert.deepEqual(seam.of("work:drive-verify"), []);
    }],
    ["a clean pass after the last admitted fix", "promotes once without consuming another fix round", { reviewRounds: 1, reviews: [[crBlocker("a")], []] }, async (fx, seam) => {
      const decisions = (await reviewRunsOf(fx)).map((run) => run.brief.reviewDecision);
      assert.deepEqual(decisions.map((decision) => decision.act), ["fix", "promote"]);
      assert.equal(decisions[1].round, undefined, "the clean pass spends no round");
      assert.equal(storyCalls(seam, "work:drive-continue").length, 2);
      assert.equal(inReviewMoves(seam).length, 1);
    }],
  ].map(([example, action, setup, check]) => ({
    name: `222/02 task01 outline · ${example} — the loop ${action}`,
    async run() {
      await withCodeReview({ reviewRounds: setup.reviewRounds }, async (fx) => {
        const seam = codeReviewRegistry(fx, { reviews: setup.reviews });
        const { state } = await runCodeReviewLoop(fx, seam);
        await check(fx, seam, state);
      });
    },
  })),
  {
    name: "222/02 task01 E7 · Use the existing configured cap and exception — round two by the reproduced-Blocker exception, the configured limit recorded",
    async run() {
      await withCodeReview({ reviewRounds: 1 }, async (fx) => {
        const seam = codeReviewRegistry(fx, { reviews: [[crBlocker("a"), crBlocker("b")], [crBlocker("a")], []] });
        await runCodeReviewLoop(fx, seam);
        const second = (await reviewRunsOf(fx))[1].brief.reviewDecision;
        assert.deepEqual(
          { act: second.act, round: second.round, cap: second.cap, hardCap: second.hardCap, blockerCount: second.blockerCount, previousBlockerCount: second.previousBlockerCount },
          { act: "fix", round: 2, cap: 1, hardCap: MAX_REVIEW_ROUNDS, blockerCount: 1, previousBlockerCount: 2 },
        );
        assert.equal(storyCalls(seam, "work:drive-continue")[2].fix.blockerCount, 1, "the second fix carries the new count");
      });
    },
  },
];

const codeReviewRecoveryTests = [
  {
    name: "222/02 task02 E8 · Recover a pending first review — the resume starts it once on the pinned model and does not rebuild",
    async run() {
      await withCodeReview({ codeReview: { model: "sonnet" } }, async (fx) => {
        await runToDeath(fx, codeReviewRegistry(fx, { onInvoke: died((id) => id === "work:doctor") }));
        assert.deepEqual(await reviewRunsOf(fx), [], "it died before its reviewer started");
        fx.workspace.config.work.agents = { codeReview: { model: "opus" } };
        const seam = codeReviewRegistry(fx, { reviews: [[]] });
        await runCodeReviewLoop(fx, seam, { resume: true });
        assert.deepEqual(storyCalls(seam, "work:drive-continue"), [], "no rebuild");
        const reviews = storyCalls(seam, "work:drive-review");
        assert.equal(reviews.length, 1, "the outstanding review, once");
        assert.equal(reviews[0].model, "sonnet", "on the model the loop pinned, not today's settings");
        assert.equal(inReviewMoves(seam).length, 1);
      });
    },
  },
  {
    name: "222/02 task02 E9 · Recover an admitted fix — two resumes admit one fix, with its original round and prior Blocker count",
    async run() {
      await withCodeReview({}, async (fx) => {
        const first = codeReviewRegistry(fx, { reviews: [[crBlocker("a"), crBlocker("b")]], onInvoke: died((id, input, seam) => id === "work:next" && seam.of("work:drive-review").length === 1) });
        await runToDeath(fx, first);
        const second = codeReviewRegistry(fx, { onInvoke: died((id, input, seam) => id === "work:next" && seam.of("work:drive-continue").length === 0) });
        const narrated = await runToDeath(fx, second, { resume: true });
        assert.ok(narrated.some((line) => /Code review 03\/01 — blockers, 2 Blocker\(s\), pass 1 .*: fix round 1 of 1\./u.test(line)), "the first resume re-admitted the recorded fix, then died before its maker");
        const third = codeReviewRegistry(fx, { reviews: [[]] });
        await runCodeReviewLoop(fx, third, { resume: true });
        const fixes = [first, second, third].flatMap((seam) => storyCalls(seam, "work:drive-continue")).filter((call) => call.fix != null);
        assert.equal(fixes.length, 1, "one maker fix for that verdict");
        assert.equal(fixes[0].fix.blockerCount, 2, "its prior Blocker count retained");
        const decisions = (await reviewRunsOf(fx)).map((run) => run.brief.reviewDecision);
        assert.deepEqual(decisions.map((decision) => [decision.act, decision.round ?? null]), [["fix", 1], ["promote", null]], "the verdict was decided once, at round 1");
        assert.equal(storyCalls(third, "work:drive-review")[0].review.priorBlockers.length, 2, "the delta pass is over the admitted Blockers");
      });
    },
  },
  {
    name: "222/02 task02 E10 · Recover a clean verdict — the resume completes the in-review handoff once, with no build or paid review",
    async run() {
      await withCodeReview({}, async (fx) => {
        await runToDeath(fx, codeReviewRegistry(fx, { reviews: [[]], onInvoke: died((id, input) => id === "work:status" && input.status === "in-review") }));
        assert.equal(await storyStatus(fx), "in-progress", "it died before the status write");
        const seam = codeReviewRegistry(fx);
        await runCodeReviewLoop(fx, seam, { resume: true });
        assert.deepEqual(storyCalls(seam, "work:drive-continue"), []);
        assert.deepEqual(storyCalls(seam, "work:drive-review"), []);
        assert.deepEqual(inReviewMoves(seam), [{ ref: CR_STORY, to: "in-review", from: "in-progress" }]);
        assert.equal((await reviewRunsOf(fx)).length, 1);
      });
    },
  },
  ...[
    ["reviewer still active", "reconciles the same run before starting another", async (fx) => {
      await runToDeath(fx, codeReviewRegistry(fx, { onInvoke: died((id) => id === "work:drive-review") }));
      const [stranded] = await reviewRunsOf(fx);
      assert.equal(stranded.state, "running");
      const seam = codeReviewRegistry(fx, { reviews: [[]] });
      await runCodeReviewLoop(fx, seam, { resume: true, now: new Date(Date.now() + 3_600_000).toISOString() });
      const runs = await reviewRunsOf(fx);
      assert.equal(runs[0].state, "failed", "the stranded pass is reclaimed");
      assert.deepEqual(runs.slice(1).map((run) => run.retryOf), [stranded.runId], "the next attempt is that run's retry, not a new pass");
      assert.equal(runs[1].brief.codeReview.pass, stranded.brief.codeReview.pass);
    }],
    ["failed reviewer without a verdict", "uses the existing retry or halt policy without promotion", async (fx) => {
      const seam = codeReviewRegistry(fx, { reviews: ["no-report"] });
      const { state } = await runCodeReviewLoop(fx, seam);
      assert.equal(state.act.stop, "run-not-retryable");
      assert.deepEqual(inReviewMoves(seam), []);
      assert.deepEqual(storyCalls(seam, "work:drive-verify"), []);
      assert.equal(await storyStatus(fx), "in-progress", "the failed review leaves the build's status alone");
      assert.equal((await reviewRunsOf(fx))[0].failureReason, "agent_error");
    }],
    ["a new fix changed the reviewed tree", "requires a fresh delta pass", async (fx) => {
      const seam = codeReviewRegistry(fx, { reviews: [[crBlocker("a")], []] });
      await runCodeReviewLoop(fx, seam);
      const [, fix] = storyCalls(seam, "work:drive-continue");
      const runs = await reviewRunsOf(fx);
      assert.deepEqual(runs.map((run) => run.brief.codeReview.pass), [1, 2]);
      assert.equal(runs[1].brief.codeReview.buildRunId, fix.runId, "the fixed tree gets its own pass");
    }],
    ["the same story in a different loop lineage", "does not charge an unrelated round", async (fx) => {
      await runCodeReviewLoop(fx, codeReviewRegistry(fx, { reviews: [[crBlocker("a")], [crBlocker("a")]] }));
      const seam = codeReviewRegistry(fx, { reviews: [[crBlocker("a")], []] });
      await runCodeReviewLoop(fx, seam);
      const lineages = new Map();
      for (const run of await reviewRunsOf(fx)) lineages.set(run.brief.loop.loopRunId, [...(lineages.get(run.brief.loop.loopRunId) ?? []), run.brief.reviewDecision.act === "fix" ? run.brief.reviewDecision.round : run.brief.reviewDecision.act]);
      assert.deepEqual([...lineages.values()], [[1, "halt"], [1, "promote"]], "the second loop's first fix is its own round 1");
    }],
  ].map(([state, action, check]) => ({
    name: `222/02 task02 outline · ${state} — the loop ${action}`,
    async run() {
      await withCodeReview({ reviewRounds: 1 }, check);
    },
  })),
];

workLoopProductionReviewBoundTests.push(...codeReviewOrderTests, ...codeReviewFixTests, ...codeReviewRecoveryTests);

// The maker's half of the handoff (ADR-003): a continue the loop drives with code review on is told so
// in its session's environment, and leaves the status move to the loop; one with it off is not told.
workLoopProductionReviewBoundTests.push(...[true, false].map((on) => ({
  name: `222/02 task00 · a loop-driven continue ${on ? "carries" : "does not carry"} AOF_LOOP_CODE_REVIEW when code review is ${on ? "on" : "off"} for its run`,
  async run() {
    await withCodeReview({ codeReview: on ? {} : null }, async (fx) => {
      const item = await resolveCrItem(fx, CR_STORY);
      const loop = { loopRunId: "lr-env", scope: "03", phase: "continue", cycle: 1, ...(on ? { codeReview: { on: true, source: "settings" } } : {}) };
      const minted = await startCrRun(item, { brief: { loop }, now: CR_NOW });
      const driver = completingDriver(fx);
      await _aofApplication.getCommand("work:drive-continue").run({ ref: CR_STORY, run: minted.runId }, { workspace: fx.workspace, agentSessionDriverOptions: driver.options, stdin: new PassThrough() });
      assert.equal(driver.spawnCalls.length, 1, "one maker session");
      assert.equal(driver.spawnCalls[0].options.env.AOF_RUN_ID, minted.runId);
      assert.equal(driver.spawnCalls[0].options.env.AOF_LOOP_CODE_REVIEW, on ? "1" : undefined);
    });
  },
})));

// ── 228/00 task 02 · in the loop, a ratchet refusal is a red build (228/ADR-001 §4) ──────────────────────────
//
// Driven through the real loop body and the real status verb on a REAL git repository (the fixture's project
// root is `git init`ed and committed, so the first continue run's `run.started` pins the contract snapshot).
// The sessions are doubles: the build double deletes (or restores) a scenario in the story's own feature, the
// review double answers clean. Nothing here fakes the ratchet, its base or the refusal.
const RATCHET_FEATURE = (count) => `@executable\nFeature: Ready\n${Array.from({ length: count }, (_, index) => `\n  Scenario: ready ${index + 1}\n    Given a fixture\n    When it runs\n    Then it passes\n`).join("")}`;
const gitIn = (cwd, ...args) => execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

async function withRatchetLoop({ review, buildNoProgressRounds = 2, cap = 8 }, body) {
  const fx = await codeReviewFixture({ codeReview: review ? {} : null, cap });
  fx.workspace.config.work.loop = { ...(fx.workspace.config.work.loop ?? {}), buildNoProgressRounds };
  const feature = path.join(fx.storyDir, "tasks", "00_ready.feature");
  try {
    await writeFile(feature, RATCHET_FEATURE(3));
    gitIn(fx.projectRoot, "init", "-q", "-b", "main");
    gitIn(fx.projectRoot, "config", "user.name", "fixture");
    gitIn(fx.projectRoot, "config", "user.email", "fixture@example.com");
    gitIn(fx.projectRoot, "add", "-A");
    gitIn(fx.projectRoot, "commit", "-q", "-m", "fixture");
    const write = (count) => writeFile(feature, RATCHET_FEATURE(count));
    return await body(fx, { write, deleteOne: () => write(2), restore: () => write(3) });
  } finally {
    await fx.cleanup();
  }
}
// What the maker double does, round by round: `rounds[i]` runs in build round i+1 (the last repeats).
const buildRounds = (rounds, edits) => async (_ctx, calls) => {
  const round = Math.min(calls.filter((call) => call.id === "work:drive-continue").length, rounds.length) - 1;
  await edits[rounds[round]]();
};
const SNAPSHOT_REF = "refs/aof/ratchet/03-01";
// The real status verb for every move to in-review, recording how each ended: the refusal's code, or "moved".
const recordedMove = (fx, moves) => async (input) => {
  try {
    const result = await aofInvoke("work:status", input, fx.ctx);
    if (input.status === "in-review" && result.moved === true) moves.push("moved");
    return result;
  } catch (error) {
    if (input.status === "in-review") moves.push(error.code);
    throw error;
  }
};
const reviewMoves = (seam) => seam.statuses.filter((move) => move.ref === CR_STORY && move.to === "in-review");

const ratchetLoopTests = [
  {
    name: "228/00 task 02 E17 · a clean code review whose move is refused goes back to the build as a fix naming the code",
    async run() {
      await withRatchetLoop({ review: true }, async (fx, edit) => {
        const seam = codeReviewRegistry(fx, { realRatchet: true, reviews: [[], [], []], onContinue: buildRounds(["deleteOne"], edit) });
        await runCodeReviewLoop(fx, seam);
        assert.ok(gitIn(fx.projectRoot, "rev-parse", "--verify", `${SNAPSHOT_REF}^{commit}`), "the first continue run pinned the contract");
        const [first, fix] = storyCalls(seam, "work:drive-continue");
        assert.ok(storyCalls(seam, "work:drive-review").length >= 1, "Given the code review pass ran, and it was clean");
        assert.equal(reviewMoves(seam)[0].from, "in-progress", "the loop moved the story to in-review, and the move ran the ratchet");
        assert.equal(fix.status, "in-progress", "the story stays in-progress");
        assert.equal(first.fix, null);
        assert.ok(fix.fix.findings.some((finding) => finding.code === "ratchet-contract-shrank"), "the next act is a build fix round naming that code");
        assert.match(JSON.stringify(fix.fix.findings), /tasks\/00_ready\.feature/u, "and the path the refusal names");
        assert.equal(await statusAt(fx.storyDir), "in-progress");
      });
    },
  },
  ...[true, false].map((review) => ({
    name: `228/00 task 02 E18 · a shrink that stays past the bound halts as no progress, with code review ${review ? "on" : "off"}`,
    async run() {
      await withRatchetLoop({ review, buildNoProgressRounds: 2 }, async (fx, edit) => {
        const moves = [];
        const seam = codeReviewRegistry(fx, { realRatchet: true, reviews: [[], [], [], [], []], onContinue: buildRounds(["deleteOne"], edit), overrides: { "work:status": recordedMove(fx, moves) }, verifyMoves: false });
        const { state } = await runCodeReviewLoop(fx, seam);
        assert.equal(state.act.stop, "no-progress", "the loop halts as it does for any build that cannot go green");
        assert.equal(await statusAt(fx.storyDir), "in-progress");
        assert.equal(storyCalls(seam, "work:drive-continue").length, 3, "the first build and two rounds that left the shrink in place");
        assert.deepEqual(moves, ["ratchet-contract-shrank", "ratchet-contract-shrank", "ratchet-contract-shrank"], "every move to in-review was refused by the ratchet");
        assert.equal(storyCalls(seam, "work:drive-verify").length, 0, "verify never ran on a story that did not reach review");
      });
    },
  })),
  ...[
    { review: false, repair: "restores the deleted scenario", rounds: ["deleteOne", "restore"], result: "in-review" },
    { review: true, repair: "restores the deleted scenario", rounds: ["deleteOne", "restore"], result: "in-review" },
    { review: true, repair: "leaves the deletion in place", rounds: ["deleteOne"], result: "in-progress" },
  ].map((row) => ({
    name: `228/00 task 02 the build round that follows a refusal · code review ${row.review ? "on" : "off"}, the next round ${row.repair}: the story ${row.result === "in-review" ? "moves to in-review" : "stays in-progress"}`,
    async run() {
      await withRatchetLoop({ review: row.review }, async (fx, edit) => {
        const moves = [];
        const seam = codeReviewRegistry(fx, { realRatchet: true, reviews: [[], [], [], [], []], onContinue: buildRounds(row.rounds, edit), overrides: { "work:status": recordedMove(fx, moves) }, verifyMoves: false });
        await runCodeReviewLoop(fx, seam);
        assert.equal(await statusAt(fx.storyDir), row.result);
        assert.equal(moves[0], "ratchet-contract-shrank", "the first move to in-review was refused by the ratchet");
        if (row.result === "in-review") {
          assert.equal(moves[1], "moved", "the move after the restore went through");
          assert.equal(storyCalls(seam, "work:drive-continue").length, 2, "exactly two continue drives ran");
        }
      });
    },
  })),
];
// The loop's own move to in-review can meet a board conflict (a competing edit on the board): that is the loop's
// existing competing-edit halt, never a crash; and any other error the move raises is not swallowed.
ratchetLoopTests.push(...[true, false].map((review) => ({
  name: `228/00 task 02 a board conflict on the loop's own move to in-review halts as board-conflict, with code review ${review ? "on" : "off"}`,
  async run() {
    await withRatchetLoop({ review }, async (fx) => {
      const fail = (error) => async (input, seam) => {
        if (input.status === "in-review") throw error;
        return await aofInvoke("work:status", input, fx.ctx);
      };
      const conflict = Object.assign(new Error("changed on the board"), { code: "work-board-conflict" });
      const seam = codeReviewRegistry(fx, { realRatchet: true, reviews: [[], []], overrides: { "work:status": fail(conflict) }, verifyMoves: false });
      const { state } = await runCodeReviewLoop(fx, seam);
      assert.equal(state.act.stop, "board-conflict");
      assert.equal(state.act.producer, "work-store:work-board-conflict");
      const other = Object.assign(new Error("disk on fire"), { code: "disk-on-fire" });
      await assert.rejects(runCodeReviewLoop(fx, codeReviewRegistry(fx, { realRatchet: true, reviews: [[], []], overrides: { "work:status": fail(other) }, verifyMoves: false })), { code: "disk-on-fire" });
    });
  },
})));
workLoopProductionReviewBoundTests.push(...ratchetLoopTests);
