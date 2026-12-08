// THE SQLITE REKEY PARTICIPANTS (milestone 224 / story 01; ADR-002, ADR-003, ADR-004, ADR-007).
// Two participants, one per database: the projection store and the effects journal. Each plans
// by reading and returning the register's plan entries, and applies by re-planning and writing
// inside one `BEGIN IMMEDIATE`, so the preview is exactly what the apply executes and a second
// plan after an apply is empty. Neither takes a lock nor orders itself against the other: the
// lock and the store-by-store order are the verb's (224/03, ADR-005).
//
// The places come from the workspace-keyed register and the collision rule from its
// `collisionWinner`; nothing here spells a table list or a winner of its own. The dispatch words
// that make a row a blocker are imported from the modules that own them.
import { stat } from "node:fs/promises";
import { ACTIVE_ASSIGNMENT_STATES } from "./assignment-record.mjs";
import { RECOVERY_PUSH_DISPATCHED, RECOVERY_PUSH_REQUESTED } from "./recovery-push.mjs";
import { RESYNC_DISPATCHED, RESYNC_REQUESTED } from "./resync.mjs";
import {
  WORKSPACE_KEYED_PLACES,
  assignmentFollowingTables,
  blockerEntry,
  collisionEntry,
  collisionWinner,
  historyEntry,
  moveEntry,
  workspaceKeyedTables,
} from "./workspace-keyed-places.mjs";

// The time each store already records on a row, in the order a table is asked for one (ADR-003).
// A table with none (`global_node_workspaces`) has no time, so `to` wins its collisions.
const COLLISION_TIME_COLUMNS = Object.freeze(["updated_at", "observed_at", "occurred_at", "published_at", "last_published_at"]);

// The live dispatch under `from` that refuses the whole apply (ADR-004), by the `blocking` word the
// register gives its table; the states are the owning modules' own words.
const BLOCKING_STATES = Object.freeze({
  assignment: { states: ACTIVE_ASSIGNMENT_STATES, code: "rekey-active-assignment", noun: "assignment" },
  "recovery-push": { states: [RECOVERY_PUSH_REQUESTED, RECOVERY_PUSH_DISPATCHED], code: "rekey-pending-recovery-push", noun: "recovery push" },
  resync: { states: [RESYNC_REQUESTED, RESYNC_DISPATCHED], code: "rekey-pending-resync", noun: "resync request" },
});
const blockingDispatch = () => WORKSPACE_KEYED_PLACES.filter((entry) => entry.blocking != null).map((entry) => ({ table: entry.place, ...BLOCKING_STATES[entry.blocking] }));

// The register places each participant moves (FF-22403: every `move` place is claimed by exactly
// one participant). Derived from the register, never listed.
export const SQLITE_REKEY_CLAIMS = Object.freeze({
  projection: Object.freeze([...workspaceKeyedTables(), ...assignmentFollowingTables()]),
  journal: Object.freeze(WORKSPACE_KEYED_PLACES.filter((entry) => entry.kind === "journal" && entry.disposition === "move").map((entry) => entry.place)),
});

function rekeyError(message, code) {
  const error = new Error(message);
  error.code = code;
  return error;
}

function assertIds({ from, to } = {}) {
  if (typeof from !== "string" || from.length === 0 || typeof to !== "string" || to.length === 0) {
    throw rekeyError("A rekey needs both a from id and a to id.", "rekey-ids-missing");
  }
  if (from === to) throw rekeyError(`A rekey from "${from}" to itself moves nothing.`, "rekey-same-id");
}

const placeOf = (name) => WORKSPACE_KEYED_PLACES.find((entry) => entry.place === name);

// The literal text either side of `<workspaceId>` in a carrier pattern, up to the next
// placeholder: `ws:<workspaceId>` → ["ws:", ""], `<workspaceId>::<itemRef>` → ["", "::"].
function patternParts(pattern) {
  const at = pattern.indexOf("<workspaceId>");
  const after = pattern.slice(at + "<workspaceId>".length);
  const next = after.indexOf("<");
  return [pattern.slice(0, at), next < 0 ? after : after.slice(0, next)];
}

function presentTables(db) {
  return new Set(db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map((row) => row.name));
}

function tableShape(db, table) {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all();
  const primaryKey = columns.filter((column) => column.pk > 0).sort((a, b) => a.pk - b.pk).map((column) => column.name);
  const names = new Set(columns.map((column) => column.name));
  return {
    primaryKey,
    keyedByWorkspace: primaryKey.includes("workspace_id"),
    otherKey: primaryKey.filter((name) => name !== "workspace_id"),
    timeColumn: COLLISION_TIME_COLUMNS.find((name) => names.has(name)) ?? null,
  };
}

const withoutRowid = ({ __rowid, ...row }) => row;

// The row under `to` that holds the same key as `row`, or null. A table keyed by workspace id
// plus other columns collides on those columns; one keyed by a value that embeds the id (the
// resync request id) collides on that value rewritten; any other key cannot collide.
function counterpartOf(db, table, shape, place, row, { from, to }) {
  if (place.carrier.key != null) {
    const [before, separator] = patternParts(place.carrier.keyPattern);
    const value = String(row[place.carrier.key]);
    const prefix = `${before}${from}${separator}`;
    if (!value.startsWith(prefix)) return null;
    const rewritten = `${before}${to}${separator}${value.slice(prefix.length)}`;
    return { key: rewritten, row: db.prepare(`SELECT rowid AS __rowid, * FROM ${table} WHERE ${place.carrier.key} = ?`).get(rewritten) ?? null };
  }
  if (!shape.keyedByWorkspace) return { key: null, row: null };
  const where = ["workspace_id = ?", ...shape.otherKey.map((name) => `${name} = ?`)].join(" AND ");
  return { key: null, row: db.prepare(`SELECT rowid AS __rowid, * FROM ${table} WHERE ${where}`).get(to, ...shape.otherKey.map((name) => row[name])) ?? null };
}

function rowKey(shape, row) {
  const columns = shape.keyedByWorkspace ? shape.otherKey : shape.primaryKey;
  return columns.length === 0 ? null : columns.map((name) => row[name]).join("/");
}

// planProjectionRekey(db, { from, to }) → the plan entries for one projection store, plus the
// per-row work the apply needs (`work`), which is not part of the reported plan.
function planProjectionRekeyWork(db, { from, to }) {
  assertIds({ from, to });
  const present = presentTables(db);
  const entries = [];
  const work = [];
  // A blocked row is listed once, as the blocker, and never also as a move.
  const blocked = new Set();

  for (const dispatch of blockingDispatch()) {
    if (!present.has(dispatch.table)) continue;
    const marks = dispatch.states.map(() => "?").join(", ");
    for (const row of db.prepare(`SELECT rowid AS __rowid, * FROM ${dispatch.table} WHERE workspace_id = ? AND state IN (${marks})`).all(from, ...dispatch.states)) {
      blocked.add(`${dispatch.table}:${row.__rowid}`);
      const id = row.assignment_id ?? row.request_id;
      entries.push(blockerEntry({
        place: dispatch.table,
        code: dispatch.code,
        message: `The ${dispatch.noun} ${id} for ${row.item_ref} is ${row.state} under ${from}: let it settle, or withdraw it, before the rekey applies.`,
        detail: { id, itemRef: row.item_ref, state: row.state },
      }));
    }
  }

  for (const table of workspaceKeyedTables()) {
    if (!present.has(table)) continue;
    const place = placeOf(table);
    const shape = tableShape(db, table);
    for (const row of db.prepare(`SELECT rowid AS __rowid, * FROM ${table} WHERE workspace_id = ?`).all(from)) {
      if (blocked.has(`${table}:${row.__rowid}`)) continue;
      const key = rowKey(shape, row);
      const counterpart = counterpartOf(db, table, shape, place, row, { from, to });
      if (counterpart.row != null) {
        const winner = collisionWinner({ at: shape.timeColumn ? row[shape.timeColumn] : null }, { at: shape.timeColumn ? counterpart.row[shape.timeColumn] : null });
        entries.push(collisionEntry({ place: table, key, winner, from: withoutRowid(row), to: withoutRowid(counterpart.row) }));
        work.push({ table, rowid: row.__rowid, loserRowid: winner === "to" ? row.__rowid : counterpart.row.__rowid, rekeyedKey: counterpart.key });
      } else {
        entries.push(moveEntry({ place: table, key }));
        work.push({ table, rowid: row.__rowid, loserRowid: null, rekeyedKey: counterpart.key });
      }
      if (table === "work_item_runs" && typeof row.record_json === "string" && row.record_json.includes(JSON.stringify(from))) {
        entries.push(historyEntry({ place: "work_item_runs.record_json", key }));
      }
    }
  }

  // Keyed by assignment id, these hold no workspace id: listed as following, rewritten never.
  if (present.has("global_assignments")) {
    for (const follower of assignmentFollowingTables()) {
      if (!present.has(follower)) continue;
      for (const row of db.prepare(`SELECT f.assignment_id FROM ${follower} f JOIN global_assignments a ON a.assignment_id = f.assignment_id WHERE a.workspace_id = ?`).all(from)) {
        entries.push(moveEntry({ place: follower, key: row.assignment_id, count: 0, detail: { follows: row.assignment_id } }));
      }
    }
  }
  return { entries, work };
}

export function planProjectionRekey(db, ids) {
  return planProjectionRekeyWork(db, ids).entries;
}

// applyProjectionRekey(db, { from, to }) → { applied, entries, losers, moved }. Re-plans inside
// the transaction; any blocker refuses before the first write. Each losing row is deleted and
// handed back whole (ADR-003), then every remaining `from` row is rewritten to `to`.
export function applyProjectionRekey(db, ids) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const { entries, work } = planProjectionRekeyWork(db, ids);
    const blockers = entries.filter((entry) => entry.kind === "blocker");
    if (blockers.length > 0) {
      db.exec("ROLLBACK");
      return { applied: false, entries, blockers, losers: [], moved: 0 };
    }
    const losers = entries.filter((entry) => entry.kind === "collision").map((entry) => ({
      place: entry.place,
      key: entry.key,
      winner: entry.winner,
      row: entry.winner === "to" ? entry.from : entry.to,
    }));
    for (const item of work) {
      if (item.loserRowid != null) db.prepare(`DELETE FROM ${item.table} WHERE rowid = ?`).run(item.loserRowid);
    }
    let moved = 0;
    for (const item of work) {
      if (item.loserRowid === item.rowid) continue;
      const place = placeOf(item.table);
      if (place.carrier.key != null && item.rekeyedKey != null) {
        moved += db.prepare(`UPDATE ${item.table} SET workspace_id = ?, ${place.carrier.key} = ? WHERE rowid = ?`).run(ids.to, item.rekeyedKey, item.rowid).changes ?? 0;
      } else {
        moved += db.prepare(`UPDATE ${item.table} SET workspace_id = ? WHERE rowid = ?`).run(ids.to, item.rowid).changes ?? 0;
      }
    }
    db.exec("COMMIT");
    return { applied: true, entries, blockers: [], losers, moved };
  } catch (error) {
    if (db.isTransaction) db.exec("ROLLBACK");
    throw error;
  }
}

// ------------------------------------------------------------------------- the journal ----

// rewriteWorkspaceIds(value, from, to) → a copy with every `workspaceId` equal to `from`, at any
// depth, set to `to`. Any other value naming `from` is not an id the reactors read, and stays.
export function rewriteWorkspaceIds(value, from, to) {
  if (Array.isArray(value)) return value.map((item) => rewriteWorkspaceIds(item, from, to));
  if (value == null || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value).map(([key, inner]) => [
    key,
    key === "workspaceId" && inner === from ? to : rewriteWorkspaceIds(inner, from, to),
  ]));
}

function planJournalRekeyWork(db, { from, to }) {
  assertIds({ from, to });
  const [collapseBefore, collapseAfter] = patternParts(placeOf("events.collapse_key").carrier.pattern);
  const [eventBefore, eventSeparator] = patternParts(placeOf("events.event_id").carrier.pattern);
  const collapseFrom = `${collapseBefore}${from}${collapseAfter}`;
  const needle = `"workspaceId":${JSON.stringify(from)}`;
  const entries = [];
  const work = [];
  for (const row of db.prepare("SELECT event_id, payload, collapse_key FROM events WHERE instr(payload, ?) > 0 OR collapse_key = ? ORDER BY rowid").all(needle, collapseFrom)) {
    const update = { eventId: row.event_id, payload: null, collapseKey: null };
    if (row.payload.includes(needle)) {
      let parsed;
      try {
        parsed = JSON.parse(row.payload);
      } catch {
        parsed = undefined;
      }
      if (parsed === undefined) {
        entries.push(historyEntry({ place: "events.payload", key: row.event_id, detail: { unreadable: true } }));
      } else {
        const rewritten = JSON.stringify(rewriteWorkspaceIds(parsed, from, to));
        if (rewritten !== row.payload) {
          update.payload = rewritten;
          entries.push(moveEntry({ place: "events.payload", key: row.event_id }));
        }
      }
    }
    if (row.collapse_key === collapseFrom) {
      update.collapseKey = `${collapseBefore}${to}${collapseAfter}`;
      entries.push(moveEntry({ place: "events.collapse_key", key: row.event_id }));
    }
    if (update.payload != null || update.collapseKey != null) work.push(update);
  }
  const eventPrefix = `${eventBefore}${from}${eventSeparator}`;
  for (const row of db.prepare("SELECT event_id FROM events WHERE substr(event_id, 1, ?) = ? ORDER BY rowid").all(eventPrefix.length, eventPrefix)) {
    entries.push(historyEntry({ place: "events.event_id", key: row.event_id }));
  }
  return { entries, work };
}

export function planJournalRekey(db, ids) {
  return planJournalRekeyWork(db, ids).entries;
}

// applyJournalRekey(db, { from, to }) → { applied, entries, moved }. The event ids, and with them
// every step's link to its event, are left alone (ADR-007); steps keep their status.
export function applyJournalRekey(db, ids) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const { entries, work } = planJournalRekeyWork(db, ids);
    const update = db.prepare("UPDATE events SET payload = COALESCE(?, payload), collapse_key = COALESCE(?, collapse_key) WHERE event_id = ?");
    let moved = 0;
    for (const item of work) moved += update.run(item.payload, item.collapseKey, item.eventId).changes ?? 0;
    db.exec("COMMIT");
    return { applied: true, entries, blockers: [], losers: [], moved };
  } catch (error) {
    if (db.isTransaction) db.exec("ROLLBACK");
    throw error;
  }
}

// --------------------------------------------------------------------- the participants ----

const nothingApplied = () => ({ applied: true, entries: [], blockers: [], losers: [], moved: 0 });

// createRekeySqliteParticipants({ openGlobalWorkProjectionStore, openEffectsJournal,
// projectionStorePath, effectsJournalPath }) — the two participants over the stores core opens,
// at the paths core resolves: the journal is opened through the effects binding's opener and never
// at a path of this module's own. `options` is what the opener takes (`env`, `paths`), plus
// `from` and `to`.
export function createRekeySqliteParticipants({ openGlobalWorkProjectionStore, openEffectsJournal, projectionStorePath, effectsJournalPath }) {
  for (const [name, port] of Object.entries({ openGlobalWorkProjectionStore, openEffectsJournal, projectionStorePath, effectsJournalPath })) {
    if (typeof port !== "function") throw new TypeError(`createRekeySqliteParticipants requires ${name}.`);
  }
  // A store this node never created holds nothing under any id. It is not opened, because opening
  // creates it, and a preview writes nothing (224 VERIFICATION F-01).
  async function over(open, storePath, options, fn, absent) {
    assertIds(options);
    if (!(await stat(storePath(options)).then(() => true, () => false))) return absent;
    const handle = await open(options);
    try {
      return fn(handle.db, { from: options.from, to: options.to });
    } finally {
      handle.close?.();
    }
  }
  const projection = Object.freeze({
    name: "projection",
    plan: (options) => over(openGlobalWorkProjectionStore, projectionStorePath, options, planProjectionRekey, []),
    apply: (options) => over(openGlobalWorkProjectionStore, projectionStorePath, options, applyProjectionRekey, nothingApplied()),
  });
  const journal = Object.freeze({
    name: "journal",
    plan: (options) => over(openEffectsJournal, effectsJournalPath, options, planJournalRekey, []),
    apply: (options) => over(openEffectsJournal, effectsJournalPath, options, applyJournalRekey, nothingApplied()),
  });
  return Object.freeze({ projection, journal });
}
