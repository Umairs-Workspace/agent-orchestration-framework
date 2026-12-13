// Core assembly: construct once per application; collaborators are supplied explicitly.
import { createRunStore } from "@aof/execution/runs";

import { runBounded } from "@aof/execution/bounded-process";

export function assembleRunStore({ degradeServices, provideWorkExamplesAnswers }) {
  // Core composition; @aof/execution owns run services.

  const { reportDegrade } = degradeServices;

  // Loading the run store need not load review evidence, plan gates or the test record.
  let capture;
  async function createCapture() {
    const { createReviewCapture } = await import("@aof/work/review-capture");
    const { createTestRecord } = await import("@aof/work/testing/record");
    return createReviewCapture({
      treeKey: createTestRecord({ runBounded, reportDegrade }).treeKey,
      reportDegrade,
      async git(cwd, args) {
        const result = await runBounded({ command: "git", args, cwd, env: process.env, deadlineMs: 30000 });
        if (result.outcome !== "exited" || result.exitCode !== 0) throw new Error("Git review operation failed: " + args[0]);
        return result.stdout;
      },
    });
  }
  const reviewCapture = Object.fromEntries(["begin", "seal", "recover", "current"].map(method =>
    [method, async (...args) => (await (capture ??= createCapture()))[method](...args)]));
  const implementation = createRunStore({
    reviewCapture,
    reportDegrade,
    getAnswerTokens: () => import("@aof/specification-by-example/map"),
    readSessionAnswers: async (...args) => {
      const { readSessionAnswers } = await provideWorkExamplesAnswers();
      return await readSessionAnswers(...args);
    },
  });

  const COST_SOURCES = implementation.COST_SOURCES;
  const DEFAULT_PARK_MINUTES = implementation.DEFAULT_PARK_MINUTES;
  const EXIT_REASONS = implementation.EXIT_REASONS;
  const PRICE_TABLE_VERSION = implementation.PRICE_TABLE_VERSION;
  const SPEND_ENVELOPE_KEYS = implementation.SPEND_ENVELOPE_KEYS;
  const TOKEN_BUCKET_KEYS = implementation.TOKEN_BUCKET_KEYS;
  const answerRunAsk = implementation.answerRunAsk;
  const applyTransition = implementation.applyTransition;
  const completeRun = implementation.completeRun;
  const heartbeat = implementation.heartbeat;
  const isLegalTransition = implementation.isLegalTransition;
  const isRetryable = implementation.isRetryable;
  const isRunning = implementation.isRunning;
  const isStale = implementation.isStale;
  const mapVendorTokensToBuckets = implementation.mapVendorTokensToBuckets;
  const openRunAsk = implementation.openRunAsk;
  const parkRunAsk = implementation.parkRunAsk;
  const parseResumeAfter = implementation.parseResumeAfter;
  const priceVendorTokens = implementation.priceVendorTokens;
  const pruneRun = implementation.pruneRun;
  const readRuns = implementation.readRuns;
  const readRun = implementation.readRun;
  const reclaimRun = implementation.reclaimRun;
  const reclaimStaleRuns = implementation.reclaimStaleRuns;
  const recordAnchorReading = implementation.recordAnchorReading;
  const recordAnswers = implementation.recordAnswers;
  const recordSessionId = implementation.recordSessionId;
  const recordRuntimeEvent = implementation.recordRuntimeEvent;
  const recordReviewResult = implementation.recordReviewResult;
  const retryReadiness = implementation.retryReadiness;
  const retryRun = implementation.retryRun;
  const rewriteRunItemRef = implementation.rewriteRunItemRef;
  const runNodeRecordPath = implementation.runNodeRecordPath;
  const runRecordPath = implementation.runRecordPath;
  const runsDir = implementation.runsDir;
  const settleRun = implementation.settleRun;
  const settleRunFromVendor = implementation.settleRunFromVendor;
  const shouldRetry = implementation.shouldRetry;
  const staleRunningRuns = implementation.staleRunningRuns;
  const startRun = implementation.startRun;

  return { recordDecisionProgress: implementation.recordDecisionProgress, reviewCapture, COST_SOURCES, DEFAULT_PARK_MINUTES, EXIT_REASONS, PRICE_TABLE_VERSION, SPEND_ENVELOPE_KEYS, TOKEN_BUCKET_KEYS, answerRunAsk, applyTransition, completeRun, heartbeat, isLegalTransition, isRetryable, isRunning, isStale, mapVendorTokensToBuckets, openRunAsk, parkRunAsk, parseResumeAfter, priceVendorTokens, pruneRun, readRun, readRuns, reclaimRun, reclaimStaleRuns, recordAnchorReading, recordAnswers, recordSessionId, recordRuntimeEvent, recordReviewResult, retryReadiness, retryRun, rewriteRunItemRef, runNodeRecordPath, runRecordPath, runsDir, settleRun, settleRunFromVendor, shouldRetry, staleRunningRuns, startRun };
}
