import { defaultApplication as _aofApplication } from "aof/default-application";
import { withItemLockFixture } from "../support/item-lock-fixture.mjs";
// Traceability wiring for milestone 20 / story 00 — heartbeat + orphan reclaim.
//
// Covers EVERY @executable scenario in
//   tasks/03_heartbeat-and-reclaim.feature
// exercising the REAL packages/core/src/run-store.mjs in-process against a temp fixture repo
// (mkdtemp → mkdir → run → rm in finally). One test object per @executable
// scenario (Scenario-Outline rows folded into one entry iterating the rows), each
// name tracing to feature + scenario. node:assert/strict.
//
//   03_heartbeat-and-reclaim.feature — heartbeat bumps heartbeatAt + updatedAt with
//     NO state change; staleness is heartbeatAt-driven (updatedAt fallback when it
//     never beat), strict `>` at the threshold; reclaimStaleRuns force-fails ONLY
//     stale running runs via the legal running → failed edge (runtime_offline +
//     reclaimedAt = now, sessionId preserved), the never-beat fallback included;
//     every live/queued/terminal sibling is byte-unchanged; the scan walks the
//     supplied item list by path (an item not in the list is untouched); an empty
//     or all-healthy scan is a clean no-op.
import assert from "node:assert/strict";
import { mkdtemp, rm, mkdir, writeFile, readFile, readdir } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

// --- fixture builders --------------------------------------------------------

async function makeRepo() {
  const repo = await mkdtemp(path.join(os.tmpdir(), "aof-run-hbreclaim-"));
  const workDir = path.join(repo, "wiki", "work");
  await mkdir(workDir, { recursive: true });
  return { repo, workDir };
}

async function milestoneItem(workDir, { number = "20", slug = "autonomous-run-resilience" } = {}) {
  const dir = path.join(workDir, `${number}_milestone_${slug}`);
  await mkdir(dir, { recursive: true });
  return { ref: number, dir };
}

function runFilePath(item, runId) {
  return path.join(item.dir, "runs", `${runId}.json`);
}

async function readFileBytes(item, runId) {
  return readFile(runFilePath(item, runId), "utf8");
}

async function runFiles(item) {
  try {
    return (await readdir(path.join(item.dir, "runs"))).filter((name) => name.endsWith(".json"));
  } catch {
    return [];
  }
}

// Write a run-record DIRECTLY in an arbitrary shape/state (the dedup guard mints no
// queued/second run, and there is no producer for an aged-heartbeat record). The
// directly-written-fixture pattern story 00's notes prescribe.
async function writeRecord(item, overrides) {
  const runsDir = path.join(item.dir, "runs");
  await mkdir(runsDir, { recursive: true });
  const base = {
    runId: "20260630T000000000Z-0000",
    itemRef: item.ref,
    state: "running",
    attempt: 1,
    outcome: null,
    sessionId: null,
    brief: {},
    createdAt: "2026-06-30T00:00:00.000Z",
    updatedAt: "2026-06-30T00:00:00.000Z",
    failureReason: null,
    heartbeatAt: null,
    retryOf: null,
    reclaimedAt: null,
  };
  const record = { ...base, ...overrides };
  await writeFile(path.join(runsDir, `${record.runId}.json`), JSON.stringify(record, null, 2), "utf8");
  return record;
}

// Subtract `ms` from an ISO instant → an ISO instant `ms` ago.
function isoAgo(nowIso, ms) {
  return new Date(Date.parse(nowIso) - ms).toISOString();
}

export const runHeartbeatReclaimTests = [
  // ── Scenario: heartbeat stamps the running run's liveness without changing its state ──
  {
    name: "run-heartbeat-reclaim/03 heartbeat stamps the running run's liveness without changing its state",
    async run() {
      const { repo, workDir } = await makeRepo();
      try {
        const { startRun, heartbeat, readRuns } = await Promise.resolve(Object.freeze({
  COST_SOURCES: _aofApplication.execution.runs.COST_SOURCES,
  DEFAULT_PARK_MINUTES: _aofApplication.execution.runs.DEFAULT_PARK_MINUTES,
  EXIT_REASONS: _aofApplication.execution.runs.EXIT_REASONS,
  PRICE_TABLE_VERSION: _aofApplication.execution.runs.PRICE_TABLE_VERSION,
  SPEND_ENVELOPE_KEYS: _aofApplication.execution.runs.SPEND_ENVELOPE_KEYS,
  TOKEN_BUCKET_KEYS: _aofApplication.execution.runs.TOKEN_BUCKET_KEYS,
  answerRunAsk: _aofApplication.execution.runs.answerRunAsk,
  applyTransition: _aofApplication.execution.runs.applyTransition,
  completeRun: _aofApplication.execution.runs.completeRun,
  heartbeat: _aofApplication.execution.runs.heartbeat,
  isLegalTransition: _aofApplication.execution.runs.isLegalTransition,
  isRetryable: _aofApplication.execution.runs.isRetryable,
  isRunning: _aofApplication.execution.runs.isRunning,
  isStale: _aofApplication.execution.runs.isStale,
  mapVendorTokensToBuckets: _aofApplication.execution.runs.mapVendorTokensToBuckets,
  openRunAsk: _aofApplication.execution.runs.openRunAsk,
  parkRunAsk: _aofApplication.execution.runs.parkRunAsk,
  parseResumeAfter: _aofApplication.execution.runs.parseResumeAfter,
  priceVendorTokens: _aofApplication.execution.runs.priceVendorTokens,
  pruneRun: _aofApplication.execution.runs.pruneRun,
  readRuns: _aofApplication.execution.runs.readRuns,
  reclaimRun: _aofApplication.execution.runs.reclaimRun,
  reclaimStaleRuns: _aofApplication.execution.runs.reclaimStaleRuns,
  recordAnchorReading: _aofApplication.execution.runs.recordAnchorReading,
  recordAnswers: _aofApplication.execution.runs.recordAnswers,
  recordSessionId: _aofApplication.execution.runs.recordSessionId,
  retryReadiness: _aofApplication.execution.runs.retryReadiness,
  retryRun: _aofApplication.execution.runs.retryRun,
  rewriteRunItemRef: _aofApplication.execution.runs.rewriteRunItemRef,
  runNodeRecordPath: _aofApplication.execution.runs.runNodeRecordPath,
  runRecordPath: _aofApplication.execution.runs.runRecordPath,
  runsDir: _aofApplication.execution.runs.runsDir,
  settleRun: _aofApplication.execution.runs.settleRun,
  settleRunFromVendor: _aofApplication.execution.runs.settleRunFromVendor,
  staleRunningRuns: _aofApplication.execution.runs.staleRunningRuns,
  startRun: _aofApplication.execution.runs.startRun,
  shouldRetry: _aofApplication.execution.runs.shouldRetry,
}));
        const item = await milestoneItem(workDir);

        const started = await startRun(item, { now: "2026-06-30T08:00:00.000Z" });
        assert.equal(started.heartbeatAt, null, "the run starts with heartbeatAt null");

        const beat = await heartbeat(item, started.runId, { now: "2026-06-30T09:00:00.000Z" });
        assert.equal(beat.heartbeatAt, "2026-06-30T09:00:00.000Z", "heartbeatAt is the supplied now");
        assert.equal(beat.updatedAt, "2026-06-30T09:00:00.000Z", "updatedAt is bumped to the supplied now");
        assert.equal(beat.state, "running", "the state is still running");
        assert.equal(beat.outcome, null, "the outcome is still null");

        const [reloaded] = await readRuns(item);
        assert.equal(reloaded.heartbeatAt, "2026-06-30T09:00:00.000Z", "the stamp persisted to disk");
        assert.equal(reloaded.state, "running", "the persisted state is still running");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    },
  },
  // ── Scenario Outline: a running run is stale per heartbeatAt, falling back to updatedAt when it never beat ──
  // Staleness is OBSERVED via whether the reclaim scan force-failed the run (the store
  // exposes no isStale; the by-write outcome is the observable per the feature note).
  {
    name: "run-heartbeat-reclaim/03 a running run is stale per heartbeatAt, falling back to updatedAt when it never beat",
    async run() {
      const { repo, workDir } = await makeRepo();
      try {
        const { reclaimStaleRuns, readRuns } = await Promise.resolve(Object.freeze({
  COST_SOURCES: _aofApplication.execution.runs.COST_SOURCES,
  DEFAULT_PARK_MINUTES: _aofApplication.execution.runs.DEFAULT_PARK_MINUTES,
  EXIT_REASONS: _aofApplication.execution.runs.EXIT_REASONS,
  PRICE_TABLE_VERSION: _aofApplication.execution.runs.PRICE_TABLE_VERSION,
  SPEND_ENVELOPE_KEYS: _aofApplication.execution.runs.SPEND_ENVELOPE_KEYS,
  TOKEN_BUCKET_KEYS: _aofApplication.execution.runs.TOKEN_BUCKET_KEYS,
  answerRunAsk: _aofApplication.execution.runs.answerRunAsk,
  applyTransition: _aofApplication.execution.runs.applyTransition,
  completeRun: _aofApplication.execution.runs.completeRun,
  heartbeat: _aofApplication.execution.runs.heartbeat,
  isLegalTransition: _aofApplication.execution.runs.isLegalTransition,
  isRetryable: _aofApplication.execution.runs.isRetryable,
  isRunning: _aofApplication.execution.runs.isRunning,
  isStale: _aofApplication.execution.runs.isStale,
  mapVendorTokensToBuckets: _aofApplication.execution.runs.mapVendorTokensToBuckets,
  openRunAsk: _aofApplication.execution.runs.openRunAsk,
  parkRunAsk: _aofApplication.execution.runs.parkRunAsk,
  parseResumeAfter: _aofApplication.execution.runs.parseResumeAfter,
  priceVendorTokens: _aofApplication.execution.runs.priceVendorTokens,
  pruneRun: _aofApplication.execution.runs.pruneRun,
  readRuns: _aofApplication.execution.runs.readRuns,
  reclaimRun: _aofApplication.execution.runs.reclaimRun,
  reclaimStaleRuns: _aofApplication.execution.runs.reclaimStaleRuns,
  recordAnchorReading: _aofApplication.execution.runs.recordAnchorReading,
  recordAnswers: _aofApplication.execution.runs.recordAnswers,
  recordSessionId: _aofApplication.execution.runs.recordSessionId,
  retryReadiness: _aofApplication.execution.runs.retryReadiness,
  retryRun: _aofApplication.execution.runs.retryRun,
  rewriteRunItemRef: _aofApplication.execution.runs.rewriteRunItemRef,
  runNodeRecordPath: _aofApplication.execution.runs.runNodeRecordPath,
  runRecordPath: _aofApplication.execution.runs.runRecordPath,
  runsDir: _aofApplication.execution.runs.runsDir,
  settleRun: _aofApplication.execution.runs.settleRun,
  settleRunFromVendor: _aofApplication.execution.runs.settleRunFromVendor,
  staleRunningRuns: _aofApplication.execution.runs.staleRunningRuns,
  startRun: _aofApplication.execution.runs.startRun,
  shouldRetry: _aofApplication.execution.runs.shouldRetry,
}));
        const now = "2026-06-30T12:00:00.000Z";
        const threshold = 60000;

        const rows = [
          // heartbeatAt drives staleness when present (strict > at the boundary)
          { livenessField: "heartbeatAt", age: 30000, staleness: "live" },
          { livenessField: "heartbeatAt", age: 60000, staleness: "live" },
          { livenessField: "heartbeatAt", age: 90000, staleness: "stale" },
          // updatedAt is the fallback for a run that never beat (heartbeatAt null)
          { livenessField: "updatedAt", age: 30000, staleness: "live" },
          { livenessField: "updatedAt", age: 60000, staleness: "live" },
          { livenessField: "updatedAt", age: 90000, staleness: "stale" },
        ];
        for (const row of rows) {
          const item = await milestoneItem(workDir, { slug: `stale-${row.livenessField}-${row.age}` });
          const stamp = isoAgo(now, row.age);
          // For the heartbeatAt rows, set heartbeatAt to the aged stamp and updatedAt
          // fresh so ONLY heartbeatAt could drive staleness. For the updatedAt rows,
          // leave heartbeatAt null so the fallback drives it.
          if (row.livenessField === "heartbeatAt") {
            await writeRecord(item, { runId: "20260630T000000000Z-0000", state: "running", heartbeatAt: stamp, updatedAt: now });
          } else {
            await writeRecord(item, { runId: "20260630T000000000Z-0000", state: "running", heartbeatAt: null, updatedAt: stamp });
          }

          await reclaimStaleRuns([item], { now, stalenessThreshold: threshold });
          const [run] = await readRuns(item);
          if (row.staleness === "stale") {
            assert.equal(run.state, "failed", `[${row.livenessField} age ${row.age}] judged stale → force-failed`);
          } else {
            assert.equal(run.state, "running", `[${row.livenessField} age ${row.age}] judged live → left running`);
          }
        }
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    },
  },
  // ── Scenario: reclaiming a stale running run force-fails it as a retryable, audited reclaim ──
  {
    name: "run-heartbeat-reclaim/03 reclaiming a stale running run force-fails it as a retryable, audited reclaim",
    async run() {
      const { repo, workDir } = await makeRepo();
      try {
        const { reclaimStaleRuns, readRuns } = await Promise.resolve(Object.freeze({
  COST_SOURCES: _aofApplication.execution.runs.COST_SOURCES,
  DEFAULT_PARK_MINUTES: _aofApplication.execution.runs.DEFAULT_PARK_MINUTES,
  EXIT_REASONS: _aofApplication.execution.runs.EXIT_REASONS,
  PRICE_TABLE_VERSION: _aofApplication.execution.runs.PRICE_TABLE_VERSION,
  SPEND_ENVELOPE_KEYS: _aofApplication.execution.runs.SPEND_ENVELOPE_KEYS,
  TOKEN_BUCKET_KEYS: _aofApplication.execution.runs.TOKEN_BUCKET_KEYS,
  answerRunAsk: _aofApplication.execution.runs.answerRunAsk,
  applyTransition: _aofApplication.execution.runs.applyTransition,
  completeRun: _aofApplication.execution.runs.completeRun,
  heartbeat: _aofApplication.execution.runs.heartbeat,
  isLegalTransition: _aofApplication.execution.runs.isLegalTransition,
  isRetryable: _aofApplication.execution.runs.isRetryable,
  isRunning: _aofApplication.execution.runs.isRunning,
  isStale: _aofApplication.execution.runs.isStale,
  mapVendorTokensToBuckets: _aofApplication.execution.runs.mapVendorTokensToBuckets,
  openRunAsk: _aofApplication.execution.runs.openRunAsk,
  parkRunAsk: _aofApplication.execution.runs.parkRunAsk,
  parseResumeAfter: _aofApplication.execution.runs.parseResumeAfter,
  priceVendorTokens: _aofApplication.execution.runs.priceVendorTokens,
  pruneRun: _aofApplication.execution.runs.pruneRun,
  readRuns: _aofApplication.execution.runs.readRuns,
  reclaimRun: _aofApplication.execution.runs.reclaimRun,
  reclaimStaleRuns: _aofApplication.execution.runs.reclaimStaleRuns,
  recordAnchorReading: _aofApplication.execution.runs.recordAnchorReading,
  recordAnswers: _aofApplication.execution.runs.recordAnswers,
  recordSessionId: _aofApplication.execution.runs.recordSessionId,
  retryReadiness: _aofApplication.execution.runs.retryReadiness,
  retryRun: _aofApplication.execution.runs.retryRun,
  rewriteRunItemRef: _aofApplication.execution.runs.rewriteRunItemRef,
  runNodeRecordPath: _aofApplication.execution.runs.runNodeRecordPath,
  runRecordPath: _aofApplication.execution.runs.runRecordPath,
  runsDir: _aofApplication.execution.runs.runsDir,
  settleRun: _aofApplication.execution.runs.settleRun,
  settleRunFromVendor: _aofApplication.execution.runs.settleRunFromVendor,
  staleRunningRuns: _aofApplication.execution.runs.staleRunningRuns,
  startRun: _aofApplication.execution.runs.startRun,
  shouldRetry: _aofApplication.execution.runs.shouldRetry,
}));
        const item = await milestoneItem(workDir);
        const now = "2026-06-30T12:00:00.000Z";

        // a stale running run (heartbeatAt far past the threshold) with sessionId sess-c
        await writeRecord(item, { runId: "20260630T000000000Z-0000", state: "running", sessionId: "sess-c", heartbeatAt: isoAgo(now, 600000), updatedAt: isoAgo(now, 600000) });

        const reclaimed = await reclaimStaleRuns([item], { now, stalenessThreshold: 60000 });
        assert.equal(reclaimed.length, 1, "exactly one run is reclaimed");
        const [run] = await readRuns(item);
        assert.equal(run.state, "failed", "the run state is failed");
        assert.equal(run.failureReason, "runtime_offline", "the run failureReason is runtime_offline (infra → retryable)");
        assert.equal(run.reclaimedAt, now, "the run reclaimedAt is the now passed to the scan");
        assert.equal(run.sessionId, "sess-c", "the run sessionId is still sess-c (preserved)");
        // the returned entry references the item + the reclaimed run
        assert.equal(reclaimed[0].item, item, "the reclaimed entry carries the item");
        assert.equal(reclaimed[0].run.runId, run.runId, "the reclaimed entry carries the failed run");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    },
  },
  // ── Scenario: a never-beat running run past its updatedAt threshold is reclaimed via the fallback ──
  {
    name: "run-heartbeat-reclaim/03 a never-beat running run past its updatedAt threshold is reclaimed via the fallback",
    async run() {
      const { repo, workDir } = await makeRepo();
      try {
        const { reclaimStaleRuns, readRuns } = await Promise.resolve(Object.freeze({
  COST_SOURCES: _aofApplication.execution.runs.COST_SOURCES,
  DEFAULT_PARK_MINUTES: _aofApplication.execution.runs.DEFAULT_PARK_MINUTES,
  EXIT_REASONS: _aofApplication.execution.runs.EXIT_REASONS,
  PRICE_TABLE_VERSION: _aofApplication.execution.runs.PRICE_TABLE_VERSION,
  SPEND_ENVELOPE_KEYS: _aofApplication.execution.runs.SPEND_ENVELOPE_KEYS,
  TOKEN_BUCKET_KEYS: _aofApplication.execution.runs.TOKEN_BUCKET_KEYS,
  answerRunAsk: _aofApplication.execution.runs.answerRunAsk,
  applyTransition: _aofApplication.execution.runs.applyTransition,
  completeRun: _aofApplication.execution.runs.completeRun,
  heartbeat: _aofApplication.execution.runs.heartbeat,
  isLegalTransition: _aofApplication.execution.runs.isLegalTransition,
  isRetryable: _aofApplication.execution.runs.isRetryable,
  isRunning: _aofApplication.execution.runs.isRunning,
  isStale: _aofApplication.execution.runs.isStale,
  mapVendorTokensToBuckets: _aofApplication.execution.runs.mapVendorTokensToBuckets,
  openRunAsk: _aofApplication.execution.runs.openRunAsk,
  parkRunAsk: _aofApplication.execution.runs.parkRunAsk,
  parseResumeAfter: _aofApplication.execution.runs.parseResumeAfter,
  priceVendorTokens: _aofApplication.execution.runs.priceVendorTokens,
  pruneRun: _aofApplication.execution.runs.pruneRun,
  readRuns: _aofApplication.execution.runs.readRuns,
  reclaimRun: _aofApplication.execution.runs.reclaimRun,
  reclaimStaleRuns: _aofApplication.execution.runs.reclaimStaleRuns,
  recordAnchorReading: _aofApplication.execution.runs.recordAnchorReading,
  recordAnswers: _aofApplication.execution.runs.recordAnswers,
  recordSessionId: _aofApplication.execution.runs.recordSessionId,
  retryReadiness: _aofApplication.execution.runs.retryReadiness,
  retryRun: _aofApplication.execution.runs.retryRun,
  rewriteRunItemRef: _aofApplication.execution.runs.rewriteRunItemRef,
  runNodeRecordPath: _aofApplication.execution.runs.runNodeRecordPath,
  runRecordPath: _aofApplication.execution.runs.runRecordPath,
  runsDir: _aofApplication.execution.runs.runsDir,
  settleRun: _aofApplication.execution.runs.settleRun,
  settleRunFromVendor: _aofApplication.execution.runs.settleRunFromVendor,
  staleRunningRuns: _aofApplication.execution.runs.staleRunningRuns,
  startRun: _aofApplication.execution.runs.startRun,
  shouldRetry: _aofApplication.execution.runs.shouldRetry,
}));
        const item = await milestoneItem(workDir);
        const now = "2026-06-30T12:00:00.000Z";

        // never beat (heartbeatAt null) but updatedAt is past the threshold → stale via fallback
        await writeRecord(item, { runId: "20260630T000000000Z-0000", state: "running", heartbeatAt: null, updatedAt: isoAgo(now, 600000) });

        await reclaimStaleRuns([item], { now, stalenessThreshold: 60000 });
        const [run] = await readRuns(item);
        assert.equal(run.state, "failed", "the never-beat run is force-failed via the updatedAt fallback");
        assert.equal(run.failureReason, "runtime_offline", "the failureReason is runtime_offline");
        assert.ok(run.reclaimedAt, "the reclaimedAt is set");
        assert.equal(run.reclaimedAt, now, "the reclaimedAt equals the scan's now");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    },
  },
  // ── Scenario Outline: reclaim leaves every non-stale and every terminal run byte-unchanged ──
  {
    name: "run-heartbeat-reclaim/03 reclaim leaves every non-stale and every terminal run byte-unchanged",
    async run() {
      const { repo, workDir } = await makeRepo();
      try {
        const { reclaimStaleRuns, readRuns } = await Promise.resolve(Object.freeze({
  COST_SOURCES: _aofApplication.execution.runs.COST_SOURCES,
  DEFAULT_PARK_MINUTES: _aofApplication.execution.runs.DEFAULT_PARK_MINUTES,
  EXIT_REASONS: _aofApplication.execution.runs.EXIT_REASONS,
  PRICE_TABLE_VERSION: _aofApplication.execution.runs.PRICE_TABLE_VERSION,
  SPEND_ENVELOPE_KEYS: _aofApplication.execution.runs.SPEND_ENVELOPE_KEYS,
  TOKEN_BUCKET_KEYS: _aofApplication.execution.runs.TOKEN_BUCKET_KEYS,
  answerRunAsk: _aofApplication.execution.runs.answerRunAsk,
  applyTransition: _aofApplication.execution.runs.applyTransition,
  completeRun: _aofApplication.execution.runs.completeRun,
  heartbeat: _aofApplication.execution.runs.heartbeat,
  isLegalTransition: _aofApplication.execution.runs.isLegalTransition,
  isRetryable: _aofApplication.execution.runs.isRetryable,
  isRunning: _aofApplication.execution.runs.isRunning,
  isStale: _aofApplication.execution.runs.isStale,
  mapVendorTokensToBuckets: _aofApplication.execution.runs.mapVendorTokensToBuckets,
  openRunAsk: _aofApplication.execution.runs.openRunAsk,
  parkRunAsk: _aofApplication.execution.runs.parkRunAsk,
  parseResumeAfter: _aofApplication.execution.runs.parseResumeAfter,
  priceVendorTokens: _aofApplication.execution.runs.priceVendorTokens,
  pruneRun: _aofApplication.execution.runs.pruneRun,
  readRuns: _aofApplication.execution.runs.readRuns,
  reclaimRun: _aofApplication.execution.runs.reclaimRun,
  reclaimStaleRuns: _aofApplication.execution.runs.reclaimStaleRuns,
  recordAnchorReading: _aofApplication.execution.runs.recordAnchorReading,
  recordAnswers: _aofApplication.execution.runs.recordAnswers,
  recordSessionId: _aofApplication.execution.runs.recordSessionId,
  retryReadiness: _aofApplication.execution.runs.retryReadiness,
  retryRun: _aofApplication.execution.runs.retryRun,
  rewriteRunItemRef: _aofApplication.execution.runs.rewriteRunItemRef,
  runNodeRecordPath: _aofApplication.execution.runs.runNodeRecordPath,
  runRecordPath: _aofApplication.execution.runs.runRecordPath,
  runsDir: _aofApplication.execution.runs.runsDir,
  settleRun: _aofApplication.execution.runs.settleRun,
  settleRunFromVendor: _aofApplication.execution.runs.settleRunFromVendor,
  staleRunningRuns: _aofApplication.execution.runs.staleRunningRuns,
  startRun: _aofApplication.execution.runs.startRun,
  shouldRetry: _aofApplication.execution.runs.shouldRetry,
}));
        const now = "2026-06-30T12:00:00.000Z";
        const fresh = isoAgo(now, 1000); // 1s old — well under the threshold
        const stale = isoAgo(now, 600000); // 10min old — well over the threshold

        const kinds = ["fresh-heartbeat running", "queued", "done", "failed", "cancelled"];
        for (const kind of kinds) {
          const item = await milestoneItem(workDir, { slug: `sib-${kind.replace(/\s+/g, "-")}` });
          // the stale running run that WILL be reclaimed
          const staleRun = await writeRecord(item, { runId: "20260630T000000000Z-0000", state: "running", heartbeatAt: stale, updatedAt: stale });
          // the sibling that must be byte-unchanged
          const sibling = await writeSibling(item, kind, fresh);
          const siblingBefore = await readFileBytes(item, sibling.runId);

          await reclaimStaleRuns([item], { now, stalenessThreshold: 60000 });

          const runs = await readRuns(item);
          const staleAfter = runs.find((r) => r.runId === staleRun.runId);
          assert.equal(staleAfter.state, "failed", `[${kind}] the stale running run became failed`);
          assert.equal(await readFileBytes(item, sibling.runId), siblingBefore, `[${kind}] the sibling run is byte-unchanged`);
        }

        // build a sibling record of the given kind, distinct runId from the stale run
        async function writeSibling(item, kind, freshStamp) {
          switch (kind) {
            case "fresh-heartbeat running":
              return writeRecord(item, { runId: "20260630T000000000Z-0001", state: "running", heartbeatAt: freshStamp, updatedAt: freshStamp });
            case "queued":
              return writeRecord(item, { runId: "20260630T000000000Z-0001", state: "queued", outcome: null, heartbeatAt: null, updatedAt: freshStamp });
            case "done":
              return writeRecord(item, { runId: "20260630T000000000Z-0001", state: "done", outcome: "done", updatedAt: freshStamp });
            case "failed":
              return writeRecord(item, { runId: "20260630T000000000Z-0001", state: "failed", outcome: "failed", failureReason: "agent_error", updatedAt: freshStamp });
            case "cancelled":
              return writeRecord(item, { runId: "20260630T000000000Z-0001", state: "cancelled", outcome: "cancelled", updatedAt: freshStamp });
            default:
              throw new Error(`unknown sibling kind: ${kind}`);
          }
        }
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    },
  },
  // ── Scenario: the scan walks the supplied item list by path, scanning each item's runs/ and no others ──
  {
    name: "run-heartbeat-reclaim/03 the scan walks the supplied item list by path, scanning each item's runs/ and no others",
    async run() {
      const { repo, workDir } = await makeRepo();
      try {
        const { reclaimStaleRuns, readRuns } = await Promise.resolve(Object.freeze({
  COST_SOURCES: _aofApplication.execution.runs.COST_SOURCES,
  DEFAULT_PARK_MINUTES: _aofApplication.execution.runs.DEFAULT_PARK_MINUTES,
  EXIT_REASONS: _aofApplication.execution.runs.EXIT_REASONS,
  PRICE_TABLE_VERSION: _aofApplication.execution.runs.PRICE_TABLE_VERSION,
  SPEND_ENVELOPE_KEYS: _aofApplication.execution.runs.SPEND_ENVELOPE_KEYS,
  TOKEN_BUCKET_KEYS: _aofApplication.execution.runs.TOKEN_BUCKET_KEYS,
  answerRunAsk: _aofApplication.execution.runs.answerRunAsk,
  applyTransition: _aofApplication.execution.runs.applyTransition,
  completeRun: _aofApplication.execution.runs.completeRun,
  heartbeat: _aofApplication.execution.runs.heartbeat,
  isLegalTransition: _aofApplication.execution.runs.isLegalTransition,
  isRetryable: _aofApplication.execution.runs.isRetryable,
  isRunning: _aofApplication.execution.runs.isRunning,
  isStale: _aofApplication.execution.runs.isStale,
  mapVendorTokensToBuckets: _aofApplication.execution.runs.mapVendorTokensToBuckets,
  openRunAsk: _aofApplication.execution.runs.openRunAsk,
  parkRunAsk: _aofApplication.execution.runs.parkRunAsk,
  parseResumeAfter: _aofApplication.execution.runs.parseResumeAfter,
  priceVendorTokens: _aofApplication.execution.runs.priceVendorTokens,
  pruneRun: _aofApplication.execution.runs.pruneRun,
  readRuns: _aofApplication.execution.runs.readRuns,
  reclaimRun: _aofApplication.execution.runs.reclaimRun,
  reclaimStaleRuns: _aofApplication.execution.runs.reclaimStaleRuns,
  recordAnchorReading: _aofApplication.execution.runs.recordAnchorReading,
  recordAnswers: _aofApplication.execution.runs.recordAnswers,
  recordSessionId: _aofApplication.execution.runs.recordSessionId,
  retryReadiness: _aofApplication.execution.runs.retryReadiness,
  retryRun: _aofApplication.execution.runs.retryRun,
  rewriteRunItemRef: _aofApplication.execution.runs.rewriteRunItemRef,
  runNodeRecordPath: _aofApplication.execution.runs.runNodeRecordPath,
  runRecordPath: _aofApplication.execution.runs.runRecordPath,
  runsDir: _aofApplication.execution.runs.runsDir,
  settleRun: _aofApplication.execution.runs.settleRun,
  settleRunFromVendor: _aofApplication.execution.runs.settleRunFromVendor,
  staleRunningRuns: _aofApplication.execution.runs.staleRunningRuns,
  startRun: _aofApplication.execution.runs.startRun,
  shouldRetry: _aofApplication.execution.runs.shouldRetry,
}));
        const now = "2026-06-30T12:00:00.000Z";
        const stale = isoAgo(now, 600000);

        const item20 = await milestoneItem(workDir, { number: "20", slug: "autonomous-run-resilience" });
        const item21 = await milestoneItem(workDir, { number: "21", slug: "board-run-observability" });
        const item19 = await milestoneItem(workDir, { number: "19", slug: "work-run-lifecycle" });

        await writeRecord(item20, { runId: "20260630T000000000Z-0000", state: "running", heartbeatAt: stale, updatedAt: stale });
        await writeRecord(item21, { runId: "20260630T000000000Z-0000", state: "running", heartbeatAt: stale, updatedAt: stale });
        await writeRecord(item19, { runId: "20260630T000000000Z-0000", state: "running", heartbeatAt: stale, updatedAt: stale });
        const item19Before = await readFileBytes(item19, "20260630T000000000Z-0000");

        // scan ONLY item 20 + item 21 — item 19 is not in the list
        await reclaimStaleRuns([item20, item21], { now, stalenessThreshold: 60000 });

        assert.equal((await readRuns(item20))[0].state, "failed", "item 20's stale run became failed");
        assert.equal((await readRuns(item21))[0].state, "failed", "item 21's stale run became failed");
        // item 19, not in the scanned list, is byte-unchanged
        assert.equal(await readFileBytes(item19, "20260630T000000000Z-0000"), item19Before, "item 19's stale run is byte-unchanged because it was not in the scanned list");
        assert.equal((await readRuns(item19))[0].state, "running", "item 19's run is still running (never scanned)");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    },
  },
  // ── Scenario: a scan with no stale running run writes nothing and raises nothing ──
  {
    name: "run-heartbeat-reclaim/03 a scan with no stale running run writes nothing and raises nothing",
    async run() {
      const { repo, workDir } = await makeRepo();
      try {
        const { reclaimStaleRuns, readRuns } = await Promise.resolve(Object.freeze({
  COST_SOURCES: _aofApplication.execution.runs.COST_SOURCES,
  DEFAULT_PARK_MINUTES: _aofApplication.execution.runs.DEFAULT_PARK_MINUTES,
  EXIT_REASONS: _aofApplication.execution.runs.EXIT_REASONS,
  PRICE_TABLE_VERSION: _aofApplication.execution.runs.PRICE_TABLE_VERSION,
  SPEND_ENVELOPE_KEYS: _aofApplication.execution.runs.SPEND_ENVELOPE_KEYS,
  TOKEN_BUCKET_KEYS: _aofApplication.execution.runs.TOKEN_BUCKET_KEYS,
  answerRunAsk: _aofApplication.execution.runs.answerRunAsk,
  applyTransition: _aofApplication.execution.runs.applyTransition,
  completeRun: _aofApplication.execution.runs.completeRun,
  heartbeat: _aofApplication.execution.runs.heartbeat,
  isLegalTransition: _aofApplication.execution.runs.isLegalTransition,
  isRetryable: _aofApplication.execution.runs.isRetryable,
  isRunning: _aofApplication.execution.runs.isRunning,
  isStale: _aofApplication.execution.runs.isStale,
  mapVendorTokensToBuckets: _aofApplication.execution.runs.mapVendorTokensToBuckets,
  openRunAsk: _aofApplication.execution.runs.openRunAsk,
  parkRunAsk: _aofApplication.execution.runs.parkRunAsk,
  parseResumeAfter: _aofApplication.execution.runs.parseResumeAfter,
  priceVendorTokens: _aofApplication.execution.runs.priceVendorTokens,
  pruneRun: _aofApplication.execution.runs.pruneRun,
  readRuns: _aofApplication.execution.runs.readRuns,
  reclaimRun: _aofApplication.execution.runs.reclaimRun,
  reclaimStaleRuns: _aofApplication.execution.runs.reclaimStaleRuns,
  recordAnchorReading: _aofApplication.execution.runs.recordAnchorReading,
  recordAnswers: _aofApplication.execution.runs.recordAnswers,
  recordSessionId: _aofApplication.execution.runs.recordSessionId,
  retryReadiness: _aofApplication.execution.runs.retryReadiness,
  retryRun: _aofApplication.execution.runs.retryRun,
  rewriteRunItemRef: _aofApplication.execution.runs.rewriteRunItemRef,
  runNodeRecordPath: _aofApplication.execution.runs.runNodeRecordPath,
  runRecordPath: _aofApplication.execution.runs.runRecordPath,
  runsDir: _aofApplication.execution.runs.runsDir,
  settleRun: _aofApplication.execution.runs.settleRun,
  settleRunFromVendor: _aofApplication.execution.runs.settleRunFromVendor,
  staleRunningRuns: _aofApplication.execution.runs.staleRunningRuns,
  startRun: _aofApplication.execution.runs.startRun,
  shouldRetry: _aofApplication.execution.runs.shouldRetry,
}));
        const now = "2026-06-30T12:00:00.000Z";
        const fresh = isoAgo(now, 1000);

        const item = await milestoneItem(workDir);
        const live = await writeRecord(item, { runId: "20260630T000000000Z-0000", state: "running", heartbeatAt: fresh, updatedAt: fresh });
        const done = await writeRecord(item, { runId: "20260630T000000000Z-0001", state: "done", outcome: "done", updatedAt: fresh });
        const liveBefore = await readFileBytes(item, live.runId);
        const doneBefore = await readFileBytes(item, done.runId);

        let reclaimed;
        await assert.doesNotReject(async () => {
          reclaimed = await reclaimStaleRuns([item], { now, stalenessThreshold: 60000 });
        }, "the all-healthy scan raises no error");
        assert.deepEqual(reclaimed, [], "the all-healthy scan reclaims nothing");
        // no run record under item 20 is changed
        assert.equal(await readFileBytes(item, live.runId), liveBefore, "the fresh-heartbeat running run is byte-unchanged");
        assert.equal(await readFileBytes(item, done.runId), doneBefore, "the done run is byte-unchanged");

        // an EMPTY scan is likewise a clean no-op
        const emptyItem = await milestoneItem(workDir, { slug: "empty" });
        let emptyReclaimed;
        await assert.doesNotReject(async () => {
          emptyReclaimed = await reclaimStaleRuns([emptyItem], { now, stalenessThreshold: 60000 });
        }, "an empty scan raises no error");
        assert.deepEqual(emptyReclaimed, [], "an empty scan reclaims nothing");
        assert.deepEqual(await readRuns(emptyItem), [], "the empty item still has no runs");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    },
  },
  // ── THE OWNER HORIZON (2026-11-17): what a caller KNOWS about dead owners, beside the threshold ──
  //
  // A loop that died with its machine left `running` records inside their heartbeat window, and a
  // resume within it reclaimed nothing. The scan takes an optional `{ node, beforeMs }`: a run THIS
  // node minted and that was last alive before the horizon has no owner, however fresh its heartbeat.
  {
    name: "run-heartbeat-reclaim — an owner horizon admits only this node's runs last alive before it, and only one loop's when it names one (eleven rows)",
    async run() {
      const { staleRunningRuns } = _aofApplication.execution.runs;
      const now = "2026-11-17T21:31:00.000Z";
      const horizonAt = "2026-11-17T21:24:36.000Z"; // the restart
      const before = "2026-11-17T21:23:25.000Z"; // a beat the restart ended: 7.5 minutes old at `now`
      const after = "2026-11-17T21:30:00.000Z"; // a beat after it
      const FIFTEEN_MIN = 15 * 60 * 1000;
      const horizon = (node) => ({ node, beforeMs: Date.parse(horizonAt) });
      const rows = [
        // label, the record's liveness and node, the horizon, admitted?, by the horizon?
        ["no horizon: the fresh run is left, as before", { heartbeatAt: before, node: "node-a" }, undefined, false, false],
        ["this node's run, last alive before the horizon", { heartbeatAt: before, node: "node-a" }, horizon("node-a"), true, true],
        ["this node's run, alive after the horizon", { heartbeatAt: after, node: "node-a" }, horizon("node-a"), false, false],
        ["a run alive AT the horizon is not behind it", { heartbeatAt: horizonAt, node: "node-a" }, horizon("node-a"), false, false],
        ["another node's run is never matched", { heartbeatAt: before, node: "node-b" }, horizon("node-a"), false, false],
        ["an absent node matches only an absent node", { heartbeatAt: before, node: null }, horizon(null), true, true],
        ["a named node never matches an absent one", { heartbeatAt: before, node: null }, horizon("node-a"), false, false],
        ["a never-beat run falls back to updatedAt", { heartbeatAt: null, updatedAt: before, node: "node-a" }, horizon("node-a"), true, true],
        // A horizon that names ONE loop is behind that loop's runs alone (the operator's `--reclaim`).
        ["the named loop's own run", { heartbeatAt: before, node: "node-a", brief: { loop: { loopRunId: "L1" } } }, { ...horizon("node-a"), loopRunId: "L1" }, true, true],
        ["another loop's run is not the named loop's", { heartbeatAt: before, node: "node-a", brief: { loop: { loopRunId: "L2" } } }, { ...horizon("node-a"), loopRunId: "L1" }, false, false],
        ["a run with no declaration is no loop's", { heartbeatAt: before, node: "node-a" }, { ...horizon("node-a"), loopRunId: "L1" }, false, false],
      ];
      for (const [label, liveness, ownerHorizon, admitted, byHorizon] of rows) {
        const { repo, workDir } = await makeRepo();
        try {
          const item = await milestoneItem(workDir);
          const record = await writeRecord(item, { runId: "20261117T185756777Z-0001", state: "running", updatedAt: after, ...liveness });
          const candidates = await staleRunningRuns([item], { now, stalenessThreshold: FIFTEEN_MIN, ...(ownerHorizon === undefined ? {} : { ownerHorizon }) });
          assert.deepEqual(candidates.map((run) => run.runId), admitted ? [record.runId] : [], label);
          if (admitted) assert.equal(candidates[0].ownerGone === true, byHorizon, `${label}: marked as admitted by the horizon`);
        } finally {
          await rm(repo, { recursive: true, force: true });
        }
      }
    },
  },
  {
    name: "run-heartbeat-reclaim — a run the threshold already calls stale is not marked ownerGone, a waiting run stays exempt, and the reclaim settles a horizon run on the one edge",
    async run() {
      const { reclaimStaleRuns, staleRunningRuns } = _aofApplication.execution.runs;
      const { repo, workDir } = await makeRepo();
      try {
        const now = "2026-11-17T21:31:00.000Z";
        const ownerHorizon = { node: null, beforeMs: Date.parse("2026-11-17T21:24:36.000Z") };
        const fresh = "2026-11-17T21:23:25.000Z";
        const old = "2026-11-17T20:13:41.000Z";
        const stale = await milestoneItem(workDir, { number: "21", slug: "stale" });
        await writeRecord(stale, { runId: "20261117T185824868Z-0000", heartbeatAt: old, updatedAt: old });
        const [byThreshold] = await staleRunningRuns([stale], { now, stalenessThreshold: 15 * 60 * 1000, ownerHorizon });
        assert.equal(byThreshold.ownerGone, undefined, "stale on its own heartbeat: the horizon added nothing");

        const waiting = await milestoneItem(workDir, { number: "22", slug: "waiting" });
        await writeRecord(waiting, { runId: "20261117T190000000Z-0000", heartbeatAt: fresh, updatedAt: fresh, asks: [{ question: "Q", phase: "build", askedAt: fresh, parkedAt: null, answer: null, answeredAt: null, by: null }] });
        assert.deepEqual(await staleRunningRuns([waiting], { now, stalenessThreshold: 15 * 60 * 1000, ownerHorizon }), [], "a run waiting on a human is re-entered, never reclaimed (131/ADR-003 §3)");

        const item = await milestoneItem(workDir, { number: "23", slug: "fresh" });
        const record = await writeRecord(item, { runId: "20261117T185756777Z-0001", heartbeatAt: fresh, updatedAt: fresh });
        assert.deepEqual(await reclaimStaleRuns([item], { now, stalenessThreshold: 15 * 60 * 1000 }), [], "without the horizon the fresh run is left");
        const [reclaimed] = await reclaimStaleRuns([item], { now, stalenessThreshold: 15 * 60 * 1000, ownerHorizon });
        assert.equal(reclaimed.run.runId, record.runId);
        assert.equal(reclaimed.run.state, "failed");
        assert.equal(reclaimed.run.failureReason, "runtime_offline", "retryable, as every reclaim is");
        assert.equal(reclaimed.run.reclaimedAt, now);
        assert.equal(reclaimed.run.heartbeatAt, fresh, "the last beat is kept");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    },
  },
  ...runWaitTests(),
  ...doneItemSweepTests(),
];

// ── milestone 131 / story 01, task 05 — A RUN WAITING ON A HUMAN IS NOT RECLAIMED, AND THE WAIT IS
// CHARGED TO NO ATTEMPT (131/ADR-003 §3-§4, ADR-001 §4). The scan's skip is asked of the store's
// one pure scan, which every sweep selects through; the charge of `attemptElapsedMs`, the pure
// engine, over records it is handed. Built inside a hoisted function so the array above can
// spread it without a TDZ.
function runWaitTests() {
  const NOW = "2026-09-23T14:00:00.000Z";
  const FIVE_MIN = 300000;
  const at = (hhmm) => `2026-09-23T${hhmm}:00.000Z`;
  const BY = { actor: "you", via: "cli", node: "node-7297" };
  const entry = (from, { parked = null, answered = null } = {}) => ({
    question: "Q", phase: "build", askedAt: from, parkedAt: parked, answer: answered == null ? null : "b", answeredAt: answered, by: answered == null ? null : BY,
  });
  const OPEN = entry(at("10:30"));
  const PARKED = entry(at("10:30"), { parked: at("11:00") });
  const ANSWERED = entry(at("10:30"), { answered: at("11:00") });
  const RUN_ID = "20260923T100000000Z-0000";

  async function withItem(fn) {
    const { repo, workDir } = await makeRepo();
    try {
      return await fn(await milestoneItem(workDir, { number: "131", slug: "the-human-in-the-loop" }));
    } finally {
      await rm(repo, { recursive: true, force: true });
    }
  }
  const staleRunning = (asks, over = {}) => ({
    runId: RUN_ID, state: "running", createdAt: at("10:00"), updatedAt: at("10:01"), heartbeatAt: at("10:01"),
    node: null, resumeAfter: null, spend: null, ...(asks === undefined ? {} : { asks }), ...over,
  });

  return [
    {
      name: "131/01 task05 — the stale scan skips a run waiting on an unanswered last ask, and only that run (eleven rows)",
      async run() {
        const { staleRunningRuns } = await Promise.resolve(Object.freeze({
  COST_SOURCES: _aofApplication.execution.runs.COST_SOURCES,
  DEFAULT_PARK_MINUTES: _aofApplication.execution.runs.DEFAULT_PARK_MINUTES,
  EXIT_REASONS: _aofApplication.execution.runs.EXIT_REASONS,
  PRICE_TABLE_VERSION: _aofApplication.execution.runs.PRICE_TABLE_VERSION,
  SPEND_ENVELOPE_KEYS: _aofApplication.execution.runs.SPEND_ENVELOPE_KEYS,
  TOKEN_BUCKET_KEYS: _aofApplication.execution.runs.TOKEN_BUCKET_KEYS,
  answerRunAsk: _aofApplication.execution.runs.answerRunAsk,
  applyTransition: _aofApplication.execution.runs.applyTransition,
  completeRun: _aofApplication.execution.runs.completeRun,
  heartbeat: _aofApplication.execution.runs.heartbeat,
  isLegalTransition: _aofApplication.execution.runs.isLegalTransition,
  isRetryable: _aofApplication.execution.runs.isRetryable,
  isRunning: _aofApplication.execution.runs.isRunning,
  isStale: _aofApplication.execution.runs.isStale,
  mapVendorTokensToBuckets: _aofApplication.execution.runs.mapVendorTokensToBuckets,
  openRunAsk: _aofApplication.execution.runs.openRunAsk,
  parkRunAsk: _aofApplication.execution.runs.parkRunAsk,
  parseResumeAfter: _aofApplication.execution.runs.parseResumeAfter,
  priceVendorTokens: _aofApplication.execution.runs.priceVendorTokens,
  pruneRun: _aofApplication.execution.runs.pruneRun,
  readRuns: _aofApplication.execution.runs.readRuns,
  reclaimRun: _aofApplication.execution.runs.reclaimRun,
  reclaimStaleRuns: _aofApplication.execution.runs.reclaimStaleRuns,
  recordAnchorReading: _aofApplication.execution.runs.recordAnchorReading,
  recordAnswers: _aofApplication.execution.runs.recordAnswers,
  recordSessionId: _aofApplication.execution.runs.recordSessionId,
  retryReadiness: _aofApplication.execution.runs.retryReadiness,
  retryRun: _aofApplication.execution.runs.retryRun,
  rewriteRunItemRef: _aofApplication.execution.runs.rewriteRunItemRef,
  runNodeRecordPath: _aofApplication.execution.runs.runNodeRecordPath,
  runRecordPath: _aofApplication.execution.runs.runRecordPath,
  runsDir: _aofApplication.execution.runs.runsDir,
  settleRun: _aofApplication.execution.runs.settleRun,
  settleRunFromVendor: _aofApplication.execution.runs.settleRunFromVendor,
  staleRunningRuns: _aofApplication.execution.runs.staleRunningRuns,
  startRun: _aofApplication.execution.runs.startRun,
  shouldRetry: _aofApplication.execution.runs.shouldRetry,
}));
        const rows = [
          ["[]", [], true],
          ["one entry, open", [OPEN], false],
          ["one entry, parked and unanswered", [PARKED], false],
          ["one entry, answered", [ANSWERED], true],
          ["an answered entry, then an open entry", [ANSWERED, OPEN], false],
          ["absent (a sixteen-key record)", undefined, true],
          ['"x" (read forward as [])', "x", true],
          ["[null]", [null], true],
          ["an open entry, then an answered entry", [OPEN, ANSWERED], true],
          ["two answered entries", [ANSWERED, ANSWERED], true],
          ["an answered entry, then a parked, unanswered entry", [ANSWERED, PARKED], false],
        ];
        await withItem(async (item) => {
          for (const [label, asks, selected] of rows) {
            await writeRecord(item, staleRunning(asks));
            const picked = await staleRunningRuns([item], { now: NOW, stalenessThreshold: FIVE_MIN });
            assert.equal(picked.some((run) => run.runId === RUN_ID), selected, `asks ${label}`);
          }
          for (const [label, over] of [
            ["running, last beat at 13:58", { heartbeatAt: at("13:58"), updatedAt: at("13:58") }],
            ["settled done", { state: "done", outcome: "done" }],
            ["settled failed / runtime_offline", { state: "failed", outcome: "failed", failureReason: "runtime_offline" }],
          ]) {
            await writeRecord(item, staleRunning([OPEN], over));
            assert.deepEqual(await staleRunningRuns([item], { now: NOW, stalenessThreshold: FIVE_MIN }), [], `${label}: not selected`);
          }
        });
      },
    },
    {
      name: "131/01 task05 — every sweep inherits the skip and leaves a waiting run byte-unchanged; once answered, the same sweep reclaims it",
      async run() {
        const { reclaimStaleRuns, answerRunAsk, readRuns } = await Promise.resolve(Object.freeze({
  COST_SOURCES: _aofApplication.execution.runs.COST_SOURCES,
  DEFAULT_PARK_MINUTES: _aofApplication.execution.runs.DEFAULT_PARK_MINUTES,
  EXIT_REASONS: _aofApplication.execution.runs.EXIT_REASONS,
  PRICE_TABLE_VERSION: _aofApplication.execution.runs.PRICE_TABLE_VERSION,
  SPEND_ENVELOPE_KEYS: _aofApplication.execution.runs.SPEND_ENVELOPE_KEYS,
  TOKEN_BUCKET_KEYS: _aofApplication.execution.runs.TOKEN_BUCKET_KEYS,
  answerRunAsk: _aofApplication.execution.runs.answerRunAsk,
  applyTransition: _aofApplication.execution.runs.applyTransition,
  completeRun: _aofApplication.execution.runs.completeRun,
  heartbeat: _aofApplication.execution.runs.heartbeat,
  isLegalTransition: _aofApplication.execution.runs.isLegalTransition,
  isRetryable: _aofApplication.execution.runs.isRetryable,
  isRunning: _aofApplication.execution.runs.isRunning,
  isStale: _aofApplication.execution.runs.isStale,
  mapVendorTokensToBuckets: _aofApplication.execution.runs.mapVendorTokensToBuckets,
  openRunAsk: _aofApplication.execution.runs.openRunAsk,
  parkRunAsk: _aofApplication.execution.runs.parkRunAsk,
  parseResumeAfter: _aofApplication.execution.runs.parseResumeAfter,
  priceVendorTokens: _aofApplication.execution.runs.priceVendorTokens,
  pruneRun: _aofApplication.execution.runs.pruneRun,
  readRuns: _aofApplication.execution.runs.readRuns,
  reclaimRun: _aofApplication.execution.runs.reclaimRun,
  reclaimStaleRuns: _aofApplication.execution.runs.reclaimStaleRuns,
  recordAnchorReading: _aofApplication.execution.runs.recordAnchorReading,
  recordAnswers: _aofApplication.execution.runs.recordAnswers,
  recordSessionId: _aofApplication.execution.runs.recordSessionId,
  retryReadiness: _aofApplication.execution.runs.retryReadiness,
  retryRun: _aofApplication.execution.runs.retryRun,
  rewriteRunItemRef: _aofApplication.execution.runs.rewriteRunItemRef,
  runNodeRecordPath: _aofApplication.execution.runs.runNodeRecordPath,
  runRecordPath: _aofApplication.execution.runs.runRecordPath,
  runsDir: _aofApplication.execution.runs.runsDir,
  settleRun: _aofApplication.execution.runs.settleRun,
  settleRunFromVendor: _aofApplication.execution.runs.settleRunFromVendor,
  staleRunningRuns: _aofApplication.execution.runs.staleRunningRuns,
  startRun: _aofApplication.execution.runs.startRun,
  shouldRetry: _aofApplication.execution.runs.shouldRetry,
}));
        const { transitionStaleRunsReclaimed } = await Promise.resolve(Object.freeze({
  transitionRunStart: _aofApplication.execution.transitions.transitionRunStart,
  transitionRunComplete: _aofApplication.execution.transitions.transitionRunComplete,
  transitionRunReclaimed: _aofApplication.execution.transitions.transitionRunReclaimed,
  transitionStaleRunsReclaimed: _aofApplication.execution.transitions.transitionStaleRunsReclaimed,
}));
        await withItem(async (item) => {
          for (const [label, asks, sweep] of [
            ["open / reclaimStaleRuns", [OPEN], () => reclaimStaleRuns([item], { now: NOW, stalenessThreshold: FIVE_MIN })],
            ["parked / reclaimStaleRuns", [PARKED], () => reclaimStaleRuns([item], { now: NOW, stalenessThreshold: FIVE_MIN })],
            ["parked / transitionStaleRunsReclaimed", [PARKED], () => transitionStaleRunsReclaimed([item], { now: NOW, stalenessThreshold: FIVE_MIN })],
            ["open / transitionStaleRunsReclaimed", [OPEN], () => transitionStaleRunsReclaimed([item], { now: NOW, stalenessThreshold: FIVE_MIN })],
          ]) {
            await writeRecord(item, staleRunning(asks));
            const before = await readFileBytes(item, RUN_ID);
            assert.deepEqual(await sweep(), [], `${label}: reclaims nothing`);
            assert.equal(await readFileBytes(item, RUN_ID), before, `${label}: the record is byte-unchanged`);
          }

          // The last row left R running with an OPEN ask and a 10:01 beat. The answer does not
          // refresh its liveness, so the same sweep now reclaims it.
          await answerRunAsk(item, RUN_ID, { answer: "b", by: BY, now: at("13:59") });
          const settled = await transitionStaleRunsReclaimed([item], { now: NOW, stalenessThreshold: FIVE_MIN });
          assert.equal(settled.length, 1, "the answered run is reclaimed");
          const [run] = await readRuns(item);
          assert.equal(run.state, "failed");
          assert.equal(run.failureReason, "runtime_offline");
        });
      },
    },
    {
      name: "131/01 task05 — the wait is charged to nobody: a three-hour answered wait, and an interval that ends at the answer, the park or now, clipped to the attempt",
      async run() {
        const { attemptElapsedMs } = await import("@aof/work-loop/engine");
        const record = (over) => ({ runId: RUN_ID, createdAt: at("10:00"), updatedAt: at("10:00"), heartbeatAt: null, reclaimedAt: null, state: "running", ...over });
        const doneAt = (hhmm) => ({ state: "done", updatedAt: at(hhmm) });

        const waited = record({ ...doneAt("13:30"), asks: [entry(at("10:15"), { answered: at("13:15") })] });
        assert.equal(attemptElapsedMs({ record: waited, now: NOW }), 30 * 60 * 1000, "the three answered hours are removed");

        for (const [label, over, ms] of [
          ["running, still open from 12:00", { asks: [entry(at("12:00"))] }, 2 * 60 * 60 * 1000],
          ["running, parked 12:00→13:00", { asks: [entry(at("12:00"), { parked: at("13:00") })] }, 3 * 60 * 60 * 1000],
          ["settled at 11:00, open from 10:30", { ...doneAt("11:00"), asks: [entry(at("10:30"))] }, 30 * 60 * 1000],
        ]) {
          assert.equal(attemptElapsedMs({ record: record(over), now: NOW }), ms, label);
        }
      },
    },
    {
      name: "131/01 task05 — intervals are clipped to the attempt, merged, and never charged twice (fourteen rows)",
      async run() {
        const { attemptElapsedMs } = await import("@aof/work-loop/engine");
        const { isStale } = await Promise.resolve(Object.freeze({
  COST_SOURCES: _aofApplication.execution.runs.COST_SOURCES,
  DEFAULT_PARK_MINUTES: _aofApplication.execution.runs.DEFAULT_PARK_MINUTES,
  EXIT_REASONS: _aofApplication.execution.runs.EXIT_REASONS,
  PRICE_TABLE_VERSION: _aofApplication.execution.runs.PRICE_TABLE_VERSION,
  SPEND_ENVELOPE_KEYS: _aofApplication.execution.runs.SPEND_ENVELOPE_KEYS,
  TOKEN_BUCKET_KEYS: _aofApplication.execution.runs.TOKEN_BUCKET_KEYS,
  answerRunAsk: _aofApplication.execution.runs.answerRunAsk,
  applyTransition: _aofApplication.execution.runs.applyTransition,
  completeRun: _aofApplication.execution.runs.completeRun,
  heartbeat: _aofApplication.execution.runs.heartbeat,
  isLegalTransition: _aofApplication.execution.runs.isLegalTransition,
  isRetryable: _aofApplication.execution.runs.isRetryable,
  isRunning: _aofApplication.execution.runs.isRunning,
  isStale: _aofApplication.execution.runs.isStale,
  mapVendorTokensToBuckets: _aofApplication.execution.runs.mapVendorTokensToBuckets,
  openRunAsk: _aofApplication.execution.runs.openRunAsk,
  parkRunAsk: _aofApplication.execution.runs.parkRunAsk,
  parseResumeAfter: _aofApplication.execution.runs.parseResumeAfter,
  priceVendorTokens: _aofApplication.execution.runs.priceVendorTokens,
  pruneRun: _aofApplication.execution.runs.pruneRun,
  readRuns: _aofApplication.execution.runs.readRuns,
  reclaimRun: _aofApplication.execution.runs.reclaimRun,
  reclaimStaleRuns: _aofApplication.execution.runs.reclaimStaleRuns,
  recordAnchorReading: _aofApplication.execution.runs.recordAnchorReading,
  recordAnswers: _aofApplication.execution.runs.recordAnswers,
  recordSessionId: _aofApplication.execution.runs.recordSessionId,
  retryReadiness: _aofApplication.execution.runs.retryReadiness,
  retryRun: _aofApplication.execution.runs.retryRun,
  rewriteRunItemRef: _aofApplication.execution.runs.rewriteRunItemRef,
  runNodeRecordPath: _aofApplication.execution.runs.runNodeRecordPath,
  runRecordPath: _aofApplication.execution.runs.runRecordPath,
  runsDir: _aofApplication.execution.runs.runsDir,
  settleRun: _aofApplication.execution.runs.settleRun,
  settleRunFromVendor: _aofApplication.execution.runs.settleRunFromVendor,
  staleRunningRuns: _aofApplication.execution.runs.staleRunningRuns,
  startRun: _aofApplication.execution.runs.startRun,
  shouldRetry: _aofApplication.execution.runs.shouldRetry,
}));
        const record = (over) => ({ runId: RUN_ID, createdAt: at("10:00"), updatedAt: at("10:00"), heartbeatAt: null, reclaimedAt: null, state: "running", ...over });
        const rows = [
          ["09:00 answered 10:30", [entry(at("09:00"), { answered: at("10:30") })], {}, 12600000],
          ["09:00 still open", [entry(at("09:00"))], {}, 0],
          ["11-12 and 11:30-12:30", [entry(at("11:00"), { answered: at("12:00") }), entry(at("11:30"), { answered: at("12:30") })], {}, 9000000],
          ["11-13 and 11:30-12", [entry(at("11:00"), { answered: at("13:00") }), entry(at("11:30"), { answered: at("12:00") })], {}, 7200000],
          ["10:15-10:45 and 12-12:30", [entry(at("10:15"), { answered: at("10:45") }), entry(at("12:00"), { answered: at("12:30") })], {}, 10800000],
          ["11-12 answered, 13 open", [entry(at("11:00"), { answered: at("12:00") }), entry(at("13:00"))], {}, 7200000],
          ["12 parked 13 answered 13:30", [entry(at("12:00"), { parked: at("13:00"), answered: at("13:30") })], {}, 9000000],
          ["askedAt not-a-date", [{ ...entry("not-a-date", { answered: at("12:00") }) }], {}, 14400000],
          ["askedAt null", [{ ...entry(null, { answered: at("12:00") }) }], {}, 14400000],
          ["answeredAt garbage", [{ ...entry(at("12:00")), answeredAt: "garbage" }], {}, 14400000],
          ["12 answered at 11", [entry(at("12:00"), { answered: at("11:00") })], {}, 14400000],
          ["settled 11, 13-13:30", [entry(at("13:00"), { answered: at("13:30") })], { state: "done", updatedAt: at("11:00") }, 3600000],
        ];
        for (const [label, asks, over, ms] of rows) {
          assert.equal(attemptElapsedMs({ record: record({ asks, ...over }), now: NOW }), ms, label);
        }
        const staleRecord = record({ heartbeatAt: at("13:00"), updatedAt: at("13:00"), asks: [entry(at("12:00"), { parked: at("13:00") })] });
        assert.equal(attemptElapsedMs({ record: staleRecord, now: NOW, stalenessMs: FIVE_MIN, isStale }), 7200000, "stale: ends at its last beat");
        assert.equal(attemptElapsedMs({ record: record({ createdAt: "x", asks: [entry(at("12:00"))] }), now: NOW }), null, "an unreadable createdAt");
      },
    },
    {
      name: "131/01 task05 — an answered ask on an earlier attempt is not charged to the lineage, and a record without asks answers what it answered before",
      async run() {
        const { attemptElapsedMs, lineageElapsedMs } = await import("@aof/work-loop/engine");
        const one = { runId: "a1", createdAt: at("10:00"), updatedAt: at("11:00"), state: "failed", heartbeatAt: null, reclaimedAt: null, asks: [entry(at("10:15"), { answered: at("10:45") })] };
        const two = { runId: "a2", retryOf: "a1", createdAt: at("12:00"), updatedAt: at("13:00"), state: "done", heartbeatAt: null, reclaimedAt: null, asks: [] };
        assert.equal(lineageElapsedMs({ runs: [one, two], now: NOW }), 5400000);

        const plain = [
          { createdAt: at("10:00"), updatedAt: at("11:00"), state: "done" },
          { createdAt: at("10:00"), updatedAt: at("10:00"), state: "running" },
          { createdAt: at("10:00"), updatedAt: at("10:30"), state: "failed", reclaimedAt: at("13:00"), heartbeatAt: at("10:20") },
        ];
        for (const base of plain) {
          const without = attemptElapsedMs({ record: base, now: NOW });
          assert.equal(attemptElapsedMs({ record: { ...base, asks: [] }, now: NOW }), without, "asks: [] answers what an absent asks answers");
        }
        assert.equal(lineageElapsedMs({ runs: plain.map((r) => ({ ...r, asks: [] })), now: NOW }), lineageElapsedMs({ runs: plain, now: NOW }));
      },
    },
    {
      name: "131/01 task05 — the engine stays pure: src/work/loop.mjs has zero imports and reads no clock",
      async run() {
        const { stripComments } = await import("../support/source-slice.mjs");
        const source = stripComments(await readFile(new URL("../../packages/work-loop/src/engine.mjs", import.meta.url), "utf8"));
        assert.doesNotMatch(source, /^\s*import\s/mu, "zero import statements");
        assert.ok(!source.includes("Date.now(") && !source.includes("new Date("), "no Date.now( and no new Date(");
      },
    },
  ];
}

// ── milestone 228 / story 02, task 01 — THE RUN-START SWEEP REACHES ACCEPTED ITEMS (228/ADR-003 §2, §3).
// tasks/01_sweep-accepted-items-on-run-start.feature, driven through the REAL `work:run-start` over the
// item-lock fixture (a hermetic AOF_GLOBAL_HOME, so presence records never touch the real `~/.aof`).
// Hoisted for the same reason as `runWaitTests`.
function doneItemSweepTests() {
  const NOW = "2026-12-10T11:00:00.000Z";
  const THREE_DAYS = 3 * 24 * 3600 * 1000;
  const NODE = "node-6eb3";
  const stream = [
    { number: "222", status: "done" },
    { number: "228", status: "in-progress" },
    { number: "230", status: "in-progress" },
  ];
  const ask = { question: "Run the whole-tree gate?", phase: "verify", askedAt: "2026-12-07T13:59:30.000Z", parkedAt: null, answer: null, answeredAt: null, by: null };
  const withSweepFixture = (body, { mesh = true } = {}) => withItemLockFixture(async (fx) => {
    // The 30-minute heartbeat threshold the feature's Background states.
    const configPath = path.join(fx.root, ".aof", "aof.config.json");
    const config = JSON.parse(await readFile(configPath, "utf8"));
    config.work = { ...config.work, loop: { heartbeatMs: 30 * 60 * 1000 } };
    await writeFile(configPath, JSON.stringify(config, null, 2), "utf8");
    const workspace = await _aofApplication.loadWorkspace(fx.root, undefined, { env: fx.env });
    return body({ ...fx, workspace, ctx: { ...fx.ctx, workspace } });
  }, { stream, nodeId: NODE, mesh });
  const itemDir = (fx, number) => path.join(fx.workDir, `${number}_milestone_m${number}`);
  // Plants a `running` run directly (the mint's dedup refuses a second one), node-partitioned the way
  // the store places a peer's record: runs/<node>/<runId>.json, or flat when it has no node.
  async function plantRun(fx, number, { runId, node = null, asks = [], beatAgoMs = THREE_DAYS }) {
    const beat = new Date(Date.parse(NOW) - beatAgoMs).toISOString();
    const record = { runId, itemRef: number, state: "running", attempt: 1, outcome: null, sessionId: null, brief: {}, createdAt: beat, updatedAt: beat, failureReason: null, heartbeatAt: beat, retryOf: null, reclaimedAt: null, node, resumeAfter: null, spend: null, asks };
    const dir = node == null ? path.join(itemDir(fx, number), "runs") : path.join(itemDir(fx, number), "runs", node);
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, `${runId}.json`), JSON.stringify(record, null, 2), "utf8");
    return runId;
  }
  const publishPresence = async (fx, node, heartbeatAt) =>
    _aofApplication.mesh.presence.publishPresenceRecord(fx.workspace, node, { nodeId: node, heartbeatAt, activeRuns: [], aofVersion: "1.0.0" });
  const stateOf = async (fx, number, runId) => (await _aofApplication.execution.runs.readRuns({ ref: number, dir: itemDir(fx, number) })).find((run) => run.runId === runId);
  const statusLine = async (fx, number) => /^status: (.+)$/mu.exec(await readFile(path.join(itemDir(fx, number), "SPEC.md"), "utf8"))[1];
  const startOn = (fx, ref) => _aofApplication.invoke("work:run-start", { ref, now: NOW }, fx.ctx);
  const RUN = "20261207T135637180Z-0005";

  return [
    {
      name: "228/02 task01 E4 — a run-start on another item reclaims a foreign run on an accepted item, whose node has no presence record here",
      run: () => withSweepFixture(async (fx) => {
        await plantRun(fx, "222", { runId: RUN, node: "node-7297", asks: [ask] });
        const started = await startOn(fx, "228");
        assert.equal(started.state, "running", "228's new run is running");
        const reclaimed = await stateOf(fx, "222", RUN);
        assert.equal(reclaimed.state, "failed");
        assert.equal(reclaimed.failureReason, "runtime_offline");
        assert.equal(reclaimed.reclaimedAt, NOW);
        assert.equal(await statusLine(fx, "222"), "done", "the rollback reactor never moves a done item");
      }),
    },
    {
      name: "228/02 task01 E5 — a foreign run on an accepted item whose node is alive is left alone",
      run: () => withSweepFixture(async (fx) => {
        await plantRun(fx, "222", { runId: RUN, node: "node-a1b2" });
        await publishPresence(fx, "node-a1b2", new Date(Date.parse(NOW) - 60 * 1000).toISOString());
        await startOn(fx, "228");
        assert.equal((await stateOf(fx, "222", RUN)).state, "running");
      }),
    },
    {
      name: "228/02 task01 E6 — a foreign run on an item still in play stays hands-off",
      run: () => withSweepFixture(async (fx) => {
        // No open ask: the ask exemption must not be what keeps it, only the hands-off rule.
        await plantRun(fx, "230", { runId: RUN, node: "node-7297", asks: [] });
        await startOn(fx, "228");
        assert.equal((await stateOf(fx, "230", RUN)).state, "running");
        assert.equal(await statusLine(fx, "230"), "in-progress");
      }),
    },
    {
      name: "228/02 task01 E5 variant — on an accepted item, only the run whose owner may be gone is settled: a reclaimable run beside a live peer's stale-heartbeat run leaves the peer's alone",
      run: () => withSweepFixture(async (fx) => {
        const OTHER = "20261207T140000000Z-0006";
        await plantRun(fx, "222", { runId: RUN, node: "node-7297" });
        await plantRun(fx, "222", { runId: OTHER, node: "node-a1b2" });
        await publishPresence(fx, "node-a1b2", new Date(Date.parse(NOW) - 60 * 1000).toISOString());
        await startOn(fx, "228");
        assert.equal((await stateOf(fx, "222", RUN)).state, "failed", "the run with no presence record is settled");
        const alive = await stateOf(fx, "222", OTHER);
        assert.equal(alive.state, "running", "the run whose node beat a minute ago is not taken on its heartbeat alone");
        assert.equal(alive.reclaimedAt, null);
      }),
    },
    {
      name: "228/02 task01 outline row 1 — an install with node id node-6eb3: a done item's run minted by node-6eb3 is reclaimed",
      run: () => withSweepFixture(async (fx) => {
        await plantRun(fx, "222", { runId: RUN, node: NODE });
        await startOn(fx, "228");
        assert.equal((await stateOf(fx, "222", RUN)).state, "failed");
        assert.equal(await statusLine(fx, "222"), "done");
      }),
    },
    {
      name: "228/02 task01 outline row 2 — an install with node id node-6eb3: a done item's run from node-a1b2, presence 3 days old, is reclaimed",
      run: () => withSweepFixture(async (fx) => {
        await plantRun(fx, "222", { runId: RUN, node: "node-a1b2" });
        await publishPresence(fx, "node-a1b2", new Date(Date.parse(NOW) - THREE_DAYS).toISOString());
        await startOn(fx, "228");
        assert.equal((await stateOf(fx, "222", RUN)).state, "failed");
      }),
    },
    {
      name: "228/02 task01 outline row 3 — an install with no mesh node id: a done item's run minted by no node is reclaimed",
      run: () => withSweepFixture(async (fx) => {
        await plantRun(fx, "222", { runId: RUN, node: null, asks: [ask] });
        await startOn(fx, "228");
        const reclaimed = await stateOf(fx, "222", RUN);
        assert.equal(reclaimed.state, "failed");
        assert.equal(reclaimed.failureReason, "runtime_offline");
        assert.equal(await statusLine(fx, "222"), "done");
      }, { mesh: false }),
    },
    {
      name: "228/02 task01 — a session that has just accepted its item keeps its run through a run-start on another item (the threshold still gates the sweep)",
      run: () => withSweepFixture(async (fx) => {
        await plantRun(fx, "222", { runId: RUN, node: NODE, beatAgoMs: 5 * 60 * 1000 });
        await startOn(fx, "228");
        assert.equal((await stateOf(fx, "222", RUN)).state, "running");
      }),
    },
  ];
}
