import assert from "node:assert/strict";
import {
  DISPOSITIONS,
  PLACE_KINDS,
  PLAN_ENTRY_KINDS,
  WORKSPACE_KEYED_PLACES,
  assignmentFollowingTables,
  blockerEntry,
  collisionEntry,
  collisionWinner,
  historyEntry,
  moveEntry,
  workspaceKeyedTables,
} from "@aof/mesh/workspace-keyed-places";

// The register's own shape (224/ADR-001) and the participant contract it exports (ADR-002,
// ADR-003). Its completeness against the code is FF-22401/FF-22402's, in test/arch/store.
export const workspaceKeyedPlacesTests = [
  {
    name: "workspace-keyed-places: every entry is frozen, named once, of a known kind and a known disposition",
    run() {
      assert.ok(Object.isFrozen(WORKSPACE_KEYED_PLACES));
      const names = WORKSPACE_KEYED_PLACES.map((entry) => entry.place);
      assert.equal(new Set(names).size, names.length, "no place is registered twice");
      for (const entry of WORKSPACE_KEYED_PLACES) {
        assert.ok(Object.isFrozen(entry) && Object.isFrozen(entry.carrier), `${entry.place} is frozen`);
        assert.ok(PLACE_KINDS.includes(entry.kind), `${entry.place}: kind ${entry.kind}`);
        assert.ok(DISPOSITIONS.includes(entry.disposition), `${entry.place}: disposition ${entry.disposition}`);
        assert.ok(Object.keys(entry.carrier).length > 0, `${entry.place} names what carries the id`);
      }
    },
  },
  {
    name: "workspace-keyed-places: the workspace-keyed tables are the 13, the lazy side tables included, and the directives follow their assignment",
    run() {
      const tables = workspaceKeyedTables();
      assert.equal(tables.length, 13);
      for (const lazy of ["global_item_branches", "global_recovery_pushes", "global_resync_requests", "global_assignments", "work_item_observations"]) {
        assert.ok(tables.includes(lazy), `${lazy} is one of them`);
      }
      assert.deepEqual(assignmentFollowingTables(), ["global_assignment_directives"]);
      assert.ok(!tables.includes("global_assignment_directives"), "the directive table holds no workspace id");
    },
  },
  {
    name: "workspace-keyed-places: ADR-007's three history places are history, and the journal payload and collapse key move",
    run() {
      const disposition = (name) => WORKSPACE_KEYED_PLACES.find((entry) => entry.place === name)?.disposition;
      assert.equal(disposition("events.event_id"), "history");
      assert.equal(disposition("work_item_runs.record_json"), "history");
      assert.equal(disposition("runs/"), "history");
      assert.equal(disposition("events.payload"), "move");
      assert.equal(disposition("events.collapse_key"), "move");
      assert.equal(disposition("sessions/"), "transient");
      assert.equal(disposition("presence/"), "transient");
      const loopStarts = WORKSPACE_KEYED_PLACES.find((entry) => entry.record === "start");
      assert.ok(loopStarts.carrier.fileName && loopStarts.carrier.field, "loop-starts carries the id in its name and in its record");
    },
  },
  {
    name: "workspace-keyed-places: the plan entries are the three ADR-002 shapes plus ADR-007's history, and a collision names a winner of from or to",
    run() {
      assert.deepEqual(PLAN_ENTRY_KINDS, ["move", "collision", "blocker", "history"]);
      assert.deepEqual(historyEntry({ place: "events.event_id", key: "workspace-changed:a1:d1" }), { kind: "history", place: "events.event_id", key: "workspace-changed:a1:d1", detail: null });
      assert.deepEqual(moveEntry({ place: "work_items", key: "7/00" }), { kind: "move", place: "work_items", key: "7/00", count: 1, detail: null });
      const collision = collisionEntry({ place: "work_items", key: "7/00", winner: "from", from: { at: "b" }, to: { at: "a" } });
      assert.equal(collision.kind, "collision");
      assert.equal(collision.winner, "from");
      assert.throws(() => collisionEntry({ place: "work_items", key: "7/00", winner: "both" }), /winner must be "from" or "to"/);
      const blocker = blockerEntry({ place: "checkouts/", code: "rekey-checkout-exists", message: "both exist" });
      assert.equal(blocker.kind, "blocker");
      assert.ok(Object.isFrozen(blocker));
    },
  },
  {
    name: "workspace-keyed-places: collisionWinner — the newer record wins, and to wins a tie or a missing time (ADR-003 option a)",
    run() {
      const older = "2026-12-01T10:00:00.000Z";
      const newer = "2026-12-02T10:00:00.000Z";
      assert.equal(collisionWinner({ at: newer }, { at: older }), "from");
      assert.equal(collisionWinner({ at: older }, { at: newer }), "to");
      assert.equal(collisionWinner({ at: newer }, { at: newer }), "to", "a tie goes to to");
      assert.equal(collisionWinner({ at: null }, { at: older }), "to", "a missing from time goes to to");
      assert.equal(collisionWinner({ at: newer }, { at: undefined }), "to", "a missing to time goes to to");
      assert.equal(collisionWinner({ at: "not a time" }, { at: older }), "to");
    },
  },
];
