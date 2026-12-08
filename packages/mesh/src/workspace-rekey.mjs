// THE WORKSPACE REKEY ENGINE (milestone 224 / story 03; ADR-002, ADR-005, ADR-007). It composes the
// participants of 224/01 and 224/02 into one move from a duplicate workspace id (`from`) onto the
// canonical one (`to`), store by store, on this node only.
//
//   previewRekey — plans every store and writes nothing. It takes no lock, so it runs at any time.
//   applyRekey   — takes this node's launcher lock (the one the daemons hold, so it refuses while
//                  they run), re-plans, refuses on any blocker before the first write, applies the
//                  stores in order and records the plan and each outcome to
//                  `<meshRoot>/rekeys/<from>--<to>.json`. A store that throws stops the run; the
//                  stores before it stay done, and running the same apply again finishes the move,
//                  because a moved row no longer matches `from`.
//
// The order is fixed here and nowhere else: the data stores, then the runtime files, whose
// participant writes the identity last. Every refusal is a returned, coded outcome.
import { stat } from "node:fs/promises";
import path from "node:path";
import { normalizeId, writeText } from "@aof/foundation/fs";
import { workspaceDescriptorPath } from "./global-node-registry.mjs";
import { historyEntry, workspaceKeyedTables } from "./workspace-keyed-places.mjs";

const REKEYS_SEGMENT = "rekeys";

// Places that hold a workspace id but are no plan entry of a participant: listed in every preview
// as history the move leaves (ADR-007), never read.
const STANDING_HISTORY = Object.freeze([
  historyEntry({ place: "runs/", detail: { note: "the run records committed under each work tree keep the id they were written with; git owns their history" } }),
]);

const DECIDING = new Set(["move", "collision", "blocker"]);

// normalizeId throws on a value that is no file-name segment: that is an invalid id, not a fault.
function isWorkspaceId(value) {
  try {
    return normalizeId(value) === value;
  } catch {
    return false;
  }
}

function idRefusal(name, value) {
  if (typeof value !== "string" || value.length === 0) return { ok: false, code: "invalid-input", error: `A rekey needs --${name} <workspaceId>.` };
  if (isWorkspaceId(value)) return null;
  return { ok: false, code: "rekey-id-invalid", error: `--${name} "${value}" is not a workspace id: an id is one file-name segment.` };
}

// validateIds({ from, to }) → null, or the coded refusal, before anything is read.
export function validateIds({ from, to } = {}) {
  const refusal = idRefusal("from", from) ?? idRefusal("to", to);
  if (refusal) return refusal;
  if (from === to) return { ok: false, code: "rekey-same-id", error: `--from and --to are both "${from}": a rekey onto itself moves nothing.` };
  return null;
}

// An absent `env` is left out, never passed as `undefined`, so an application's own env holds.
const optionsFor = ({ from, to, env }) => (env === undefined ? { from, to } : { from, to, env });

async function fileExists(file) {
  return stat(file).then(() => true, () => false);
}

// createKnownOnNode({ openGlobalWorkProjectionStore, globalMeshPaths }) → isKnownOnNode: `to` is
// known when this node holds its descriptor or any row under it in a workspace-keyed table.
export function createKnownOnNode({ openGlobalWorkProjectionStore, globalMeshPaths }) {
  return async function isKnownOnNode(options) {
    const { to } = options;
    const paths = options.paths ?? globalMeshPaths(options);
    if (await fileExists(workspaceDescriptorPath(paths.workspacesRoot, to))) return true;
    // No projection store means nothing here holds `to`; opening it would create it (F-01).
    if (!(await fileExists(paths.databasePath))) return false;
    const store = await openGlobalWorkProjectionStore(options);
    try {
      const present = new Set(store.db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map((row) => row.name));
      return workspaceKeyedTables().some((table) => present.has(table) && store.db.prepare(`SELECT 1 FROM ${table} WHERE workspace_id = ? LIMIT 1`).get(to) != null);
    } finally {
      store.close?.();
    }
  };
}

// createWorkspaceRekey({ stores, acquireMeshLauncherLock, globalMeshPaths, isKnownOnNode })
//   stores — [{ name, participant: { plan(options), apply(options) } }], in apply order.
//   isKnownOnNode({ to, env }) → whether anything on this node already holds `to` (ADR-002: a
//   typo'd `--to` would otherwise move everything onto an id nothing uses).
export function createWorkspaceRekey({ stores, acquireMeshLauncherLock, globalMeshPaths, isKnownOnNode }) {
  if (!Array.isArray(stores) || stores.length === 0) throw new TypeError("createWorkspaceRekey requires its stores, in order.");
  for (const [name, port] of Object.entries({ acquireMeshLauncherLock, globalMeshPaths, isKnownOnNode })) {
    if (typeof port !== "function") throw new TypeError(`createWorkspaceRekey requires ${name}.`);
  }

  function rekeyRecordPath(options) {
    return path.join(globalMeshPaths(options).meshRoot, REKEYS_SEGMENT, `${options.from}--${options.to}.json`);
  }

  async function planStores(options) {
    const sections = [];
    for (const { name, participant } of stores) sections.push({ store: name, entries: await participant.plan(options) });
    return sections;
  }

  function summarise(sections) {
    const entries = sections.flatMap((section) => section.entries);
    return {
      blockers: entries.filter((entry) => entry.kind === "blocker"),
      // Nothing names `from` when no store would move, collide or block. The history it leaves
      // (ADR-007) still names it by design, and is listed rather than counted.
      nothing: !entries.some((entry) => DECIDING.has(entry.kind)),
    };
  }

  async function previewRekey({ from, to, env } = {}) {
    const refusal = validateIds({ from, to });
    if (refusal) return refusal;
    const options = optionsFor({ from, to, env });
    const stores = await planStores(options);
    const { blockers, nothing } = summarise(stores);
    return {
      ok: true,
      applied: false,
      from,
      to,
      nothing,
      toKnownOnNode: await isKnownOnNode(options),
      stores,
      history: STANDING_HISTORY,
      blockers,
    };
  }

  async function applyRekey({ from, to, env, now = () => new Date().toISOString() } = {}) {
    const refusal = validateIds({ from, to });
    if (refusal) return refusal;
    const options = optionsFor({ from, to, env });
    // The launcher's own lock, under its default name: the one every daemon on this node holds.
    const lock = await acquireMeshLauncherLock(env === undefined ? {} : { env });
    if (!lock?.acquired) {
      return {
        ok: false,
        code: "rekey-daemon-running",
        pid: lock?.pid ?? null,
        error: `The mesh daemons are running on this node (launcher lock held by pid ${lock?.pid ?? "unknown"}). Quit the desktop app, then apply again; the preview needs no lock.`,
      };
    }
    try {
      const planned = await planStores(options);
      const { blockers, nothing } = summarise(planned);
      if (blockers.length > 0) {
        return { ok: false, code: "rekey-blocked", applied: false, from, to, stores: planned, blockers, error: `The rekey is blocked: ${blockers.map((entry) => entry.message).join(" ")}` };
      }
      if (nothing) return { ok: true, applied: false, from, to, nothing: true, toKnownOnNode: await isKnownOnNode(options), stores: planned, history: STANDING_HISTORY, blockers: [] };
      const outcomes = [];
      const record = { from, to, startedAt: now(), plan: planned, outcomes };
      const recordPath = rekeyRecordPath(options);
      for (const { name, participant } of stores) {
        try {
          const result = await participant.apply(options);
          outcomes.push({ store: name, applied: result.applied, losers: result.losers ?? [] });
        } catch (error) {
          outcomes.push({ store: name, applied: false, error: String(error?.message ?? error) });
          record.finishedAt = now();
          // The store's failure is the refusal; a record that cannot be written as well is named in
          // it rather than thrown over it, so the operator still learns which store failed.
          const recordError = await writeText(recordPath, `${JSON.stringify(record, null, 2)}\n`).then(() => null, (writeError) => String(writeError?.message ?? writeError));
          return {
            ok: false,
            code: "rekey-store-failed",
            applied: false,
            from,
            to,
            failedStore: name,
            outcomes,
            ...(recordError ? { recordError } : { record: recordPath }),
            error: `The ${name} store failed part way: ${String(error?.message ?? error)}. The stores before it are done and ${from} still resolves; fix the cause and run the same apply again to finish.${recordError ? ` The rekey record could not be written either: ${recordError}.` : ""}`,
          };
        }
      }
      record.finishedAt = now();
      await writeText(recordPath, `${JSON.stringify(record, null, 2)}\n`);
      return { ok: true, applied: true, from, to, stores: planned, outcomes, history: STANDING_HISTORY, record: recordPath, blockers: [] };
    } finally {
      await lock.release();
    }
  }

  return Object.freeze({ previewRekey, applyRekey, rekeyRecordPath });
}
