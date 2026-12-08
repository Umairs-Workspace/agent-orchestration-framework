// THE WORKSPACE-KEYED REGISTER (milestone 224 / ADR-001). Every place that holds a workspace id,
// in one frozen list: what kind of place it is, what carries the id there, and what a rekey does
// with it. The rekey's participants (224/01, 224/02) and `scripts/prune-projection.mjs` take their
// places from here and spell no list of their own; a second list goes stale, which is how the
// prune came to miss five of the thirteen tables.
//
// The census keeps the list honest: FF-22401 (`acd-workspace-keyed-tables-census`) finds every
// table any source creates with a `workspace_id` column, and FF-22402
// (`acd-workspace-keyed-records-census`) every frozen record key list carrying `workspaceId` and
// every path built from a workspace id. An unregistered place fails one of them.
//
// A leaf: it imports nothing, so every store and every face can import it without a cycle.

// The dispositions (ADR-001). `move`: the rekey rewrites it. `follows-assignment`: keyed by
// assignment id, holds no workspace id, and goes wherever its assignment goes. `transient`: a
// liveness record a daemon rewrites under a TTL; the rekey runs with the daemons stopped (ADR-005),
// so it expires and is rewritten under `to`. `history`: a mention of where something happened that
// nothing looks up by workspace id (ADR-007).
export const DISPOSITIONS = Object.freeze(["move", "follows-assignment", "transient", "history"]);

// The kinds. ADR-001 names the first five; `work-record` is the committed run record ADR-007 keeps
// as history, which lives under the work tree rather than the runtime root.
export const PLACE_KINDS = Object.freeze(["sqlite-table", "journal", "runtime-file", "config-key", "checkout-dir", "work-record"]);

const PROJECTION = "projection";
const JOURNAL = "journal";

function place(entry) {
  return Object.freeze({ ...entry, carrier: Object.freeze({ ...entry.carrier }) });
}

// `blocking` names the dispatch a table's live rows are, which refuses the apply (ADR-004); the
// participant maps it to the states its owning module exports.
function table(name, { carrier = {}, blocking = null } = {}) {
  return place({ place: name, kind: "sqlite-table", store: PROJECTION, carrier: { column: "workspace_id", ...carrier }, disposition: "move", ...(blocking ? { blocking } : {}) });
}

export const WORKSPACE_KEYED_PLACES = Object.freeze([
  // The projection store: ten tables created by `migrateSchema` (projection-store.mjs)...
  table("workspaces"),
  table("work_items"),
  table("projection_metadata"),
  table("projection_errors"),
  table("global_workspace_descriptors"),
  table("global_node_workspaces"),
  table("global_assignments", { blocking: "assignment" }),
  table("work_item_docs"),
  table("work_item_runs"),
  table("work_item_observations"),
  // ...and three each created lazily by its own module, absent from a store that never used it.
  table("global_item_branches"),
  table("global_recovery_pushes", { blocking: "recovery-push" }),
  // Its key, `request_id`, is `<workspaceId>::<itemRef>` (resync.mjs), so it is a second carrier.
  table("global_resync_requests", { carrier: { key: "request_id", keyPattern: "<workspaceId>::<itemRef>" }, blocking: "resync" }),
  place({ place: "global_assignment_directives", kind: "sqlite-table", store: PROJECTION, carrier: { column: "assignment_id", via: "global_assignments" }, disposition: "follows-assignment" }),
  // ADR-007: the run record's body mirrors the committed record, and git owns its history.
  place({ place: "work_item_runs.record_json", kind: "sqlite-table", store: PROJECTION, carrier: { column: "record_json", field: "workspaceId" }, disposition: "history" }),

  // The effects journal (journal.sqlite). The reactors read a payload's `workspaceId` to act, and a
  // collapse key under `from` would stop superseding the steps owed under `to` (ADR-007).
  place({ place: "events.payload", kind: "journal", store: JOURNAL, carrier: { column: "payload", field: "workspaceId" }, disposition: "move" }),
  place({ place: "events.collapse_key", kind: "journal", store: JOURNAL, carrier: { column: "collapse_key", pattern: "ws:<workspaceId>" }, disposition: "move" }),
  place({ place: "events.event_id", kind: "journal", store: JOURNAL, carrier: { column: "event_id", pattern: "workspace-changed:<workspaceId>:<digest>" }, disposition: "history" }),

  // Runtime files. `owner` is the module that spells the carrier: the frozen `keyList` the record
  // is written through, or the path built from the id. The records census matches on both. The
  // four loop records are named by their `record` word, never by their directory: each directory's
  // literal is spelled in its home alone (FF-13001, FF-13101, FF-19105).
  place({ place: "workspaces/", kind: "runtime-file", root: "mesh", owner: "packages/mesh/src/global-node-registry.mjs", carrier: { fileName: "<workspaceId>.json", field: "workspaceId" }, disposition: "move" }),
  place({ place: "ask-requests", record: "ask", kind: "runtime-file", root: "mesh", owner: "packages/work-loop/src/ask-request.mjs", keyList: "RECORD_KEYS", carrier: { field: "workspaceId" }, disposition: "move" }),
  place({ place: "stop-requests", record: "stop", kind: "runtime-file", root: "mesh", owner: "packages/work-loop/src/stop-request.mjs", keyList: "RECORD_KEYS", carrier: { field: "workspaceId" }, disposition: "move" }),
  place({ place: "resume-requests", record: "resume", kind: "runtime-file", root: "mesh", owner: "packages/work-loop/src/stop-request.mjs", keyList: "RESUME_KEYS", carrier: { field: "workspaceId" }, disposition: "move" }),
  place({ place: "start-requests", record: "start", kind: "runtime-file", root: "mesh", owner: "packages/work-loop/src/stop-request.mjs", keyList: "START_KEYS", carrier: { fileName: "<workspaceId>--<scope>.json", field: "workspaceId" }, disposition: "move" }),
  // A reply to a Discord ask is routed by the record's `(workspaceId, ref)`, so the index moves
  // with the asks it points at. It lives under the messaging store, not the mesh root.
  place({ place: "discord-ask-index", record: "discord-ask", kind: "runtime-file", root: "messaging", owner: "packages/messaging/src/ask-messages.mjs", keyList: "ASK_MESSAGE_KEYS", carrier: { field: "workspaceId" }, disposition: "move" }),
  place({ place: "sessions/", kind: "runtime-file", root: "mesh", owner: "packages/mesh/src/session.mjs", carrier: { fileName: "<nodeId>~<workspaceId>~<assistant>~<sessionId>.json", field: "workspaceId" }, disposition: "transient" }),
  place({ place: "presence/", kind: "runtime-file", root: "mesh", owner: "packages/mesh/src/presence.mjs", keyList: "LOOP_ENTRY_KEYS", carrier: { field: "loops[].workspaceId" }, disposition: "transient" }),
  // Rewritten every COST_SAMPLE_SECONDS by the daemon that measures itself.
  place({ place: "cost/", kind: "runtime-file", root: "mesh", owner: "packages/foundation/src/cost-meter.mjs", keyList: "COST_LABELS", carrier: { field: "topCauses[].labels.workspaceId, faults[].labels.workspaceId" }, disposition: "transient" }),

  // The managed checkout, renamed and never deleted (ADR-006).
  place({ place: "checkouts/", kind: "checkout-dir", root: "mesh", owner: "packages/mesh/src/worker-repo-admission.mjs", carrier: { dirName: "<workspaceId>" }, disposition: "move" }),

  // The identity: the pin and the published marker, moved last (ADR-002, ADR-006).
  place({ place: "mesh.workspaceId", kind: "config-key", carrier: { configKey: "mesh.workspaceId" }, disposition: "move" }),
  place({ place: "mesh.repo.workspaceId", kind: "config-key", carrier: { configKey: "mesh.repo.workspaceId" }, disposition: "move" }),

  // ADR-007: the committed run records, whose history git owns.
  place({ place: "runs/", kind: "work-record", carrier: { field: "workspaceId" }, disposition: "history" }),
]);

// The projection tables a workspace's rows live in: every `sqlite-table` place whose id is the
// `workspace_id` column. What the prune deletes from, and what the projection participant moves.
export function workspaceKeyedTables() {
  return WORKSPACE_KEYED_PLACES.filter((entry) => entry.kind === "sqlite-table" && entry.carrier.column === "workspace_id").map((entry) => entry.place);
}

// The tables keyed by assignment id that go wherever their assignment goes.
export function assignmentFollowingTables() {
  return WORKSPACE_KEYED_PLACES.filter((entry) => entry.disposition === "follows-assignment").map((entry) => entry.place);
}

// ------------------------------------------------------------- the participant contract ----
// ADR-002: a participant's `plan({ from, to, paths })` returns these entries, and its
// `apply(plan)` writes them. One shape for every participant, so the verb renders one plan. The
// three ADR-002 kinds decide the apply; `history` only reports (ADR-007).

export const PLAN_ENTRY_KINDS = Object.freeze(["move", "collision", "blocker", "history"]);

// A place's rows or files under `from` that will be rewritten to `to`.
export function moveEntry({ place: name, key = null, count = 1, detail = null }) {
  return Object.freeze({ kind: "move", place: name, key, count, detail });
}

// A key held under both ids. `winner` is "from" or "to" (collisionWinner below); the losing
// record is written whole to the rekey record before it is deleted (ADR-003).
export function collisionEntry({ place: name, key, winner, from, to }) {
  if (winner !== "from" && winner !== "to") throw new TypeError(`collisionEntry: winner must be "from" or "to", not ${JSON.stringify(winner)}`);
  return Object.freeze({ kind: "collision", place: name, key, winner, from, to });
}

// A mention of `from` the rekey leaves in place, listed so the preview says what it leaves (ADR-007).
export function historyEntry({ place: name, key = null, detail = null }) {
  return Object.freeze({ kind: "history", place: name, key, detail });
}

// A state that refuses the whole apply before its first write (ADR-004, ADR-006).
export function blockerEntry({ place: name, code, message, detail = null }) {
  return Object.freeze({ kind: "blocker", place: name, code, message, detail });
}

// collisionWinner(fromRecord, toRecord) → "from" | "to" — the one home of ADR-003's rule (option
// (a), chosen 2026-12-07): the newer record wins, and `to` wins a tie or a missing time. Each
// record's `at` is the time its store already records (`updated_at`, `observed_at`,
// `occurred_at`, `published_at` or `requestedAt`); the participant names it.
export function collisionWinner(fromRecord, toRecord) {
  const fromAt = Date.parse(fromRecord?.at ?? "");
  const toAt = Date.parse(toRecord?.at ?? "");
  if (Number.isNaN(fromAt) || Number.isNaN(toAt)) return "to";
  return fromAt > toAt ? "from" : "to";
}
