import { defaultApplication as _aofApplication } from "aof/default-application";
import { defaultWorkspace as _aofWorkspace } from "aof/workspace-services";
import { withItemLockFixture } from "../../support/item-lock-fixture.mjs";
// Fitness function: acd-run-reclaim-stale-only (milestone 20, ADR-004).
//
// reclaimStaleRuns force-fails ONLY stale `running` runs (via the legal running →
// failed edge), setting failureReason = runtime_offline + reclaimedAt; it leaves every
// live / queued / terminal run BYTE-UNCHANGED (19/R4); it takes the item LIST as an
// argument (no single-node assumption — the 26 → 20 path-walk seam) and transitions via
// applyTransition (a legal 19/ADR-001 edge). Behavioural over a controlled runs/ mix
// plus a source-grep of the scan's signature + transition call.
import assert from "node:assert/strict";
import { mkdtemp, rm, mkdir, writeFile, readFile, readdir } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const RUN_STORE = new URL("../../../packages/execution/src/runs.mjs", import.meta.url);
const RUN_START = new URL("../../../packages/work/src/commands/run-start.mjs", import.meta.url);

async function makeItem(slug = "20_milestone_autonomous-run-resilience", ref = "20") {
  const repo = await mkdtemp(path.join(os.tmpdir(), "aof-reclaim-stale-"));
  const dir = path.join(repo, "wiki", "work", slug);
  await mkdir(path.join(dir, "runs"), { recursive: true });
  return { repo, item: { ref, dir } };
}

// Write a run record DIRECTLY (bypassing the dedup'd mint) so a single item can carry
// a mix of running/queued/terminal runs the scan must discriminate.
async function writeRecord(item, overrides) {
  const record = {
    runId: overrides.runId,
    itemRef: item.ref,
    state: overrides.state,
    attempt: 1,
    outcome: overrides.outcome ?? null,
    sessionId: overrides.sessionId ?? null,
    brief: {},
    createdAt: overrides.createdAt ?? "2026-06-30T08:00:00.000Z",
    updatedAt: overrides.updatedAt ?? "2026-06-30T08:00:00.000Z",
    failureReason: overrides.failureReason ?? null,
    heartbeatAt: overrides.heartbeatAt ?? null,
    retryOf: null,
    reclaimedAt: null,
  };
  await writeFile(path.join(item.dir, "runs", `${record.runId}.json`), JSON.stringify(record, null, 2), "utf8");
  return record.runId;
}

async function bytes(item, runId) {
  return readFile(path.join(item.dir, "runs", `${runId}.json`), "utf8");
}

function stripComments(source) {
  return source.replace(/\/\/[^\n]*/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
}

function functionBody(source, name) {
  const match = new RegExp(`function\\s+${name}\\s*\\(`).exec(source);
  if (!match) return "";
  // Walk past the parameter list (balanced parens) so a destructured-object param
  // like ({ now, stalenessThreshold } = {}) is not mistaken for the body brace.
  let i = source.indexOf("(", match.index);
  let parenDepth = 0;
  for (; i < source.length; i += 1) {
    if (source[i] === "(") parenDepth += 1;
    else if (source[i] === ")") {
      parenDepth -= 1;
      if (parenDepth === 0) {
        i += 1;
        break;
      }
    }
  }
  const open = source.indexOf("{", i);
  let depth = 1;
  let out = "";
  for (let j = open + 1; j < source.length && depth > 0; j += 1) {
    const ch = source[j];
    if (ch === "{") depth += 1;
    else if (ch === "}") {
      depth -= 1;
      if (depth === 0) break;
    }
    out += ch;
  }
  return out;
}

export const archTests = [
  {
    name: "arch/run-reclaim-stale-only: reclaim force-fails ONLY the stale running run, leaving every other run byte-identical",
    async run() {
      const { repo, item } = await makeItem();
      try {
        const { reclaimStaleRuns } = await Promise.resolve(Object.freeze({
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

        // a mix: stale running (2 min idle) / fresh-heartbeat running (30s) / queued / terminal done
        const staleId = await writeRecord(item, { runId: "20260630T115800000Z-0000", state: "running", sessionId: "sess-stale", heartbeatAt: "2026-06-30T11:58:00.000Z" });
        const freshId = await writeRecord(item, { runId: "20260630T115930000Z-0001", state: "running", heartbeatAt: "2026-06-30T11:59:30.000Z" });
        const queuedId = await writeRecord(item, { runId: "20260630T120000000Z-0002", state: "queued" });
        const doneId = await writeRecord(item, { runId: "20260630T100000000Z-0003", state: "done", outcome: "done" });

        const freshBefore = await bytes(item, freshId);
        const queuedBefore = await bytes(item, queuedId);
        const doneBefore = await bytes(item, doneId);

        const reclaimed = await reclaimStaleRuns([item], { now, stalenessThreshold: 60000 });

        // exactly the stale run was reclaimed
        assert.equal(reclaimed.length, 1, "exactly one run reclaimed");
        assert.equal(reclaimed[0].run.runId, staleId, "the reclaimed run is the stale one");
        const stale = JSON.parse(await bytes(item, staleId));
        assert.equal(stale.state, "failed", "the stale run became failed");
        assert.equal(stale.failureReason, "runtime_offline", "the stale run's failureReason is runtime_offline (retryable)");
        assert.equal(stale.reclaimedAt, now, "the stale run's reclaimedAt is the scan's now");
        assert.equal(stale.sessionId, "sess-stale", "the stale run's sessionId is preserved");

        // every other run byte-identical
        assert.equal(await bytes(item, freshId), freshBefore, "the fresh-heartbeat running run is byte-unchanged");
        assert.equal(await bytes(item, queuedId), queuedBefore, "the queued run is byte-unchanged");
        assert.equal(await bytes(item, doneId), doneBefore, "the terminal done run is byte-unchanged");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    },
  },
  {
    name: "arch/run-reclaim-stale-only: the scan walks the supplied item LIST by path — an item not in the list is untouched",
    async run() {
      const { repo: r1, item: a } = await makeItem("20_milestone_autonomous-run-resilience", "20");
      const { repo: r2, item: b } = await makeItem("19_milestone_work-run-lifecycle", "19");
      try {
        const { reclaimStaleRuns } = await Promise.resolve(Object.freeze({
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
        const aStale = await writeRecord(a, { runId: "20260630T115000000Z-0000", state: "running", heartbeatAt: "2026-06-30T11:50:00.000Z" });
        const bStale = await writeRecord(b, { runId: "20260630T115000000Z-0000", state: "running", heartbeatAt: "2026-06-30T11:50:00.000Z" });
        const bBefore = await bytes(b, bStale);

        // scan ONLY item a
        await reclaimStaleRuns([a], { now, stalenessThreshold: 60000 });

        assert.equal(JSON.parse(await bytes(a, aStale)).state, "failed", "item 20's stale run was reclaimed");
        assert.equal(await bytes(b, bStale), bBefore, "item 19 — not in the scanned list — is byte-unchanged");
      } finally {
        await rm(r1, { recursive: true, force: true });
        await rm(r2, { recursive: true, force: true });
      }
    },
  },
  {
    name: "arch/run-reclaim-stale-only: the scan takes an item-LIST arg and transitions via applyTransition (no single-node assumption)",
    async run() {
      const source = stripComments(await readFile(RUN_STORE, "utf8"));
      // the signature takes a LIST argument named `items` (not a single item / dir)
      assert.ok(
        /function\s+reclaimStaleRuns\s*\(\s*items\b/.test(source),
        "reclaimStaleRuns takes an item-LIST argument (items) — the 26 → 20 path-walk seam"
      );
      // it iterates the supplied items and force-fails through the ONE reclaim edge —
      // m42 wave (d) leg d4 (port 2) named that edge `reclaimRun` so the control
      // tick could stop keeping its own copy of it; `reclaimRun` is itself the legal
      // 19/ADR-001 applyTransition edge, so the invariant is unchanged and followed
      // the shape rather than being weakened.
      const body = functionBody(source, "reclaimStaleRuns");
      assert.ok(body.length > 0, "reclaimStaleRuns is defined");
      assert.ok(/for\s*\(.*\bof\s+items\b/.test(body), "the scan iterates the supplied item list by path");
      assert.ok(/reclaimRun\s*\(/.test(body), "the scan force-fails via the shared reclaimRun edge, not a raw write");
      const edge = functionBody(source, "reclaimRun");
      assert.ok(edge.length > 0, "reclaimRun is defined");
      assert.ok(/applyTransition\s*\(/.test(edge), "reclaimRun IS the legal 19/ADR-001 applyTransition edge");
      assert.ok(/failureReason:\s*["']runtime_offline["']/.test(edge), "…force-failing runtime_offline (retryable per ADR-002)");
      assert.ok(/reclaimedAt:/.test(edge), "…and stamping reclaimedAt");
    },
  },
  // ── milestone 228 / story 02 — FF-22803 (ADR-003): what the stale scan may take on an ACCEPTED item.
  // The ask exemption (131/ADR-003 §3) holds only while the item is not `done`, and the run-start sweep
  // reaches `done` items that hold a `running` run — but only the runs whose owner may be gone, and
  // never an item still in play whose owner has no presence record here.
  {
    name: "arch/run-reclaim-stale-only: FF-22803 the ask exemption ends at done, and only at done",
    async run() {
      const scan = _aofApplication.execution.runs.staleRunningRuns;
      const now = "2026-12-10T11:00:00.000Z";
      const beat = "2026-12-07T13:59:31.000Z";
      for (const [status, reclaimable] of [["done", true], ["in-review", false], ["in-progress", false], ["blocked", false], ["not-started", false], [undefined, false]]) {
        const { repo, item } = await makeItem("222_milestone_m222", "222");
        try {
          const record = {
            runId: "20261207T135637180Z-0005", itemRef: "222", state: "running", attempt: 1, outcome: null, sessionId: null, brief: {},
            createdAt: beat, updatedAt: beat, failureReason: null, heartbeatAt: beat, retryOf: null, reclaimedAt: null,
            asks: [{ question: "Q", phase: "verify", askedAt: beat, parkedAt: null, answer: null, answeredAt: null, by: null }],
          };
          await writeFile(path.join(item.dir, "runs", `${record.runId}.json`), JSON.stringify(record, null, 2), "utf8");
          const found = await scan([{ ...item, ...(status === undefined ? {} : { status }) }], { now, stalenessThreshold: 30 * 60 * 1000 });
          assert.equal(found.length === 1, reclaimable, `a run parked 3 days on an item whose status is ${status ?? "unstated"} is ${reclaimable ? "" : "not "}a reclaim candidate`);
        } finally {
          await rm(repo, { recursive: true, force: true });
        }
      }
    },
  },
  {
    name: "arch/run-reclaim-stale-only: FF-22803 the reclaim's rollback writer cannot move a done item, so closing its run leaves its status alone",
    async run() {
      const { repo, item } = await makeItem("222_milestone_m222", "222");
      try {
        const spec = path.join(item.dir, "SPEC.md");
        const text = "---\ntype: milestone\nnumber: 222\nslug: m222\nstatus: done\ntitle: t\ncreated: 2026-12-01\nupdated: 2026-12-01\n---\n# 222\n";
        await writeFile(spec, text, "utf8");
        // The run.completed a reclaim raises meets `rollback-status`, which calls exactly this writer.
        await assert.rejects(
          _aofWorkspace.work.rollbackItemStatus({ ref: "222", dir: item.dir, type: "milestone" }, "not-started"),
          (error) => error.code === "rollback-not-applicable",
        );
        assert.equal(await readFile(spec, "utf8"), text, "the record is byte-unchanged");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    },
  },
  {
    name: "arch/run-reclaim-stale-only: FF-22803 the store's ask exemption is conditional on the item not being done (source)",
    async run() {
      const source = stripComments(await readFile(RUN_STORE, "utf8"));
      const body = functionBody(source, "staleRunningRuns");
      assert.ok(body.length > 0, "staleRunningRuns is defined in the run store");
      assert.match(body, /if\s*\(\s*item\.status\s*!==\s*"done"\s*&&\s*openLastAsk\(run\.asks\)\s*!=\s*null\s*\)\s*continue/u, "the exemption reads `item.status !== \"done\"` before it skips");
      assert.equal((body.match(/openLastAsk\(/gu) ?? []).length, 1, "the scan has exactly one ask exemption");
    },
  },
  {
    name: "arch/run-reclaim-stale-only: FF-22803 run-start's sweep reaches done items on BOTH installs, and the store stays fleet-blind about which runs it leaves (source)",
    async run() {
      const source = stripComments(await readFile(RUN_START, "utf8"));
      assert.match(source, /const acceptedItemHoldingReclaimableRun = async/u, "one floor answers whether an accepted item holds a reclaimable run");
      assert.match(source, /readdir\(runsDir\(candidate\)\)/u, "the floor stats runs/ before any record is parsed");
      const visits = source.match(/acceptedItemHoldingReclaimableRun\(candidate, [^\n]*/gu) ?? [];
      assert.equal(visits.length, 2, "visited from the mesh branch and from the single-node branch");
      assert.match(visits[0], /ownerHoldsDoneItemRun/u, "the mesh branch keeps hands off an owner with a fresh presence record");
      assert.match(visits[1], /async \(\) => false/u, "the single-node branch has no presence to keep hands off for");
      assert.match(source, /transitionStaleRunsReclaimed\(scanSet, \{[^}]*\binclude\b/u, "the sweep tells the scan which runs of an accepted item qualify");
      const store = stripComments(await readFile(RUN_STORE, "utf8"));
      const scan = functionBody(store, "staleRunningRuns");
      assert.ok(scan.length > 0, "staleRunningRuns is defined in the run store");
      assert.ok(!/presence|nodeId|meshNode/u.test(scan), "the store's scan names no mesh concept: the caller's predicate carries it");
    },
  },
  {
    name: "arch/run-reclaim-stale-only: FF-22803 a foreign run with no presence record on an item still in play stays hands-off",
    async run() {
      const NOW = "2026-12-10T11:00:00.000Z";
      const beat = new Date(Date.parse(NOW) - 3 * 24 * 3600 * 1000).toISOString();
      await withItemLockFixture(async (fx) => {
        const dir = path.join(fx.workDir, "230_milestone_m230", "runs", "node-7297");
        await mkdir(dir, { recursive: true });
        const record = { runId: "20261207T135637180Z-0005", itemRef: "230", state: "running", attempt: 1, outcome: null, sessionId: null, brief: {}, createdAt: beat, updatedAt: beat, failureReason: null, heartbeatAt: beat, retryOf: null, reclaimedAt: null, node: "node-7297", resumeAfter: null, spend: null, asks: [] };
        const file = path.join(dir, `${record.runId}.json`);
        await writeFile(file, JSON.stringify(record, null, 2), "utf8");
        const before = await readFile(file, "utf8");
        await _aofApplication.invoke("work:run-start", { ref: "228", now: NOW }, fx.ctx);
        assert.equal(await readFile(file, "utf8"), before, "unknown liveness on an item in play is hands-off: the record is byte-unchanged");
      }, { stream: [{ number: "228", status: "in-progress" }, { number: "230", status: "in-progress" }], nodeId: "node-6eb3" });
    },
  },
];
