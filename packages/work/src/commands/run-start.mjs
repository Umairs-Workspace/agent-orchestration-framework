import { readdir } from "node:fs/promises";
import { commandError } from "@aof/contracts/error";
import { currentRunPhase } from "@aof/contracts/legacy-run-values";
import { heartbeatFromConfig, maxAttemptsFromConfig } from "@aof/contracts/loop-bounds";
import { readItemPlan } from "../plan-gate.mjs";

// Both forms are read by the loop. Check each independently so an ordinary
// phase in one cannot mask coordinator fields in the other.
function declaresDecisionReview(brief) {
  return brief != null && (["decision-review", "decision-checkpoint", "decision-resolution"].includes(brief.phase)
    || ["coordinated", "decisionReview", "decisionCheckpoint", "decisionProgress", "decisionReviewResult"]
      .some(key => Object.hasOwn(brief, key)));
}

// A spec milestone's build and verify count only against the revision its plan was assessed at. The loop stamps
// that revision on the runs it mints; a run minted by hand gets it here, read from the plan and never from the caller.
async function withDeliveryRevision(item, brief) {
  if (item.type !== "milestone" || !["build", "verify"].includes(currentRunPhase(brief?.loop?.phase ?? brief?.phase))) return brief;
  const assessed = (await readItemPlan(item))?.plan?.assessed;
  return assessed?.delivery === "spec" && assessed.revision ? { ...brief, deliveryRevision: assessed.revision } : brief;
}

// A story's run with no phase reads as its build (`currentBuildRun`) but keeps no record of the change, so a
// later review has nothing to judge (chore 249). It is not captured instead: `aof:manual` and `aof:teach` close
// such a run before the operator writes a line, and an empty change would review clean.
function phaseWarning(item, brief) {
  if (item.type !== "story" || (brief?.loop?.phase ?? brief?.phase) != null) return null;
  return { code: "run-phase-missing", message: "This run names no phase, so acceptance counts it as " + item.ref
    + "'s build, and it keeps no record of what changed. An agent's run should name one: --brief '{\"phase\":\"build\"}' (or refine, review, verify). A build you write yourself needs none." };
}

// Core supplies configured resolution, execution, mesh and transition services.
export function createRunStartCommand({ checkDecisions, resolveItemExact, requireLocalCheckout, resolveDrivenRun, listStreamCacheFirst, localItemsOnly, reportReachThroughSkips, readRuns, runsDir, shouldRetry, isNodeStale, resolveStalenessSeconds, readPresenceRecord, meshNodeIdOf, transitionRunStart, transitionStaleRunsReclaimed, renderWithPropagationWarnings, threadPropagationWarnings, lockContextFor, resolveSessionIdFromLiveStore, resolveWorkspaceId }) {
// work:run-start — mint a new run for an item, ALREADY in `running` (19/ADR-001:
// work:run-start creates-and-begins; the operator triggers and runs in one step).
//
// Mesh no longer takes a git-bus lease before minting. A mesh-configured run carries
// this machine node id on the run record, then publishes the workspace snapshot into
// the global mesh store for WebSocket/backstop propagation.
//
// WHY IT IS REGISTERED — the comment that stood above this module's entry in `src/command-core.mjs`,
// moved here unedited (119/02, FF-11908: the registry cites, it does not explain).
//
//   milestone 19 — work-run-lifecycle (story 01: run-commands — the three work:run-*
//   commands register into the SAME core; ADR-003). Each is a thin wrapper over
//   story 00's src/run-store.mjs (the next.mjs-over-nextWork idiom): run-start /
//   run-complete are WRITES (resolveItemExact — a typo never writes to the wrong
//   item), run-status is the READ (resolveItem slug-fallback tolerated). Additive,
//   exactly the 08 move — the registry-derived bijection auto-covers their presence.
// m43 / story 06 (ADR-005) — the fleet sweep below is a CONTROL-SIDE read and migrates onto
// the cache-first seam; `localItemsOnly` is the shared reach-through filter, because the
// sweep reads run RECORDS out of each candidate's folder and a cache-answered row has none.
// m43 / ADR-003 — the item-lock CONTEXT this verb hands the mint seam. The seam owns
// the refusal; this command owns only the two facts it already has (its resolved
// workspace identity, and the fact that a hand-typed mint carries no assignment).
// 96/ADR-001 §2 — the id ladder's SECOND rung, and the only other one reachable from a
// phase command (the env rung is unset in a tool shell). It reads the liveness store
// from that store's own home; this command supplies the key and nothing else.

// The restart-time reclaim scan consumes the heartbeat duration from the loop-bound
// authority. The store remains config-blind; this command passes the resolved value.

const runStartCommand = {
  id: "work:run-start",
  input: {
    type: "object",
    properties: {
      ref: { type: "string" },
      sessionId: { type: "string" },
      brief: { type: "object" },
      // `now` (ISO-8601 UTC-Z) is an INJECTED clock (the mesh:heartbeat/mesh:status
      // white-box idiom, 22/R2 — a test input, never a CLI flag): it drives the claim
      // stamp, the reclaim scan, and the deterministic runId; absent ⇒ wall-clock.
      now: { type: "string" },
    },
    required: ["ref"],
    additionalProperties: false,
  },

  async run(input, ctx) {
    const ref = typeof input.ref === "string" ? input.ref.trim() : "";

    // The WRITE resolves by EXACT ref — never the free-text slug fallback the read
    // command tolerates. A typo'd/partial ref → ref-not-found, never the wrong item.
    const item = await resolveItemExact(ctx, ref);
    if (!item) throw commandError(`No item resolves to ref "${ref}".`, "ref-not-found", 404);
    // m43 / story 06 (ADR-010/R6.4) — the SECOND door that writes through `item.dir`: a run
    // record is minted under it. A ref that resolves only from the cache has no folder here,
    // and minting one would create a second authority for an item another node owns — the
    // disease, reintroduced by the cure. Refuse coded, before the reclaim scan or any write.
    requireLocalCheckout(item, ref);
    if (declaresDecisionReview(input.brief) || declaresDecisionReview(input.brief?.loop)) {
      throw commandError("Decision review is reserved for aof work drive decision-review <owner>.", "invalid-brief", 400);
    }
    if (currentRunPhase(input.brief?.loop?.phase ?? input.brief?.phase) === "build") await checkDecisions?.(ctx, item);

    // THE DRIVER OWNS ITS RUN (resolveDrivenRun — the run-complete mirror). A session a
    // shell spawned is already running AS a run that shell minted; the bundle's "mint on
    // entry" is the un-driven regime's first act and, under a driver, was refused
    // `duplicate-run` by the store — an error the agent had to read past on every driven
    // phase. Now it is answered with the run the session is running as: no reclaim scan
    // (the driver's heartbeat is what keeps that run fresh), no mint, no event. A
    // DIFFERENT item's ref falls through — a driven milestone orchestrator still mints
    // each story's run beneath its own.
    const driven = await resolveDrivenRun(ctx, item);
    if (driven != null) return { ...driven.record, driven: true };

    const brief = await withDeliveryRevision(item, input.brief);
    const ws = ctx.workspace;
    const config = ws.config ?? {};
    // THE CONFIG GATE (ADR-004/ADR-006) — the ONE shared predicate (mesh-gate.mjs):
    // the mesh branch exists only for a mesh-configured install. With no
    // config.mesh.nodeId every mesh step below is skipped and the command is
    // byte-identical to today's single-node run-start.
    const meshNodeId = meshNodeIdOf(config);
    const nowIso = typeof input.now === "string" && input.now.length > 0 ? input.now : new Date().toISOString();

    // THE SESSION-ID LADDER (96/ADR-001 §2), resolved ONCE, ahead of both mint edges so
    // the mesh and the single-node floor cannot answer differently. The `--session` flag
    // keeps priority — 48/ADR-001's order, unchanged — and only when it supplies nothing
    // is the liveness store consulted. `null` is a first-class answer: the run is minted
    // unattributable rather than attributed to a guess (ADR-001 §3).
    //
    // §4 — the answering rung is reported by the FACE and never written onto the record.
    // A field naming the rung would hand `work-observe` a SECOND attribution vocabulary
    // to interpret, and the record already carries everything the join needs.
    const flagSessionId = typeof input.sessionId === "string" && input.sessionId.length > 0 ? input.sessionId : null;
    let sessionId = flagSessionId;
    let sessionSource = flagSessionId != null ? "flag" : null;
    if (sessionId == null) {
      const fromStore = await resolveSessionIdFromLiveStore(ws, {
        nodeId: meshNodeId,
        workspaceId: resolveWorkspaceId(ws),
        now: nowIso,
        config,
      });
      if (fromStore != null) {
        sessionId = fromStore;
        sessionSource = "live-store";
      }
    }
    // The envelope key exists only when a rung answered — an absent key NAMES no rung,
    // which is exactly what a mint that resolved no id has to say.
    const unphased = phaseWarning(item, brief);
    const withSource = (record) => ({ ...record, ...(sessionSource == null ? {} : { sessionSource }), ...(unphased == null ? {} : { phaseWarning: unphased }) });

    // (0) Restart-time reclaim (20/ADR-004), fleet-widened under mesh (26/ADR-006): a
    // run orphaned by a crash leaves a stale `running` record that would wedge a
    // restart (dedup would refuse the new mint) — and on a fleet, a CRASHED PEER's
    // orphan would wedge its item for everyone. Build the scan set, then settle each
    // stale run through the ONE reclaim edge. The status rollback that used to be an
    // inline loop HERE (a hand copy of the ledger's rollback-status reactor, and the
    // half the control tick never had) is now the declared cascade of the
    // `run.completed` a reclaim raises — m42 wave (d) leg d4, port 2.
    const stalenessThreshold = heartbeatFromConfig(ws);
    const scanSet = [];
    // m43 / story 06 — the sweep's candidate set is the CACHE-FIRST one, so a peer's orphaned run on an
    // item this checkout has never held is visible to the reclaim at all. A row whose folder is not on
    // this node is SKIPPED, never faulted on and never given a fabricated `runs/` path (ADR-010/R6.4):
    // a run record this node cannot read is one it could not reclaim either. Reported, not swallowed —
    // a run record is a frozen shape with nowhere to carry it, so the durable degrade sink is where the
    // skip is answerable. Read once, for both installs (228/ADR-003 §2 widened the sweep to the install
    // with no mesh node id). The listing is the stream's, not the bare enumerator's, because its rows
    // carry each item's status — the one fact the accepted-item sweep needs before it touches a disk.
    const swept = localItemsOnly(await listStreamCacheFirst(ws, { all: true, globalWorkStoreOptions: ctx.globalWorkStoreOptions ?? {} }));
    reportReachThroughSkips("work:run-start fleet sweep", swept.skipped);
    // 228/ADR-003 §2 — THE ACCEPTED-ITEM SWEEP. An accepted item can still hold a `running` run (a
    // parked ask, a session that accepted without minting), and nothing mints on a `done` item, so the
    // sweep must reach it. Cheapest first: the status comes off the listing already built, so an item
    // that is not `done` costs nothing here; only a `done` item's `runs/` is statted, and only one that
    // holds a folder has its records parsed. `ownerKeepsHands` is the one thing that differs between
    // installs: whether a run's owner may still be alive. The scan is told WHICH runs qualify
    // (`reclaimableByRef`) because it takes every stale run in an item it is handed, and a run whose
    // owner is alive must not be taken just because another run in the same item was not.
    const reclaimableByRef = new Map();
    const acceptedItemHoldingReclaimableRun = async (candidate, ownerKeepsHands) => {
      if (candidate.status !== "done") return null;
      let entries = [];
      try {
        entries = await readdir(runsDir(candidate));
      } catch {
        return null; // no runs/ dir ⇒ no runs at all — absence is benign
      }
      if (entries.length === 0) return null;
      const eligible = new Set();
      for (const run of await readRuns(candidate)) {
        if (run.state !== "running") continue;
        if (!(await ownerKeepsHands(run))) eligible.add(run.runId);
      }
      if (eligible.size === 0) return null;
      reclaimableByRef.set(candidate.ref, eligible);
      return candidate;
    };
    if (meshNodeId) {
      // THE DUAL-STALENESS PREFILTER (ADR-006.2/6.3 — orchestration; the store stays
      // fleet-blind): presence has PRECEDENCE. Only a run owned by an affirmatively
      // presence-STALE peer may reach the scan; the scan's own heartbeat gate
      // (unchanged) is the second half of the dual guard.
      const nowMs = Date.parse(nowIso);
      const presenceThresholdMs = resolveStalenessSeconds(config) * 1000;
      const presenceByNode = new Map();
      const ownerIsStale = async (node) => {
        if (!presenceByNode.has(node)) presenceByNode.set(node, await readPresenceRecord(ws, node));
        const presence = presenceByNode.get(node);
        // No presence record ⇒ UNKNOWN liveness, not staleness (the m23 lock) —
        // hands off, the KR2-safe direction. Fresh ⇒ hands off, unconditionally.
        if (presence == null || typeof presence.heartbeatAt !== "string") return false;
        return isNodeStale(presence, nowMs, presenceThresholdMs);
      };
      // The cheap prefilter floor: FOREIGN runs live ONLY under runs/<node>/ (the
      // record→path invariant, 26/ADR-001.3), so an item whose runs/ dir carries no
      // foreign node subdir cannot hold a peer's run — one readdir stat and no record
      // parse, for an item still in play (a `done` item is the accepted-item sweep's, above, and
      // parses its own records), cuts the hot path from O(total runs) parses to O(items) stats.
      const hasForeignPartition = async (candidate) => {
        let entries = [];
        try {
          entries = await readdir(runsDir(candidate), { withFileTypes: true });
        } catch {
          return false; // no runs/ dir ⇒ no runs at all — absence is benign
        }
        return entries.some((entry) => entry.isDirectory() && entry.name !== meshNodeId);
      };

      // The STARTED item keeps today's local scan (own/flat runs — heartbeat rules
      // alone; presence is never consulted for oneself) UNLESS its in-flight run is
      // owned by a hands-off peer (fresh/unknown presence ⇒ the item leaves the scan;
      // the dedup guard will refuse the mint — the item is being worked elsewhere).
      let includeStarted = true;
      if (await hasForeignPartition(item)) {
        for (const run of await readRuns(item)) {
          if (run.state !== "running") continue;
          if (run.node == null || run.node === meshNodeId) continue; // own/flat — local rules
          if (!(await ownerIsStale(run.node))) {
            includeStarted = false;
            break;
          }
        }
      }
      if (includeStarted) scanSet.push(item);

      // The FLEET SWEEP (ADR-006.1 — reclaim happens when ANY node seeks work; no
      // daemon, no new verb): any OTHER item whose in-flight run is owned by a
      // presence-stale peer joins the scan. This node's own runs on other items are
      // EXCLUDED (they stay under the local scan's existing rules), unless the item is `done`.
      //
      // 228/ADR-003 §2: an accepted (`done`) item is swept on a different rule, because once an item is
      // accepted no peer can still be working it. Whoever minted a run there, that run is settled
      // unless its owner has a FRESH presence record here; no record at all is no longer hands-off.
      // The scan's own heartbeat gate still applies, so a session that has just accepted its item
      // keeps its run.
      const ownerHoldsDoneItemRun = async (run) => {
        if (run.node == null || run.node === meshNodeId) return false;
        if (!presenceByNode.has(run.node)) presenceByNode.set(run.node, await readPresenceRecord(ws, run.node));
        const presence = presenceByNode.get(run.node);
        if (presence == null || typeof presence.heartbeatAt !== "string") return false;
        return !isNodeStale(presence, nowMs, presenceThresholdMs);
      };
      for (const candidate of swept.items) {
        if (candidate.ref === item.ref) continue;
        if (candidate.status === "done") {
          // A done item is the accepted-item sweep's alone: the peer-presence rule above would pull the
          // whole item in for one stale-presence run and take every stale run in it.
          const accepted = await acceptedItemHoldingReclaimableRun(candidate, ownerHoldsDoneItemRun);
          if (accepted != null) scanSet.push(accepted);
          continue;
        }
        if (!(await hasForeignPartition(candidate))) continue; // no record parse on the common path
        for (const run of await readRuns(candidate)) {
          if (run.state !== "running") continue;
          if (run.node == null || run.node === meshNodeId) continue;
          if (await ownerIsStale(run.node)) {
            scanSet.push(candidate);
            break;
          }
        }
      }
    } else {
      // Unconfigured mesh ⇒ today's local [item] scan (ADR-006.1), plus 228/ADR-003 §2's done items:
      // with no presence there is no peer to keep hands off, so staleness alone decides.
      scanSet.push(item);
      for (const candidate of swept.items) {
        if (candidate.ref === item.ref) continue;
        const accepted = await acceptedItemHoldingReclaimableRun(candidate, async () => false);
        if (accepted != null) scanSet.push(accepted);
      }
    }
    // The transition-seam options both of this command's edges use. `workspace` is
    // what makes the publish reactor reachable for this workspace's cascades (the
    // seam's callers that never propagated pass none); `publisherOptions` carries
    // the command ctx's established publisher injection seam to the reactor.
    //
    // `lock` is m43/ADR-003's item-lock context and is a SEPARATE opt from
    // `workspace` on purpose (ADR-010/R1.3). The workspaceId comes from this
    // command's already-resolved workspace — never from `item.dir` (TECH_DEBT item 4).
    // `byAssignment: null`: an operator's local mint carries no assignment identity,
    // so it is refused whenever any active assignment covers the item's execution
    // scope — there is no flag on this verb that could ever pass one.
    const seamOpts = {
      workspace: ws,
      lock: lockContextFor(ws, ctx),
      publisherOptions: ctx,
      journalOptions: ctx.effectsJournalOptions ?? {},
    };
    // `include` narrows an accepted item to the runs the sweep found reclaimable; every other item in
    // the scan set keeps the scan's own rules (no entry ⇒ every stale run).
    const include = (run, scanned) => reclaimableByRef.get(scanned.ref)?.has(run.runId) ?? true;
    await transitionStaleRunsReclaimed(scanSet, { now: nowIso, stalenessThreshold, include }, seamOpts);

    // Mesh no longer uses the retired git-bus lease/sync path. A mesh-configured node
    // still stamps its run record with the machine node id; visibility and convergence
    // ride the global work projection plus the WebSocket stream/backstop.
    //
    // THE MINT rides the run store's transition seam (m42 wave (d) leg d4, port
    // 1): the fact is written, `run.started` is appended to the per-node journal,
    // and its declared local-locus cascade — publish-projection, which this
    // command used to remember as its own `withGlobalWorkPropagation` import —
    // drains synchronously before we return.
    if (!meshNodeId) {
      const { record, effects } = await transitionRunStart(
        item,
        { sessionId, brief: brief ?? {}, now: input.now },
        seamOpts,
      );
      return threadPropagationWarnings(withSource(record), effects);
    }

    const runs = await readRuns(item);
    const latest = runs.length > 0 ? runs[runs.length - 1] : null;
    const reclaimedPrior =
      latest != null && latest.state === "failed" && latest.failureReason === "runtime_offline" && latest.reclaimedAt != null
        ? latest
        : null;
    const maxAttempts = maxAttemptsFromConfig(config) ?? 3;
    const edge =
      reclaimedPrior != null && shouldRetry(reclaimedPrior, maxAttempts)
        ? { mode: "retry", runId: reclaimedPrior.runId, maxAttempts, brief, now: nowIso, node: meshNodeId, sessionId }
        : { sessionId, brief: brief ?? {}, now: nowIso, node: meshNodeId };

    const { record, effects } = await transitionRunStart(item, edge, seamOpts);
    return threadPropagationWarnings(withSource(record), effects);
  },

  cli: {
    // m42 wave (d) leg d1 (wave 2) — routed through the registry-derived table +
    // the ONE generic face (whose --json single-envelope discipline IS the retired
    // runVerbCli's); the cli.mjs face copy is deleted.
    route: ["work", "run-start"],
    spec: {
      usage: "aof work run-start <ref> [--session <id>] [--brief '<json>'] [--json]",
      flags: {
        session: { type: "string", description: "the initiating session id" },
        brief: { type: "string", description: "opaque JSON brief persisted on the run" },
      },
    },

    // `aof work run-start <ref> [--session …] [--brief '<json>']`. The brief arrives
    // as a JSON STRING on the CLI; the argv adapter parses it (undefined stays
    // undefined — an omitted --brief defaults to {} in run). `now` is a white-box
    // test input, never a CLI flag.
    argv: (positionals, options) => ({
      ref: positionals[0],
      sessionId: options.session,
      brief: parseBriefJson(options.brief),
    }),

    // Confirm the started run: the ref, the running state, and the minted runId — or, under
    // a driver, the run this session is already running as (a success: the mint happened,
    // just not here).
    render: (result) =>
      result.driven === true
        ? `Run ${result.runId} for ${result.itemRef} is already minted by the shell driving this session — state ${result.state}; nothing written.`
        : renderWithPropagationWarnings(`Started run ${result.runId} for ${result.itemRef} — state running.${result.phaseWarning == null ? "" : `\n${result.phaseWarning.message}`}`, result),

    // No path in the result (records carry refs) — passes through unchanged.
    json: (result) => result,
  },
};

// Parse the --brief JSON string into the opaque object the store persists verbatim.
// An omitted --brief stays undefined (→ run defaults to {}); a present value is
// JSON.parsed so the structured brief round-trips byte-equivalent.
function parseBriefJson(raw) {
  if (raw === undefined) return undefined;
  try {
    return JSON.parse(raw);
  } catch {
    // The CLI face surfaces an HONEST, structured error code (08/ADR-003) — not a raw
    // V8 parser message under a generic code:"error". --brief is operator input, so a
    // malformed value is a 400 input fault, mirroring feedback's coded input errors.
    throw commandError("--brief must be valid JSON.", "invalid-brief", 400);
  }
}

return { runStartCommand };
}
