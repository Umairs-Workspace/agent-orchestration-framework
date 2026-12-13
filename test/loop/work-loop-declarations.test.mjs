import { defaultApplication as _aofApplication } from "aof/default-application";
import { defaultWorkspace as _aofWorkspace } from "aof/workspace-services";
import { defaultSessionHooks as _aofHooks } from "aof/session-hooks";
import { defaultFoundation as _aofFoundation } from "aof/foundation-services";
// Traceability: milestone 126 / story 02, tasks 00 and 01 (ADR-004). THE DECLARATION PREDICATE,
// driven over literal run records — which declarations should be running on this node now.
//
// The store's own verdicts are handed in, never imported by the engine, so this suite passes the
// REAL `isRunning`, `isStale` and `retryReadiness`: a fixture that substituted its own would prove
// only that the decider can be lied to. The structural half is
// `test/arch/loop/acd-declaration-predicate-is-composed.test.mjs`.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, mkdir, readdir, readFile, realpath, rm, unlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  buildLoopDeclaration,
  decideSupervisedDeclarations,
  readLoopDeclaration,
} from "../../packages/work-loop/src/engine.mjs";
const isRunning = _aofApplication.execution.runs.isRunning;
const isStale = _aofApplication.execution.runs.isStale;
const retryReadiness = _aofApplication.execution.runs.retryReadiness;
const meshStatusCommand = _aofApplication.getCommand("mesh:status");
const loadWorkspace = _aofWorkspace.work.loadWorkspace;
const openGlobalWorkProjectionStore = _aofApplication.mesh.store.openGlobalWorkProjectionStore;
const publishGlobalRegistryDescriptorsToStore = _aofApplication.mesh.globalNodeRegistry.publishGlobalRegistryDescriptorsToStore;
const publishNodeRecord = _aofHooks.meshStore.publishNodeRecord;
const stopLoop = _aofApplication.loop.stop.stopLoop;
const clearStopRequest = _aofApplication.loop.stopRequest.clearStopRequest;
const loopResumesDir = _aofApplication.loop.stopRequest.loopResumesDir;
const loopStopsDir = _aofApplication.loop.stopRequest.loopStopsDir;
const markStopHonoured = _aofApplication.loop.stopRequest.markStopHonoured;
const requestLoopStop = _aofApplication.loop.stopRequest.requestLoopStop;
const stopRequestPath = _aofApplication.loop.stopRequest.stopRequestPath;
const loopStartsDir = _aofApplication.loop.stopRequest.loopStartsDir;
const readStartRequests = _aofApplication.loop.stopRequest.readStartRequests;
const requestLoopResume = _aofApplication.loop.stopRequest.requestLoopResume;
const requestLoopStart = _aofApplication.loop.stopRequest.requestLoopStart;
const startRequestPath = _aofApplication.loop.stopRequest.startRequestPath;
const handOffStart = _aofApplication.loop.stop.handOffStart;
const handOffLoop = _aofApplication.loop.stop.handOffLoop;
const setDegradeSinkForTest = _aofFoundation.degrade.setDegradeSinkForTest;
const forgetNodeWorkspace = _aofApplication.mesh.globalNodeRegistry.forgetNodeWorkspace;
import { workspaceIdFromPath } from "@aof/mesh/workspace-identity";
import { stripComments } from "../support/source-slice.mjs";
import { dependencySpecifiers } from "../support/workspace/configured-source.mjs";

const NOW = "2026-09-08T12:00:00.000Z";
const CEILING = 7_200_000;
const STALENESS = 900_000;

const loop = (over = {}) => ({
  loopRunId: "lr-1", scope: "53", level: "L2", cap: 3,
  phase: "build", cycle: 1, startedAt: "2026-09-08T10:00:00.000Z",
  id: "loop:plan-cascade", supervised: true, ...over,
});

/** A run record whose instants sit inside the ceiling unless a case moves them. */
const run = (over = {}) => ({
  runId: "run-1",
  retryOf: null,
  state: "running",
  attempt: 1,
  failureReason: null,
  resumeAfter: null,
  reclaimedAt: null,
  createdAt: "2026-09-08T11:00:00.000Z",
  heartbeatAt: "2026-09-08T11:59:00.000Z",
  updatedAt: "2026-09-08T11:59:00.000Z",
  brief: { loop: loop() },
  ...over,
});

// `stopped` (130/04) is forwarded ONLY when the caller names it, so a case that omits it asks the
// engine with the key genuinely absent — the default-absent claim is about an absent key.
function ask(runs, { ceilingMs = CEILING, now = NOW, items, ...rest } = {}) {
  return decideSupervisedDeclarations({
    workspaces: [{
      workspaceId: "ws-1",
      projectRoot: "C:/repo",
      items: items ?? [{ ref: "53", runs }],
    }],
    maxAttempts: 3,
    ceilingMs,
    stalenessMs: STALENESS,
    now,
    isRunning,
    isStale,
    retryReadiness,
    ...("stopped" in rest ? { stopped: rest.stopped } : {}),
    ...("resumeRequested" in rest ? { resumeRequested: rest.resumeRequested } : {}),
    ...("startRequested" in rest ? { startRequested: rest.startRequested } : {}),
  });
}

// The real CLI in `dir`, under the process's (the harness's isolated) global home.
const BIN = fileURLToPath(new URL("../../packages/core/bin/aof.mjs", import.meta.url));
function cliIn(dir, args) {
  const run = spawnSync(process.execPath, [BIN, ...args], { cwd: dir, encoding: "utf8", windowsHide: true, env: { ...process.env } });
  return { status: run.status, stdout: run.stdout ?? "", stderr: run.stderr ?? "" };
}

/** A settled attempt of `ms`, chained onto `retryOf`, ending well before `now`. */
const settled = (runId, retryOf, startIso, ms, over = {}) => run({
  runId,
  retryOf,
  state: "failed",
  failureReason: "timeout",
  heartbeatAt: null,
  createdAt: startIso,
  updatedAt: new Date(Date.parse(startIso) + ms).toISOString(),
  ...over,
});

// ── The on-disk PRODUCER fixture (130/04 task 03) — the shape of `makeWorkspace` in
// `test/mesh/identity/mesh-status-declarations.test.mjs`: one workspace holding milestone `53`
// with one run record (a `reclaimed()` lineage — `failed / runtime_offline`, reclaimed, and so a
// listed row), and `mesh status --declarations` run over it with `now` pinned. Mirrored rather
// than imported: `test/loop` is at its ceiling and a suite imports no sibling suite.

/** A reclaimed run — the shape the lid closing leaves behind, and a listed one. */
const producerRecord = (over = {}) => ({
  runId: "run-1", itemRef: "53", retryOf: null, state: "failed", attempt: 1,
  failureReason: "runtime_offline", resumeAfter: null,
  reclaimedAt: "2026-09-08T11:30:00.000Z",
  createdAt: "2026-09-08T11:00:00.000Z",
  heartbeatAt: "2026-09-08T11:20:00.000Z",
  updatedAt: "2026-09-08T11:30:00.000Z",
  brief: { loop: loop() },
  ...over,
});

/** A workspace on disk holding one milestone with one run record. */
async function makeProducerWorkspace(root, name, { record = producerRecord(), nodeId = "node-1" } = {}) {
  const dir = path.join(root, name);
  const itemDir = path.join(dir, "wiki", "work", "53_milestone_fixture");
  await mkdir(path.join(itemDir, "runs"), { recursive: true });
  await mkdir(path.join(dir, ".aof"), { recursive: true });
  await writeFile(path.join(itemDir, "SPEC.md"), `---
type: milestone
number: 53
slug: fixture
title: Fixture
status: in-progress
depends: []
created: 2026-09-08
updated: 2026-09-08
schema: 1
aofVersion: 0.1.0
---
# Fixture
`);
  if (record != null) {
    await writeFile(path.join(itemDir, "runs", `${record.runId}.json`), JSON.stringify(record, null, 2));
  }
  await writeFile(path.join(dir, ".aof", "aof.config.json"), JSON.stringify({
    name, work: { dir: "wiki/work" }, mesh: { nodeId, workspaceId: `ws-${name}` },
  }, null, 2));
  return dir;
}

/**
 * The fixture workspace under a temp root, `status()` = `mesh status --declarations` over it,
 * and `stops` = the isolated home's `loopStopsDir()`. Each case removes what it wrote; the root
 * goes with the temp dir.
 */
async function withProducerFixture(fn, { record } = {}) {
  const root = await mkdtemp(path.join(os.tmpdir(), "aof-loop-declarations-"));
  try {
    const dir = await makeProducerWorkspace(root, "repo-a", record === undefined ? {} : { record });
    const status = async () => {
      const workspace = await loadWorkspace(dir, undefined, { env: process.env });
      return meshStatusCommand.run({ now: NOW, declarations: true }, { workspace, globalWorkStoreOptions: { env: process.env } });
    };
    return await fn({ root, dir, status, stops: loopStopsDir() });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

export const workLoopDeclarationsTests = [
  {
    name: "126/02 task00 — every class of latest run is answered, and only the resumable ones are listed",
    run() {
      const rows = [
        ["running, heartbeat fresh", { }, true, 1],
        ["running, heartbeat older than the threshold", { heartbeatAt: "2026-09-08T11:00:00.000Z", updatedAt: "2026-09-08T11:00:00.000Z" }, true, 1],
        ["queued, never started", { state: "queued", heartbeatAt: null }, false, 1],
        ["cancelled", { state: "cancelled", heartbeatAt: null }, false, 1],
        ["failed runtime_offline, reclaimed", { state: "failed", failureReason: "runtime_offline", reclaimedAt: "2026-09-08T11:59:00.000Z" }, true, 1],
        ["failed timeout", { state: "failed", failureReason: "timeout" }, true, 2],
        ["failed session_limit, resumeAfter after now", { state: "failed", failureReason: "session_limit", resumeAfter: "2026-09-08T13:00:00.000Z" }, false, 1],
        ["failed session_limit, resumeAfter before now", { state: "failed", failureReason: "session_limit", resumeAfter: "2026-09-08T11:00:00.000Z" }, true, 1],
        ["failed session_limit, no resumeAfter", { state: "failed", failureReason: "session_limit" }, true, 1],
        ["failed needs-input", { state: "failed", failureReason: "needs-input" }, false, 1],
        ["failed agent_error", { state: "failed", failureReason: "agent_error" }, false, 1],
        ["failed runtime_offline at attempt 3 of 3", { state: "failed", failureReason: "runtime_offline" }, false, 3],
        ["done", { state: "done", heartbeatAt: null }, false, 1],
      ];
      for (const [label, over, listed, attempt] of rows) {
        const answer = ask([run({ ...over, attempt })]);
        assert.equal(answer.rows.length, listed ? 1 : 0, `${label}: ${listed ? "listed" : "not listed"}`);
      }

      // The ceiling is the other gate, and it bites on a RELAUNCH.
      const overCeiling = ask([run({ state: "failed", failureReason: "runtime_offline", attempt: 2 })], { ceilingMs: 1 });
      assert.equal(overCeiling.rows.length, 0, "a lineage over the ceiling is not listed");

      // `supervised: false` is not listed on any ground.
      for (const over of [{}, { state: "failed", failureReason: "runtime_offline", reclaimedAt: "2026-09-08T11:59:00.000Z" }]) {
        const answer = ask([run({ ...over, brief: { loop: loop({ supervised: false }) } })]);
        assert.equal(answer.rows.length, 0, "an unsupervised declaration yields no row, whatever its run says");
      }
    },
  },
  {
    name: "126/02 task00 — a listed row carries six keys and no verdict",
    run() {
      const [row] = ask([run()]).rows;
      assert.deepEqual(
        Object.keys(row),
        ["workspaceId", "projectRoot", "loopRunId", "scope", "level", "cap"],
        "six keys, no seventh",
      );
      assert.deepEqual(row, { workspaceId: "ws-1", projectRoot: "C:/repo", loopRunId: "lr-1", scope: "53", level: "L2", cap: 3 });
      assert.ok(Object.isFrozen(row));
      for (const forbidden of ["state", "failureReason", "ready", "readiness", "attempt", "argv", "cwd", "label"]) {
        assert.ok(!(forbidden in row), `a row carries no ${forbidden}`);
      }
    },
  },
  {
    name: "126/02 task00 — the boundaries, each stated as the instant or the count itself",
    run() {
      // `retryReadiness` parks on a STRICT `readyAtMs > nowMs`, so an instant exactly equal to
      // `now` is READY.
      assert.equal(ask([run({ state: "failed", failureReason: "session_limit", resumeAfter: NOW })]).rows.length, 1);
      // `isStale` is a STRICT `>`, so an age exactly at the threshold is still LIVE — and a live
      // run in flight is listed whatever the clock says.
      const atThreshold = new Date(Date.parse(NOW) - STALENESS).toISOString();
      assert.equal(ask([run({ heartbeatAt: atThreshold, updatedAt: atThreshold })]).rows.length, 1);

      // The ceiling's own boundary is `>=`, decided in ONE home.
      const lineage = (ms) => [settled("a", null, "2026-09-08T09:00:00.000Z", ms), run({
        runId: "b", retryOf: "a", state: "failed", failureReason: "runtime_offline", attempt: 2,
        heartbeatAt: null, createdAt: "2026-09-08T11:00:00.000Z", updatedAt: "2026-09-08T11:00:00.000Z",
      })];
      assert.equal(ask(lineage(CEILING - 1)).rows.length, 1, "one ms under the ceiling is listed");
      assert.equal(ask(lineage(CEILING)).rows.length, 0, "equal to the ceiling is not");
      assert.equal(
        ask(lineage(CEILING - 1).map((r) => (r.runId === "b" ? { ...r, attempt: 3 } : r))).rows.length,
        0,
        "…and attempts exhausted is not listed however much budget remains",
      );
    },
  },
  {
    name: "126/02 task00 — liveness decides a run in flight: the pair on which isStale alone changes the verdict",
    run() {
      // A lineage well over the ceiling, whose latest run is in flight. Fresh ⇒ listed on its own
      // liveness (its shell owns its bounds). Stale ⇒ a relaunch, and the clock refuses it.
      const spent = settled("a", null, "2026-09-08T05:00:00.000Z", CEILING + 60_000);
      const fresh = run({ runId: "b", retryOf: "a", createdAt: "2026-09-08T11:00:00.000Z" });
      const stale = { ...fresh, heartbeatAt: "2026-09-08T11:00:00.000Z", updatedAt: "2026-09-08T11:00:00.000Z" };
      assert.equal(ask([spent, fresh]).rows.length, 1, "running and fresh is listed over the ceiling");
      assert.equal(ask([spent, stale]).rows.length, 0, "running and stale over the ceiling is not");
    },
  },
  {
    name: "126/02 task00 — an exhausted lineage is not listed even though the store says ready",
    run() {
      const first = settled("a", null, "2026-09-08T08:00:00.000Z", 3_700_000);
      const second = run({
        runId: "b", retryOf: "a", state: "failed", failureReason: "runtime_offline", attempt: 2,
        heartbeatAt: null, createdAt: "2026-09-08T09:30:00.000Z", updatedAt: "2026-09-08T11:00:00.000Z",
      });
      // The store, asked directly, says this record is ready to retry.
      assert.equal(retryReadiness(second, 3, Date.parse(NOW)).ready, true);
      assert.equal(retryReadiness(second, 3, Date.parse(NOW)).state, "ready");
      // …and the predicate still declines it, because nothing persists a `deadline-exhausted`
      // halt and a reconciler fed this row would relaunch it every tick, forever.
      assert.equal(ask([first, second]).rows.length, 0);
      // Raise only the ceiling and the row appears — so the clock leg is what decided.
      assert.equal(ask([first, second], { ceilingMs: 60 * 60 * 1000 * 24 }).rows.length, 1);
    },
  },
  {
    name: "126/02 task00 — which declaration a row answers for, and how many rows a workspace yields",
    run() {
      assert.equal(ask([{ runId: "x", createdAt: "2026-09-08T11:00:00.000Z", brief: {} }]).rows.length, 0, "no run carrying a brief.loop");
      assert.equal(decideSupervisedDeclarations({ workspaces: [{ workspaceId: "w", projectRoot: "p", items: [] }] }).rows.length, 0, "a workspace holding no items");

      // One declaration whose runs span three items in its scope → ONE row, decided by the newest.
      const spanning = ask(null, {
        items: [
          { ref: "53/00", runs: [run({ runId: "a", createdAt: "2026-09-08T11:00:00.000Z", state: "done", heartbeatAt: null })] },
          { ref: "53/01", runs: [run({ runId: "b", createdAt: "2026-09-08T11:10:00.000Z", state: "done", heartbeatAt: null })] },
          { ref: "53/02", runs: [run({ runId: "c", createdAt: "2026-09-08T11:20:00.000Z" })] },
        ],
      });
      assert.equal(spanning.rows.length, 1, "one row per SCOPE, never one per item");

      // Two scopes, both resumable → two rows, each carrying its own loopRunId.
      const twoScopes = ask(null, {
        items: [
          { ref: "53", runs: [run({ runId: "a" })] },
          { ref: "60", runs: [run({ runId: "b", brief: { loop: loop({ loopRunId: "lr-2", scope: "60" }) } })] },
        ],
      });
      assert.deepEqual(twoScopes.rows.map((r) => r.loopRunId).sort(), ["lr-1", "lr-2"]);

      // The newest record's envelope is unusable; the OLDER declaration is recovered, and the
      // NEWEST record still decides the verdict.
      const older = run({ runId: "a", createdAt: "2026-09-08T11:00:00.000Z", state: "done", heartbeatAt: null });
      const newestUnusable = run({
        runId: "b", createdAt: "2026-09-08T11:30:00.000Z",
        state: "failed", failureReason: "agent_error", heartbeatAt: null,
        brief: { loop: { ...loop(), cap: undefined } },
      });
      assert.equal(readLoopDeclaration([older, newestUnusable]).loopRunId, "lr-1", "the older declaration is recovered");
      assert.equal(ask([older, newestUnusable]).rows.length, 0, "…and the newest record's agent_error decides");

      // The newest USABLE record's `supervised` is the one read.
      const olderSupervised = run({ runId: "a", createdAt: "2026-09-08T11:00:00.000Z", state: "done", heartbeatAt: null });
      const newerUnsupervised = run({ runId: "b", createdAt: "2026-09-08T11:30:00.000Z", brief: { loop: loop({ supervised: false }) } });
      assert.equal(ask([olderSupervised, newerUnsupervised]).rows.length, 0);
      const olderUnsupervised = run({ runId: "a", createdAt: "2026-09-08T11:00:00.000Z", state: "done", heartbeatAt: null, brief: { loop: loop({ supervised: false }) } });
      const newerSupervised = run({ runId: "b", createdAt: "2026-09-08T11:30:00.000Z" });
      assert.equal(ask([olderUnsupervised, newerSupervised]).rows.length, 1);

      // A tie on `createdAt` is broken deterministically, so two asks agree.
      const tied = [run({ runId: "a" }), run({ runId: "b" })];
      const first = ask(tied);
      assert.equal(first.rows.length, 1);
      assert.deepEqual(ask(tied), first, "two asks return the identical answer");
    },
  },
  {
    name: "126/02 task01 — the envelope gains a ninth key, last, and only `true` raises it",
    run() {
      const base = { loopRunId: "lr-7", scope: "53", level: "L2", cap: 3, phase: "build", cycle: 2, startedAt: "2026-09-08T10:00:00.000Z", id: "loop:plan-cascade" };
      for (const [input, value] of [[undefined, false], [true, true], [false, false], [null, false], ["true", false], [1, false]]) {
        const built = buildLoopDeclaration(input === undefined ? base : { ...base, supervised: input });
        // 141 appended a tenth, `thinking`, after it; `supervised` stays ninth.
        // 143/00 appended an eleventh, `promotedFrom`, after that.
        // 143/01 appended a twelfth, `refine`.
        // 143/03 appended a thirteenth, `sessions`, and 228/03 a fourteenth, `parent`.
        assert.equal(Object.keys(built).length, 14, `${String(input)}: fourteen keys`);
        assert.deepEqual(Object.keys(built).slice(0, 8), ["loopRunId", "scope", "level", "cap", "phase", "cycle", "startedAt", "id"]);
        assert.equal(Object.keys(built)[8], "supervised");
        assert.equal(built.supervised, value, `${String(input)}: the opt-in fails closed`);
        // The eight before it hold their existing values.
        for (const key of Object.keys(base)) assert.equal(built[key], base[key], key);
      }
    },
  },
  {
    name: "126/02 task01 — the key survives recovery, and the usability requirement stays at five",
    run() {
      const nine = { loopRunId: "lr-7", scope: "53", level: "L2", cap: 3, phase: "build", cycle: 2, startedAt: "2026-09-08T10:00:00.000Z", id: "i", supervised: true };
      const rec = (over) => readLoopDeclaration([{ runId: "r", createdAt: "2026-09-08T11:00:00.000Z", brief: { loop: over } }]);

      const supervised = rec(nine);
      assert.deepEqual(Object.keys(supervised), ["loopRunId", "scope", "level", "cap", "startedAt", "supervised", "thinking", "promotedFrom", "refine", "sessions"], "eight projected keys, supervision sixth (141 appended thinking, 143/00 promotedFrom)");
      assert.equal(supervised.supervised, true);
      assert.equal(rec({ ...nine, supervised: false }).supervised, false);
      // The eight keys shipped today, with no `supervised` at all — every record already on disk.
      const { supervised: _dropped, ...eight } = nine;
      assert.equal(rec(eight).supervised, false);
      assert.deepEqual(Object.keys(rec(eight)), ["loopRunId", "scope", "level", "cap", "startedAt", "supervised", "thinking", "promotedFrom", "refine", "sessions"]);
      // The projection fails closed too.
      assert.equal(rec({ ...nine, supervised: "true" }).supervised, false);
      // Exactly the five required keys, and the five plus an unknown tenth.
      const five = { loopRunId: "lr-7", scope: "53", level: "L2", cap: 3, startedAt: "2026-09-08T10:00:00.000Z" };
      assert.equal(rec(five).supervised, false);
      assert.deepEqual(Object.keys(rec({ ...five, wibble: 1 })), ["loopRunId", "scope", "level", "cap", "startedAt", "supervised", "thinking", "promotedFrom", "refine", "sessions"], "an unknown key is not projected");
      // Unusable shapes recover nothing.
      assert.equal(rec({ ...nine, cap: undefined }), null);
      assert.equal(rec(undefined), null);
      assert.equal(rec("not an object"), null);
    },
  },
  {
    name: "2026-09-11 — a workspace's OWN ceilingMs governs its declarations, not the supervising node's; a member with none falls back to input.ceilingMs (the deadline-exhausted storm fix)",
    run() {
      // One lineage, ~1h of attempt time, reclaimed and resumable. Two workspaces, two ceilings.
      const start = "2026-09-08T10:00:00.000Z";
      const lineage = [settled("a", null, start, 3 * 60 * 60 * 1000, { failureReason: "runtime_offline", reclaimedAt: new Date(Date.parse(start) + 3 * 60 * 60 * 1000).toISOString(), attempt: 1 })];
      const workspaceWith = (ceilingMs) => ({ workspaceId: ceilingMs == null ? "no-ceiling" : `c${ceilingMs}`, projectRoot: "C:/m", items: [{ ref: "01", runs: lineage }], ...(ceilingMs == null ? {} : { ceilingMs }) });
      const ask2 = (workspace, inputCeiling) => decideSupervisedDeclarations({
        workspaces: [workspace], maxAttempts: 3, ceilingMs: inputCeiling, stalenessMs: STALENESS, now: NOW, isRunning, isStale, retryReadiness,
      }).rows.length;

      // The member's OWN 2h ceiling rejects a 3h lineage that this node's raised 12h would admit.
      assert.equal(ask2(workspaceWith(2 * 60 * 60 * 1000), 12 * 60 * 60 * 1000), 0, "the member's own 2h ceiling governs — NOT the node's 12h — so the exhausted lineage is not listed");
      assert.equal(ask2(workspaceWith(12 * 60 * 60 * 1000), 1), 1, "…and a member whose OWN ceiling is 12h IS listed, even though the node passed 1ms");
      // No per-workspace ceiling ⇒ the engine falls back to input.ceilingMs, exactly as before.
      assert.equal(ask2(workspaceWith(null), 12 * 60 * 60 * 1000), 1, "a member with no ceiling uses the node's, unchanged");
      assert.equal(ask2(workspaceWith(null), 1), 0, "…in both directions");
    },
  },
  // ── 130/04 task 03 — a honoured loop yields no row (ADR-004 §4-§5).
  //
  // The engine takes an ADDITIVE, default-absent `stopped: Set<loopRunId>`; the producer reads
  // the honoured marks through story 01's module and hands the set. The engine cases add that one
  // key to `ask`'s input and change nothing else; the producer cases drive `supervisedDeclarations`
  // through `mesh status --declarations` over an on-disk workspace — the identity suite's fixture
  // shape (`makeWorkspace`: milestone `53`, a `reclaimed()` record, one listed row), mirrored here
  // because `test/loop` is at its ceiling and a suite imports no sibling suite — under the
  // harness's isolated `AOF_GLOBAL_HOME`, whose `loopStopsDir()` holds the request. A request is
  // written through the module's own writers, never by hand, except the corrupt-file case.
  {
    name: "130/04 task03 — the engine drops a stopped declaration and only a stopped one",
    run() {
      const failedTimeout = [run({ state: "failed", failureReason: "timeout" })];
      const thousand = (withLr1) => new Set([...Array.from({ length: withLr1 ? 999 : 1000 }, (_, i) => `other-${i}`), ...(withLr1 ? ["lr-1"] : [])]);
      const rows = [
        ["absent", failedTimeout, undefined, 1],
        ["new Set()", failedTimeout, new Set(), 1],
        ["new Set([lr-1])", failedTimeout, new Set(["lr-1"]), 0],
        ["new Set([lr-2])", failedTimeout, new Set(["lr-2"]), 1],
        ["new Set([LR-1]) — matched exactly, never case-folded", failedTimeout, new Set(["LR-1"]), 1],
        ["a Set of 1,000 ids, lr-1 among them", failedTimeout, thousand(true), 0],
        ["a Set of 1,000 ids, lr-1 not among them", failedTimeout, thousand(false), 1],
        ["[lr-1] (an array, ill-typed)", failedTimeout, ["lr-1"], 1],
        ["{ has: () => true } (Set-like, not a Set)", failedTimeout, { has: () => true }, 1],
        ["\"lr-1\" (a string)", failedTimeout, "lr-1", 1],
        ["supervised: false — already skipped by the supervised guard", [run({ state: "failed", failureReason: "timeout", brief: { loop: loop({ supervised: false }) } })], new Set(["lr-1"]), 0],
        ["running, fresh — DROPPED: the skip precedes the liveness branch", [run()], new Set(["lr-1"]), 0],
        ["running, stale", [run({ heartbeatAt: "2026-09-08T11:00:00.000Z", updatedAt: "2026-09-08T11:00:00.000Z" })], new Set(["lr-1"]), 0],
        ["failed runtime_offline, reclaimed", [run({ state: "failed", failureReason: "runtime_offline", reclaimedAt: "2026-09-08T11:59:00.000Z" })], new Set(["lr-1"]), 0],
        ["cancelled, absent — not-retryable by the store's own verdict", [run({ state: "cancelled", heartbeatAt: null })], undefined, 0],
        ["cancelled, new Set([lr-1])", [run({ state: "cancelled", heartbeatAt: null })], new Set(["lr-1"]), 0],
        ["done, absent", [run({ state: "done", heartbeatAt: null })], undefined, 0],
      ];
      for (const [label, runs, stopped, expected] of rows) {
        const answer = ask(runs, stopped === undefined ? {} : { stopped });
        assert.equal(answer.rows.length, expected, `${label}: ${expected === 1 ? "one row for lr-1" : "none"}`);
        if (expected === 1) assert.equal(answer.rows[0].loopRunId, "lr-1", `${label}: the row is lr-1's`);
      }
      // The ill-typed inputs dropped nothing AND threw nothing — asserted by having answered.
      for (const stopped of [["lr-1"], { has: () => true }, "lr-1", 42, null]) {
        assert.doesNotThrow(() => ask(failedTimeout, { stopped }), `an ill-typed stopped (${typeof stopped}) throws nothing`);
      }
    },
  },
  {
    name: "130/04 task03 — two lineages in one workspace, one stopped",
    run() {
      const items = [
        { ref: "53", runs: [run({ runId: "a", state: "failed", failureReason: "timeout" })] },
        { ref: "60", runs: [run({ runId: "b", state: "failed", failureReason: "timeout", brief: { loop: loop({ loopRunId: "lr-2", scope: "60" }) } })] },
      ];
      const one = ask(null, { items, stopped: new Set(["lr-1"]) });
      assert.equal(one.rows.length, 1, "exactly one row");
      assert.deepEqual(one.rows[0], { workspaceId: "ws-1", projectRoot: "C:/repo", loopRunId: "lr-2", scope: "60", level: "L2", cap: 3 }, "lr-2's, carrying its six keys");
      assert.equal(ask(null, { items, stopped: new Set(["lr-1", "lr-2"]) }).rows.length, 0, "both stopped, none");
      assert.deepEqual(ask(null, { items }).rows.map((r) => r.loopRunId).sort(), ["lr-1", "lr-2"], "absent, both");
    },
  },
  {
    name: "130/04 task03 — absent and empty answer byte-identically, and the input's other keys are untouched",
    run() {
      const runs = [run({ state: "failed", failureReason: "timeout" })];
      const expected = { workspaceId: "ws-1", projectRoot: "C:/repo", loopRunId: "lr-1", scope: "53", level: "L2", cap: 3 };
      const answers = [ask(runs), ask(runs, { stopped: new Set() }), ask(runs, { stopped: null }), ask(runs, { stopped: undefined })];
      for (const answer of answers) {
        assert.deepEqual(answer, answers[0], "the four answers deep-equal one another");
        assert.deepEqual(answer.rows, [expected], "…and the suite's existing expected row");
        assert.deepEqual(Object.keys(answer.rows[0]), ["workspaceId", "projectRoot", "loopRunId", "scope", "level", "cap"], "exactly the six keys");
        assert.ok(Object.isFrozen(answer.rows[0]) && Object.isFrozen(answer.rows), "frozen");
      }
      // The input object is not mutated — its keys, and the set it carries, are as they were.
      const stopped = new Set(["lr-9"]);
      const input = {
        workspaces: [{ workspaceId: "ws-1", projectRoot: "C:/repo", items: [{ ref: "53", runs }] }],
        maxAttempts: 3, ceilingMs: CEILING, stalenessMs: STALENESS, now: NOW, isRunning, isStale, retryReadiness, stopped,
      };
      const keysBefore = Object.keys(input);
      const json = JSON.stringify({ ...input, isRunning: 1, isStale: 1, retryReadiness: 1, stopped: [...stopped] });
      decideSupervisedDeclarations(input);
      assert.deepEqual(Object.keys(input), keysBefore, "no key added or removed");
      assert.equal(JSON.stringify({ ...input, isRunning: 1, isStale: 1, retryReadiness: 1, stopped: [...input.stopped] }), json, "no value changed");
      assert.equal(input.stopped, stopped, "the set is the caller's own object, untouched");
    },
  },
  {
    name: "130/04 task03 — the engine imports nothing: no import statement, no require(, no dynamic import(",
    async run() {
      const here = path.dirname(fileURLToPath(import.meta.url));
      const source = await readFile(path.join(here, "..", "..", "packages", "work-loop", "src", "engine.mjs"), "utf8");
      const stripped = stripComments(source);
      assert.doesNotMatch(stripped, /(^|\n)\s*import\s/, "no import statement");
      assert.doesNotMatch(stripped, /\brequire\s*\(/, "no require(");
      assert.doesNotMatch(stripped, /\bimport\s*\(/, "no dynamic import(");
      assert.match(stripped, /new Set\(\)/, "the frozen empty Set is built from the global");
    },
  },
  {
    name: "130/04 task03 — the producer reads the marks from the one module and hands the set",
    async run() {
      await withProducerFixture(async ({ dir, status, stops }) => {
        const listed = { id: "lr-1", label: "loop 53", argv: ["work", "resume", "53"], cwd: dir, scope: "53", level: "L2", cap: 3 };
        const rowsOf = async () => (await status()).declarations.rows;

        // | does not exist | one row |
        assert.deepEqual(await rowsOf(), [listed], "no request: the row");

        // | is level 1 `requested` | one row — a draining loop keeps its row |
        await requestLoopStop(stops, { loopRunId: "lr-1", scope: "53", workspaceId: "ws-repo-a", by: { node: "node-1", pid: 1 } });
        assert.deepEqual(await rowsOf(), [listed], "level 1 requested: a draining loop keeps its row");
        // | is level 2 `requested` | one row |
        await requestLoopStop(stops, { loopRunId: "lr-1", scope: "53", workspaceId: "ws-repo-a", by: { node: "node-1", pid: 1 } });
        assert.deepEqual(await rowsOf(), [listed], "level 2 requested: still the row");
        await clearStopRequest(stops, "lr-1");

        // | is level 1 `honoured` | none |
        await requestLoopStop(stops, { loopRunId: "lr-1", scope: "53", workspaceId: "ws-repo-a", by: { node: "node-1", pid: 1 } });
        await markStopHonoured(stops, "lr-1");
        assert.deepEqual(await rowsOf(), [], "level 1 honoured: no row");
        await clearStopRequest(stops, "lr-1");

        // | is level 2 `honoured` with `cancelled` set | none |
        await requestLoopStop(stops, { loopRunId: "lr-1", scope: "53", workspaceId: "ws-repo-a", by: { node: "node-1", pid: 1 } });
        await requestLoopStop(stops, { loopRunId: "lr-1", scope: "53", workspaceId: "ws-repo-a", by: { node: "node-1", pid: 1 } });
        await markStopHonoured(stops, "lr-1", { cancelled: "run-1" });
        assert.deepEqual(await rowsOf(), [], "level 2 honoured, cancelled set: no row");
        await clearStopRequest(stops, "lr-1");

        // | is a corrupt file | one row — an unreadable mark drops nothing, and one degrade event |
        const events = [];
        setDegradeSinkForTest(() => ({ write: (event) => events.push(event) }));
        try {
          await mkdir(stops, { recursive: true });
          await writeFile(stopRequestPath(stops, "lr-1"), "{ not json", "utf8");
          assert.deepEqual(await rowsOf(), [listed], "a corrupt mark drops nothing");
          assert.equal(events.filter((e) => e.code === "loop-stop-request").length, 1, "reportDegrade(\"loop-stop-request\", …) was called once");
        } finally {
          setDegradeSinkForTest(undefined);
          await unlink(stopRequestPath(stops, "lr-1"));
        }

        // | exists `honoured` for `lr-2` only | one row for `lr-1` — the mark is keyed by id |
        await requestLoopStop(stops, { loopRunId: "lr-2", scope: "53", workspaceId: "ws-repo-a", by: { node: "node-1", pid: 1 } });
        await markStopHonoured(stops, "lr-2");
        assert.deepEqual(await rowsOf(), [listed], "a mark for another id drops nothing");
        await clearStopRequest(stops, "lr-2");
      });

      // | is `honoured` but the record is `supervised: false` | none — no row either way, ok true |
      await withProducerFixture(async ({ status, stops }) => {
        await requestLoopStop(stops, { loopRunId: "lr-1", scope: "53", workspaceId: "ws-repo-a", by: { node: "node-1", pid: 1 } });
        await markStopHonoured(stops, "lr-1");
        const answer = await status();
        assert.equal(answer.declarations.ok, true, "ok is still true");
        assert.deepEqual(answer.declarations.rows, [], "no row either way");
        await clearStopRequest(stops, "lr-1");
      }, { record: producerRecord({ brief: { loop: loop({ supervised: false }) } }) });
    },
  },
  {
    name: "130/04 task03 — a member whose config cannot be read keeps the existing fallback and is still read for marks",
    async run() {
      await withProducerFixture(async ({ root, dir, status, stops }) => {
        // A second workspace registered as a member of this node through the REAL write path
        // (`publishGlobalRegistryDescriptorsToStore`, what the launcher's propagation tick calls),
        // its config removed after registration.
        const memberDir = await makeProducerWorkspace(root, "repo-b");
        const env = process.env;
        const wsA = await loadWorkspace(dir, undefined, { env });
        const wsB = await loadWorkspace(memberDir, undefined, { env });
        const store = await openGlobalWorkProjectionStore({ env });
        try {
          for (const ws of [wsA, wsB]) {
            await publishNodeRecord(ws, "node-1", { nodeId: "node-1", host: "node-1", os: "win32", runtimes: ["codex"], aofVersion: "1.2.3", publishedAt: NOW });
            await publishGlobalRegistryDescriptorsToStore(store, ws, { now: NOW });
          }
        } finally {
          store.close();
        }
        await unlink(path.join(memberDir, ".aof", "aof.config.json"));

        const first = await status();
        assert.equal(first.declarations.ok, true);
        assert.deepEqual(first.declarations.skipped, [], "an unreadable config is not a skipped member");
        const byCwd = new Map(first.declarations.rows.map((row) => [row.cwd, row]));
        assert.ok(byCwd.has(dir) && byCwd.has(memberDir), `both members answer a row: ${JSON.stringify([...byCwd.keys()])}`);
        const { cwd: _a, ...intact } = byCwd.get(dir);
        const { cwd: _b, ...unreadable } = byCwd.get(memberDir);
        assert.deepEqual(unreadable, intact, "the member's row is exactly an intact member's, but for its own cwd — the ceiling fallback stands");

        await requestLoopStop(stops, { loopRunId: "lr-1", scope: "53", workspaceId: null, by: { node: "node-1", pid: 1 } });
        await markStopHonoured(stops, "lr-1");
        const second = await status();
        assert.deepEqual(second.declarations.rows, [], "the mark is read for the unreadable member all the same");
        assert.deepEqual(second.declarations.skipped, [], "and it is still not skipped");
        await clearStopRequest(stops, "lr-1");
      });
    },
  },
  {
    name: "130/04 task03 — the producer spells no path: readStopRequest and loopStopsDir come from the one module",
    async run() {
      const here = path.dirname(fileURLToPath(import.meta.url));
      const source = await readFile(path.join(here, "..", "..", "packages/core/src/application/bindings/mesh/declarations.mjs"), "utf8");
      const stripped = stripComments(source);
      assert.ok(dependencySpecifiers(source).some(edge => edge.parameter === "loopStopRequestServices" && edge.specifier === "../loop/stop-request.mjs"), "the supplied request service has one configured home");
      assert.match(stripped, /const \{[^}]*\breadStopRequest\b[^}]*\} = loopStopRequestServices/, "receives readStopRequest from the one module");
      assert.match(stripped, /const \{[^}]*\bloopStopsDir\b[^}]*\} = loopStopRequestServices/, "receives loopStopsDir from the one module");
      const implementation = stripComments(await readFile(path.join(here, "..", "..", "packages/mesh/src/declarations.mjs"), "utf8"));
      for (const symbol of ["readStopRequest", "loopStopsDir"]) {
        assert.match(stripped, new RegExp('createSupervisedDeclarations\\(\\{[^}]*\\b' + symbol + '\\b'), "core supplies the shared reader");
        assert.match(implementation, new RegExp('function createSupervisedDeclarations\\(\\{[^}]*\\b' + symbol + '\\b'), "the package accepts the shared reader");
      }
      assert.doesNotMatch(stripped + implementation, /loop-stops/, "spells no path segment");
      assert.match(implementation, /stopped:/, "hands the set to the engine");
    },
  },
  {
    name: "130/04 task03 — a dead supervised loop is stopped and stays stopped until resumed",
    async run() {
      await withProducerFixture(async ({ dir, status, stops }) => {
        const before = await status();
        assert.equal(before.declarations.rows.length, 1, "the reclaimed lineage is listed");

        // Story 02's core, the call `aof work loop 53 --stop` makes: no loop runs, so the request
        // is marked honoured at once.
        const workspace = await loadWorkspace(dir, undefined, { env: process.env });
        const answer = await stopLoop(workspace, { scope: "53", now: NOW });
        assert.equal(answer.ok, true, JSON.stringify(answer));
        assert.equal(answer.live, false, "not live");
        assert.equal(answer.state, "honoured", "honoured at once");
        assert.equal(answer.path, stopRequestPath(stops, "lr-1"), "in the isolated home");

        assert.deepEqual((await status()).declarations.rows, [], "no row for lr-1");

        // `--resume`'s clear (ADR-003 §6) — the call it makes, so no loop is launched here.
        const cleared = await clearStopRequest(stops, "lr-1");
        assert.equal(cleared.cleared, true);
        assert.deepEqual((await status()).declarations, before.declarations, "the row is back, deep-equal to the first answer");
      });
    },
  },
  // ── 131/11 task 04 — the hand-off to the supervisor (ADR-009 §6). The engine cases add the one
  // `resumeRequested` key to `ask`'s input; the producer and verb cases run the REAL CLI over the
  // on-disk fixture under the harness's isolated `AOF_GLOBAL_HOME`, whose `loopResumesDir()` holds the
  // request.
  {
    name: "131/11 task04 — what the decider yields for a supervised declaration (five rows)",
    run() {
      const done = [run({ state: "done", heartbeatAt: null })];
      for (const [label, stopped, resumeRequested, ceilingMs, expected] of [
        ["done, no stop mark, no resume request", undefined, undefined, CEILING, 0],
        ["done, no stop mark, a resume request", undefined, new Set(["lr-1"]), CEILING, 1],
        ["done, an honoured stop mark, a resume request", new Set(["lr-1"]), new Set(["lr-1"]), CEILING, 1],
        ["done, an honoured stop mark, no resume request", new Set(["lr-1"]), undefined, CEILING, 0],
        ["done, budget exhausted, a resume request", undefined, new Set(["lr-1"]), 1000, 0],
      ]) {
        const answer = ask(done, { ceilingMs, ...(stopped === undefined ? {} : { stopped }), ...(resumeRequested === undefined ? {} : { resumeRequested }) });
        assert.equal(answer.rows.length, expected, `${label}: ${expected === 1 ? "a row" : "no row"}`);
        if (expected === 1) assert.equal(answer.rows[0].loopRunId, "lr-1", label);
      }
      assert.equal(ask(done, { resumeRequested: ["lr-1"] }).rows.length, 0, "an ill-typed resumeRequested hands nothing back");
    },
  },
  {
    name: "131/11 task04 — a halted supervised loop is handed off by the CLI and then listed with aof work resume, and nothing is spawned (229/05: through aof work resume --hand-off)",
    async run() {
      const record = producerRecord({ state: "done", failureReason: null, reclaimedAt: null, heartbeatAt: null });
      await withProducerFixture(async ({ dir, status }) => {
        assert.equal((await status()).declarations.rows.length, 0, "a done supervised loop is not listed before the hand-off");
        const runsBefore = await readdir(path.join(dir, "wiki", "work", "53_milestone_fixture", "runs"));
        const run = cliIn(dir, ["work", "resume", "53", "--hand-off", "--json"]);
        assert.equal(run.status, 0, run.stderr);
        const answer = JSON.parse(run.stdout);
        assert.equal(answer.handedOff, true);
        assert.equal(answer.loopRunId, "lr-1");
        const request = JSON.parse(await readFile(path.join(loopResumesDir(), "lr-1.json"), "utf8"));
        assert.deepEqual(Object.keys(request), ["loopRunId", "scope", "workspaceId", "by", "requestedAt"], "the five keys");
        assert.deepEqual(Object.keys(request.by), ["node", "pid"], "by is { node, pid }, the stop record's shape");
        const rows = (await status()).declarations.rows;
        assert.equal(rows.length, 1, "now listed");
        assert.equal(rows[0].scope, "53");
        assert.deepEqual(rows[0].argv, ["work", "resume", "53"], `its argv is the lifecycle verb, with no level and no --resume: ${rows[0].argv.join(" ")}`);
        assert.deepEqual(await readdir(path.join(dir, "wiki", "work", "53_milestone_fixture", "runs")), runsBefore, "no run was started: nothing was spawned");
        const again = cliIn(dir, ["work", "resume", "53", "--hand-off", "--json"]);
        assert.equal(again.status, 0, "a second hand-off before the relaunch is idempotent");
        await unlink(path.join(loopResumesDir(), "lr-1.json"));
      }, { record });
    },
  },
  {
    name: "131/11 task04 — what the hand-off refuses (four rows, and the removed loop switches): non-zero, the code, and no request written (229/05: through aof work resume --hand-off)",
    async run() {
      const fresh = new Date().toISOString();
      for (const [label, record, code] of [
        ["unsupervised and halted", producerRecord({ state: "done", failureReason: null, reclaimedAt: null, heartbeatAt: null, brief: { loop: loop({ supervised: false }) } }), "loop-hand-off-not-supervised"],
        ["supervised with a live running run", producerRecord({ state: "running", failureReason: null, reclaimedAt: null, createdAt: fresh, heartbeatAt: fresh, updatedAt: fresh }), "loop-hand-off-running"],
        ["absent", null, "loop-hand-off-no-declaration"],
        ["last run on another node", producerRecord({ state: "done", failureReason: null, reclaimedAt: null, heartbeatAt: null, node: "node-9" }), "loop-hand-off-not-local"],
      ]) {
        await withProducerFixture(async ({ dir }) => {
          const run = cliIn(dir, ["work", "resume", "53", "--hand-off", "--json"]);
          assert.notEqual(run.status, 0, `${label}: non-zero`);
          assert.equal(JSON.parse(run.stdout).code, code, `${label}: ${run.stdout}`);
          if (code === "loop-hand-off-not-supervised") assert.match(JSON.parse(run.stdout).error, /aof work (loop 53 --resume|resume 53)/u, "it names the terminal command (229/05: stop.mjs still spells the old command; either spelling passes)");
          await assert.rejects(readFile(path.join(loopResumesDir(), "lr-1.json"), "utf8"), `${label}: no resume request is written`);
        }, { record });
      }
      await withProducerFixture(async ({ dir }) => {
        // 229/05: the exclusivity refusals went with the switches. The loop no longer has the switch at all, so
        // `aof work loop 53 --hand-off` is the CLI's unknown-flag answer, and writes nothing.
        for (const flag of ["--hand-off", "--reclaim"]) {
          const run = cliIn(dir, ["work", "loop", "53", flag, "--json"]);
          assert.notEqual(run.status, 0, `aof work loop 53 ${flag}: refused`);
          const answer = JSON.parse(run.stdout);
          assert.equal(answer.code, "unknown-flag", `aof work loop 53 ${flag}: ${run.stdout}`);
          assert.ok(answer.error.includes(`Unknown flag "${flag}" for work:loop`), answer.error);
        }
        await assert.rejects(readFile(path.join(loopResumesDir(), "lr-1.json"), "utf8"), "no resume request is written");
      }, { record: producerRecord({ state: "done", failureReason: null, reclaimedAt: null, heartbeatAt: null }) });
    },
  },
  // ── 191/04 tasks 00 and 01 — the start request (ADR-005). The verb cases run the REAL CLI over the
  // on-disk producer fixture (workspace id `ws-repo-a`, milestone 53) under the harness's isolated
  // `AOF_GLOBAL_HOME`, whose `loopStartsDir()` holds the request; the engine cases add the one
  // `startRequested` key to `ask`'s input. Every case removes the requests it wrote.
  {
    name: "191/04 task00 E1 — a scope that never ran gets a start request holding exactly five keys, and nothing is spawned (229/05: through aof work start --hand-off)",
    async run() {
      await rm(loopStartsDir(), { recursive: true, force: true });
      await withProducerFixture(async ({ dir }) => {
        const runsDir = path.join(dir, "wiki", "work", "53_milestone_fixture", "runs");
        const runsBefore = await readdir(runsDir);
        const run = cliIn(dir, ["work", "start", "53", "--hand-off", "--json"]);
        assert.equal(run.status, 0, run.stderr || run.stdout);
        const answer = JSON.parse(run.stdout);
        assert.equal(answer.ok, true);
        assert.equal(answer.requested, true);
        assert.equal(answer.scope, "53");
        assert.equal(path.dirname(answer.path), loopStartsDir(), `a path under <meshRoot>/loop-starts/: ${answer.path}`);
        assert.equal(path.basename(path.dirname(answer.path)), "loop-starts");
        const request = JSON.parse(await readFile(answer.path, "utf8"));
        assert.deepEqual(Object.keys(request), ["scope", "workspaceId", "by", "requestedAt", "level"], "exactly the five keys");
        assert.equal(request.scope, "53");
        assert.equal(request.workspaceId, "ws-repo-a");
        assert.equal(request.level, null, "level is null unless given");
        assert.deepEqual(await readdir(runsDir), runsBefore, "no run was started: nothing was spawned");
        const human = cliIn(dir, ["work", "start", "53", "--hand-off"]);
        assert.equal(human.status, 0, human.stderr);
        assert.match(human.stdout, /53 — start requested for the supervisor; nothing started here\./u);
      }, { record: null });
      await rm(loopStartsDir(), { recursive: true, force: true });
    },
  },
  {
    name: "191/04 task00 — a scope the grammar refuses is refused before any read, and its incompatible companions are refused (229/05: through aof work start --hand-off, the start verb's own refusals)",
    async run() {
      await rm(loopStartsDir(), { recursive: true, force: true });
      await withProducerFixture(async ({ dir }) => {
        // 229/05: the start verb resolves its ref first, so a scope the grammar refuses never reaches the request.
        const scoped = cliIn(dir, ["work", "start", "../x", "--hand-off", "--json"]);
        assert.notEqual(scoped.status, 0, "non-zero");
        assert.equal(JSON.parse(scoped.stdout).ok ?? false, false, scoped.stdout);
        // Its companions: --dry-run is the start verb's own refusal, a run flag the request cannot carry is
        // `start-hand-off-unsupported`, and a range is refused the same way. Each names the flag it refuses.
        for (const [flag, code] of [["--dry-run", "invalid-input"], ["--autonomous", "start-hand-off-unsupported"], ["--no-code-review", "start-hand-off-unsupported"]]) {
          const run = cliIn(dir, ["work", "start", "53", "--hand-off", flag, "--json"]);
          assert.notEqual(run.status, 0, `--hand-off ${flag}: refused`);
          const answer = JSON.parse(run.stdout);
          assert.equal(answer.code, code, `--hand-off ${flag}: ${run.stdout}`);
          assert.ok(answer.error.includes("--hand-off") || answer.error.includes(flag), `--hand-off ${flag}: names the flags: ${answer.error}`);
        }
        const range = cliIn(dir, ["work", "start", "53-54", "--hand-off", "--json"]);
        assert.notEqual(range.status, 0, "a range is refused");
        assert.deepEqual(await readStartRequests(loopStartsDir()), [], "no start request is written");
      }, { record: null });
    },
  },
  {
    name: "191/04 task00 E3, E4 — a halted supervised scope is refused toward resume, a running scope is refused, and neither writes a request",
    async run() {
      await rm(loopStartsDir(), { recursive: true, force: true });
      const fresh = new Date().toISOString();
      for (const [label, record, code] of [
        ["E3 · halted supervised", producerRecord({ state: "done", failureReason: null, reclaimedAt: null, heartbeatAt: null }), "loop-start-resumable"],
        ["E4 · running", producerRecord({ state: "running", failureReason: null, reclaimedAt: null, createdAt: fresh, heartbeatAt: fresh, updatedAt: fresh }), "loop-start-running"],
      ]) {
        await withProducerFixture(async ({ dir }) => {
          const run = cliIn(dir, ["work", "start", "53", "--hand-off", "--json"]);
          assert.notEqual(run.status, 0, `${label}: non-zero`);
          const answer = JSON.parse(run.stdout);
          assert.equal(answer.ok, false, label);
          assert.equal(answer.code, code, `${label}: ${run.stdout}`);
          if (code === "loop-start-resumable") {
            assert.ok(answer.error.includes("/loop resume 53"), `names /loop resume 53: ${answer.error}`);
            assert.match(answer.error, /aof work (loop 53|resume 53) --hand-off/u, `names the hand-off command (229/05: stop.mjs still spells aof work loop 53 --hand-off): ${answer.error}`);
          }
          assert.deepEqual(await readStartRequests(loopStartsDir()), [], `${label}: no start request is written`);
        }, { record });
      }
    },
  },
  {
    name: "191/04 task00 E5 — two requests a second apart leave one request, holding the later requestedAt",
    async run() {
      await rm(loopStartsDir(), { recursive: true, force: true });
      await withProducerFixture(async ({ dir }) => {
        const workspace = await loadWorkspace(dir, undefined, { env: process.env });
        const first = await handOffStart(workspace, { scope: "53", now: () => new Date("2026-11-12T10:00:00.000Z") });
        const second = await handOffStart(workspace, { scope: "53", now: () => new Date("2026-11-12T10:00:01.000Z") });
        assert.equal(first.ok, true, JSON.stringify(first));
        assert.equal(second.path, first.path, "one home per workspace and scope");
        const standing = (await readStartRequests(loopStartsDir())).filter((request) => request.scope === "53");
        assert.equal(standing.length, 1, "exactly one start request for 53");
        assert.equal(standing[0].requestedAt, "2026-11-12T10:00:01.000Z");
      }, { record: null });
      await rm(loopStartsDir(), { recursive: true, force: true });
    },
  },
  {
    name: "191/04 task01 E2 — the next poll lists a fresh supervised start, with no --resume, and a level rides the argv (229/05: through aof work start)",
    async run() {
      await rm(loopStartsDir(), { recursive: true, force: true });
      const route = _aofApplication.getCommand("work:start").cli.route;
      await withProducerFixture(async ({ dir, status }) => {
        assert.deepEqual((await status()).declarations.rows, [], "no row before the request");
        await requestLoopStart(loopStartsDir(), { scope: "53", workspaceId: "ws-repo-a", by: { node: "node-1", pid: 1 } });
        const rows = (await status()).declarations.rows;
        assert.deepEqual(rows, [{
          id: "start:ws-repo-a:53",
          label: "loop 53",
          argv: [...route, "53", "--supervised"],
          cwd: dir,
          scope: "53",
          level: null,
          cap: null,
        }], "one start row: the route, the scope and --supervised, with no --resume");
        await requestLoopStart(loopStartsDir(), { scope: "53", workspaceId: "ws-repo-a", by: { node: "node-1", pid: 1 }, level: "L3" });
        const levelled = (await status()).declarations.rows;
        assert.deepEqual(levelled.map((row) => row.argv), [[...route, "53", "--level", "L3", "--supervised"]], "a level rides the argv before --supervised");
        await requestLoopStart(loopStartsDir(), { scope: "53", workspaceId: "ws-other", by: { node: "node-1", pid: 1 } });
        assert.equal((await status()).declarations.rows.length, 1, "a request for a workspace this node does not serve starts nothing");
      }, { record: null });
      await rm(loopStartsDir(), { recursive: true, force: true });
    },
  },
  {
    name: "191/04 task01 — a scope already running yields no start row, and a resume row is unchanged",
    async run() {
      await rm(loopStartsDir(), { recursive: true, force: true });
      const fresh = new Date().toISOString();
      const live = producerRecord({ state: "running", failureReason: null, reclaimedAt: null, createdAt: fresh, heartbeatAt: fresh, updatedAt: fresh });
      await withProducerFixture(async ({ dir }) => {
        await requestLoopStart(loopStartsDir(), { scope: "53", workspaceId: "ws-repo-a", by: { node: "node-1", pid: 1 } });
        const workspace = await loadWorkspace(dir, undefined, { env: process.env });
        const rows = (await meshStatusCommand.run({ now: fresh, declarations: true }, { workspace, globalWorkStoreOptions: { env: process.env } })).declarations.rows;
        assert.equal(rows.some((row) => row.id === "start:ws-repo-a:53"), false, `no start row: ${JSON.stringify(rows.map((row) => row.id))}`);
        assert.deepEqual(rows.map((row) => row.id), ["lr-1"], "the live loop is listed on its own liveness");
      }, { record: live });
      await rm(loopStartsDir(), { recursive: true, force: true });

      await withProducerFixture(async ({ status }) => {
        await requestLoopResume(loopResumesDir(), { loopRunId: "lr-1", scope: "53", workspaceId: "ws-repo-a", by: { node: "node-1", pid: 1 } });
        const rows = (await status()).declarations.rows;
        assert.equal(rows.length, 1, "the handed-back declaration is listed");
        assert.deepEqual(rows[0].argv, ["work", "resume", "53"], `its argv is aof work resume 53 (229/05): ${rows[0].argv.join(" ")}`);
        assert.equal(rows[0].argv.includes("--supervised"), false, "and carries no --supervised");
        await unlink(path.join(loopResumesDir(), "lr-1.json"));
      }, { record: producerRecord({ state: "done", failureReason: null, reclaimedAt: null, heartbeatAt: null }) });
    },
  },
  // ── 229/05 task 02 — the supervisor relaunches through the lifecycle verbs (ADR-006 §4).
  {
    name: "229/05 task02 E11 · the supervisor relaunches a halted supervised start through resume",
    async run() {
      const record = producerRecord({ state: "done", failureReason: null, reclaimedAt: null, heartbeatAt: null });
      await withProducerFixture(async ({ dir, status }) => {
        // Given a supervised start on 53 that halted, with a resume request written for it
        const handed = cliIn(dir, ["work", "resume", "53", "--hand-off", "--json"]);
        assert.equal(handed.status, 0, handed.stderr || handed.stdout);
        // When the supervisor reads its declarations on its next poll
        const rows = (await status()).declarations.rows;
        // Then the command it launches is "aof work resume 53"
        assert.equal(rows.length, 1);
        assert.deepEqual(rows[0].argv, ["work", "resume", "53"], "no level, no --resume, no --supervised");
        await unlink(path.join(loopResumesDir(), "lr-1.json"));
      }, { record });
    },
  },
  {
    name: "229/05 task02 · the supervisor starts a requested scope through start",
    async run() {
      await rm(loopStartsDir(), { recursive: true, force: true });
      await withProducerFixture(async ({ dir, status }) => {
        // Given a start request for 53, written by `aof work start 53 --hand-off`
        const handed = cliIn(dir, ["work", "start", "53", "--hand-off", "--json"]);
        assert.equal(handed.status, 0, handed.stderr || handed.stdout);
        // When the supervisor reads its declarations on its next poll
        const rows = (await status()).declarations.rows;
        // Then the command it launches is "aof work start 53 --supervised"
        assert.deepEqual(rows.map((row) => row.argv), [["work", "start", "53", "--supervised"]]);
        const levelled = cliIn(dir, ["work", "start", "53", "--hand-off", "--level", "L3", "--json"]);
        assert.equal(levelled.status, 0, levelled.stderr || levelled.stdout);
        assert.deepEqual((await status()).declarations.rows.map((row) => row.argv), [["work", "start", "53", "--level", "L3", "--supervised"]], "a level rides before --supervised");
      }, { record: null });
      await rm(loopStartsDir(), { recursive: true, force: true });
    },
  },
  {
    name: "229/05 task02 · a resume or start request written before this change is still honoured",
    async run() {
      await rm(loopStartsDir(), { recursive: true, force: true });
      // The old `aof work loop 53 --hand-off` wrote its request through handOffLoop: the same writer, the same five keys.
      await withProducerFixture(async ({ dir, status }) => {
        const workspace = await loadWorkspace(dir, undefined, { env: process.env });
        const handed = await handOffLoop(workspace, { scope: "53", now: NOW });
        assert.equal(handed.ok, true, JSON.stringify(handed));
        const request = JSON.parse(await readFile(path.join(loopResumesDir(), "lr-1.json"), "utf8"));
        assert.deepEqual(Object.keys(request), ["loopRunId", "scope", "workspaceId", "by", "requestedAt"], "the file keeps the shape it always had");
        assert.deepEqual((await status()).declarations.rows.map((row) => row.argv), [["work", "resume", "53"]], "relaunched through resume");
        await unlink(path.join(loopResumesDir(), "lr-1.json"));
      }, { record: producerRecord({ state: "done", failureReason: null, reclaimedAt: null, heartbeatAt: null }) });
      // A start request in the shape `aof work loop 53 --hand-off-start` wrote: five keys, level null.
      await withProducerFixture(async ({ status }) => {
        await requestLoopStart(loopStartsDir(), { scope: "53", workspaceId: "ws-repo-a", by: { node: "node-1", pid: 1 } });
        const [file] = await readdir(loopStartsDir());
        assert.deepEqual(Object.keys(JSON.parse(await readFile(path.join(loopStartsDir(), file), "utf8"))), ["scope", "workspaceId", "by", "requestedAt", "level"]);
        assert.deepEqual((await status()).declarations.rows.map((row) => row.argv), [["work", "start", "53", "--supervised"]], "started through start");
      }, { record: null });
      await rm(loopStartsDir(), { recursive: true, force: true });
    },
  },
  {
    name: "191/04 task01 — start rows are gated by the compute budget like every row (the engine over literal requests)",
    run() {
      const request = { workspaceId: "ws-1", scope: "191", level: null };
      const admitted = ask([], { items: [], startRequested: [request] });
      assert.deepEqual(admitted.starts, [{ workspaceId: "ws-1", projectRoot: "C:/repo", scope: "191", level: null }], "an admitting budget starts it");
      assert.deepEqual(admitted.rows, [], "a start is never a declaration row");
      assert.deepEqual(ask([], { items: [], ceilingMs: 0, startRequested: [request] }).starts, [], "a budget that admits no launch starts nothing");
      // Beside a relaunch the same budget refuses: neither row is answered.
      const spent = ask([run({ state: "failed", failureReason: "runtime_offline", attempt: 2 })], { ceilingMs: 0, startRequested: [{ ...request, scope: "192" }] });
      assert.deepEqual([spent.rows.length, spent.starts.length], [0, 0], "the gate applies to every row alike");
      assert.deepEqual(ask([], { items: [], startRequested: [request, request] }).starts.length, 1, "two requests for one scope start it once");
      assert.deepEqual(ask([], { items: [] }).starts, [], "an absent list starts nothing");
      assert.deepEqual(ask([], { items: [], startRequested: "191" }).starts, [], "an ill-typed list starts nothing");
      const listed = ask([run()], { startRequested: [{ ...request, scope: "53" }] });
      assert.deepEqual([listed.rows.length, listed.starts.length], [1, 0], "a scope with a row of its own is not started beside it");
    },
  },
  // ── 191/04 task 03 (F-14) — a start resolves the workspace the mesh already knows. Each case writes
  // a workspace under a REAL temp root (`realpath`, so the CLI's cwd and the loaded workspace derive
  // one id on macOS's symlinked tmpdir) whose config pins no `mesh.workspaceId` unless the case pins
  // one, runs the REAL CLI under the harness's isolated `AOF_GLOBAL_HOME`, and removes what it wrote.
  {
    name: "191/04 task03 R1 — an unpinned, published project gets a start request under its derived id, and the supervisor is handed its start row",
    async run() {
      await rm(loopStartsDir(), { recursive: true, force: true });
      await withStartWorkspace(async ({ dir, workspace, status }) => {
        const ws = await workspace();
        assert.equal(ws.config?.mesh?.workspaceId, undefined, "Given: the config pins no mesh.workspaceId");
        const derived = workspaceIdFromPath(dir);
        // And the mesh registers it under the id derived from that root — the publish's own write path.
        const registered = await registerOnNode(ws);
        try {
          assert.ok(registered.includes(derived), `the mesh registers ${derived}: ${JSON.stringify(registered)}`);

          // When `aof work loop 22 --hand-off-start --json` runs in "ws-p".
          const run = cliIn(dir, ["work", "start", "22", "--hand-off", "--json"]);
          assert.equal(run.status, 0, run.stderr || run.stdout);
          const answer = JSON.parse(run.stdout);
          assert.equal(answer.ok, true, run.stdout);
          assert.equal(answer.requested, true);
          assert.equal(path.dirname(answer.path), loopStartsDir(), `a request under <meshRoot>/loop-starts/: ${answer.path}`);
          assert.equal(path.basename(loopStartsDir()), "loop-starts");
          const request = JSON.parse(await readFile(answer.path, "utf8"));
          assert.equal(request.workspaceId, derived, "the request names the derived id the mesh registered");
          assert.equal(request.scope, "22");

          // R1 · the supervisor is handed a start row for it: exactly one fresh --supervised row, at its root.
          const route = _aofApplication.getCommand("work:start").cli.route;
          const rows = (await status()).declarations.rows.filter((row) => row.scope === "22");
          assert.deepEqual(rows, [{
            id: `start:${derived}:22`,
            label: "loop 22",
            argv: [...route, "22", "--supervised"],
            cwd: dir,
            scope: "22",
            level: null,
            cap: null,
          }], "exactly one fresh --supervised row for 22, at ws-p's project root");
        } finally {
          await forgetRegistration(derived);
        }
      });
      await rm(loopStartsDir(), { recursive: true, force: true });
    },
  },
  {
    name: "191/04 task03 R1 — a standalone node (no registered member) is handed the same start row: the producer's fallback resolves the id too",
    async run() {
      await rm(loopStartsDir(), { recursive: true, force: true });
      await withStartWorkspace(async ({ dir, status }) => {
        const derived = workspaceIdFromPath(dir);
        const run = cliIn(dir, ["work", "start", "22", "--hand-off", "--json"]);
        assert.equal(run.status, 0, run.stderr || run.stdout);
        assert.equal(JSON.parse(await readFile(JSON.parse(run.stdout).path, "utf8")).workspaceId, derived);
        const rows = (await status()).declarations.rows.filter((row) => row.scope === "22");
        assert.deepEqual(rows.map((row) => [row.id, row.cwd, row.argv.at(-1)]), [[`start:${derived}:22`, dir, "--supervised"]], "one fresh --supervised row, at the root");
      });
      await rm(loopStartsDir(), { recursive: true, force: true });
    },
  },
  {
    name: "191/04 task03 R1 — a pinned id still wins",
    async run() {
      await rm(loopStartsDir(), { recursive: true, force: true });
      await withStartWorkspace(async ({ dir }) => {
        assert.notEqual(workspaceIdFromPath(dir), "a7fc47eec5f91bc0", "the pin differs from the derivation, so the case can tell them apart");
        const run = cliIn(dir, ["work", "start", "22", "--hand-off", "--json"]);
        assert.equal(run.status, 0, run.stderr || run.stdout);
        const request = JSON.parse(await readFile(JSON.parse(run.stdout).path, "utf8"));
        assert.equal(request.workspaceId, "a7fc47eec5f91bc0", "the request names the pinned id");
      }, { name: "ws-a", pin: "a7fc47eec5f91bc0" });
      await rm(loopStartsDir(), { recursive: true, force: true });
    },
  },
  {
    name: "191/04 task03 R2 — no workspace id resolves at all: refused loop-start-no-workspace, naming mesh.workspaceId in .aof/aof.config.json and not aof mesh identity",
    async run() {
      await rm(loopStartsDir(), { recursive: true, force: true });
      // A workspace with no project root (and no work dir, the derivation's other anchor) and no pin:
      // the CLI always loads a rooted workspace, so the command face `aof work loop` runs is driven
      // directly with the input its `--hand-off --json` argv parses to (229/05: the start verb's request).
      const workspace = { config: { mesh: { nodeId: "node-1" } } };
      const startCommand = _aofApplication.getCommand("work:start");
      await assert.rejects(startCommand.run({ ref: "22", handOff: true }, { workspace, invokeRegistered: async () => ({ type: "item", item: "22" }) }), (error) => {
        assert.equal(error.code, "loop-start-no-workspace", String(error?.message));
        assert.match(error.message, /`mesh\.workspaceId`/u, `names mesh.workspaceId: ${error.message}`);
        assert.match(error.message, /\.aof\/aof\.config\.json/u, `names the project's .aof/aof.config.json: ${error.message}`);
        assert.doesNotMatch(error.message, /aof mesh identity/u, `does not name aof mesh identity: ${error.message}`);
        return true;
      });
      const answer = await handOffStart(workspace, { scope: "22" });
      assert.deepEqual([answer.ok, answer.code], [false, "loop-start-no-workspace"], "the core answers the refusal as a value");
      assert.deepEqual(await readStartRequests(loopStartsDir()), [], "nothing is requested");
    },
  },
];

// 191/04 task 03 — a workspace "ws-p" under a real temp root, its config naming the node but pinning
// no `mesh.workspaceId` unless `pin` is given; `status()` is `mesh status --declarations` over it.
async function withStartWorkspace(fn, { name = "ws-p", pin } = {}) {
  const root = await realpath(await mkdtemp(path.join(os.tmpdir(), "aof-loop-start-")));
  try {
    const dir = await makeProducerWorkspace(root, name, { record: null });
    // 229/05: `aof work start 22 --hand-off` resolves its ref before it writes the request, so milestone 22 exists.
    const itemDir = path.join(dir, "wiki", "work", "22_milestone_started");
    await mkdir(itemDir, { recursive: true });
    await writeFile(path.join(itemDir, "SPEC.md"), `---
type: milestone
number: 22
slug: started
title: Started
status: in-progress
depends: []
created: 2026-09-08
updated: 2026-09-08
schema: 1
aofVersion: 0.1.0
---
# Started
`);
    await writeFile(path.join(dir, ".aof", "aof.config.json"), JSON.stringify({
      name, work: { dir: "wiki/work" }, mesh: { nodeId: "node-1", ...(pin == null ? {} : { workspaceId: pin }) },
    }, null, 2));
    const workspace = () => loadWorkspace(dir, undefined, { env: process.env });
    const status = async () => meshStatusCommand.run({ now: NOW, declarations: true }, { workspace: await workspace(), globalWorkStoreOptions: { env: process.env } });
    return await fn({ dir, workspace, status });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

// Registers `ws` as a member of node-1 through the publish's own write path, and answers the ids
// node-1 now carries.
async function registerOnNode(ws) {
  const store = await openGlobalWorkProjectionStore({ env: process.env });
  try {
    await publishNodeRecord(ws, "node-1", { nodeId: "node-1", host: "node-1", os: "darwin", runtimes: ["claude"], aofVersion: "1.2.3", publishedAt: NOW });
    await publishGlobalRegistryDescriptorsToStore(store, ws, { now: NOW });
    return store.db.prepare("SELECT workspace_id FROM global_node_workspaces WHERE node_id = ?").all("node-1").map((row) => row.workspace_id);
  } finally {
    store.close();
  }
}

async function forgetRegistration(workspaceId) {
  const store = await openGlobalWorkProjectionStore({ env: process.env });
  try {
    forgetNodeWorkspace(store, "node-1", workspaceId);
  } finally {
    store.close();
  }
}
