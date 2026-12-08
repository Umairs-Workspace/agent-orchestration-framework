import { defaultApplication as _aofApplication } from "aof/default-application";
// The journal follows the id its reactors read (224/01, task 01; ADR-007).
//
// The journal participant rewrites every payload `workspaceId` equal to the duplicate id, at any
// depth, and the `ws:<id>` collapse key, and leaves the event ids as history. The journal is the
// production one: opened by the effects binding's opener at the path it resolves under an isolated
// AOF_GLOBAL_HOME, and written by its own `appendEvent`. That opener is also what the participant
// is handed, so it reads and writes the same file the reactors drain.
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createRekeySqliteParticipants } from "@aof/mesh/rekey-sqlite-participants";
const openEffectsJournal = _aofApplication.effects.journal.openEffectsJournal;
const appendEvent = _aofApplication.effects.journal.appendEvent;
const readEventSteps = _aofApplication.effects.journal.readEventSteps;
const openGlobalWorkProjectionStore = _aofApplication.mesh.store.openGlobalWorkProjectionStore;
const effectsJournalPath = _aofApplication.effects.journal.effectsJournalPath;
const unreachedPath = () => { throw new Error("the journal participant reads no projection store path"); };

const FROM = "a1";
const TO = "c9";
const REACTORS = [{ key: "workspace-sync", locus: "control" }];

async function withJournal(fn) {
  const home = await mkdtemp(path.join(os.tmpdir(), "aof-rekey-journal-"));
  const env = { AOF_GLOBAL_HOME: home };
  const journal = await openEffectsJournal({ env });
  const { journal: participant } = createRekeySqliteParticipants({ openGlobalWorkProjectionStore, openEffectsJournal, projectionStorePath: unreachedPath, effectsJournalPath });
  const ids = { env, from: FROM, to: TO };
  try {
    return await fn({
      journal,
      append: (event) => appendEvent(journal, { name: "workspace.changed", now: "2026-12-08T10:00:00.000Z", ...event }, REACTORS),
      plan: () => participant.plan(ids),
      apply: () => participant.apply(ids),
      row: (eventId) => journal.db.prepare("SELECT * FROM events WHERE event_id = ?").get(eventId),
    });
  } finally {
    journal.close();
    await rm(home, { recursive: true, force: true });
  }
}

export const rekeyJournalTests = [
  {
    name: "rekey-journal (224/01): E11 · An owed event's payload and collapse key move",
    async run() {
      await withJournal(async ({ journal, append, apply, row }) => {
        const { eventId } = await append({ eventId: "ev-11", payload: { workspaceId: FROM, digest: "d1" }, collapseKey: `ws:${FROM}` });
        await apply();
        assert.deepEqual(JSON.parse(row(eventId).payload), { workspaceId: TO, digest: "d1" });
        assert.equal(row(eventId).collapse_key, `ws:${TO}`);
        assert.deepEqual(readEventSteps(journal, eventId).map((step) => step.status), ["pending"], "its owed steps are still owed");
      });
    },
  },
  {
    name: "rekey-journal (224/01): E12 · An event id is history and stays",
    async run() {
      await withJournal(async ({ journal, append, plan, apply, row }) => {
        await append({ eventId: `workspace-changed:${FROM}:d1`, payload: { workspaceId: FROM, digest: "d1" } });
        const history = (await plan()).filter((entry) => entry.kind === "history");
        assert.deepEqual(history.map((entry) => [entry.place, entry.key]), [["events.event_id", `workspace-changed:${FROM}:d1`]]);
        await apply();
        assert.ok(row(`workspace-changed:${FROM}:d1`), "the event still exists under its id");
        assert.equal(readEventSteps(journal, `workspace-changed:${FROM}:d1`).length, 1, "with its steps");
      });
    },
  },
  {
    name: "rekey-journal (224/01): E13 · Another workspace's events are untouched",
    async run() {
      await withJournal(async ({ append, apply, row }) => {
        await append({ eventId: "ev-own", payload: { workspaceId: FROM } });
        await append({ eventId: "ev-b2", payload: { workspaceId: "b2", note: FROM }, collapseKey: "ws:b2" });
        const before = { ...row("ev-b2") };
        await apply();
        assert.deepEqual({ ...row("ev-b2") }, before);
      });
    },
  },
  ...[
    { payload: { workspaceId: "a1", digest: "d1" }, after: { workspaceId: "c9", digest: "d1" } },
    { payload: { assignment: { workspaceId: "a1", itemRef: "42" } }, after: { assignment: { workspaceId: "c9", itemRef: "42" } } },
    { payload: { note: "a1", workspaceId: "b2" }, after: { note: "a1", workspaceId: "b2" } },
  ].map(({ payload, after }) => ({
    name: `rekey-journal (224/01): The id is rewritten wherever the payload carries it — ${JSON.stringify(payload)}`,
    async run() {
      await withJournal(async ({ append, apply, row }) => {
        await append({ eventId: "ev-1", payload });
        await apply();
        assert.deepEqual(JSON.parse(row("ev-1").payload), after);
      });
    },
  })),
  {
    name: "rekey-journal (224/01): A newer event under the canonical id still supersedes a moved one",
    async run() {
      await withJournal(async ({ journal, append, apply }) => {
        await append({ eventId: "ev-old", payload: { workspaceId: FROM }, collapseKey: `ws:${FROM}` });
        await apply();
        await append({ eventId: "ev-new", payload: { workspaceId: TO }, collapseKey: `ws:${TO}`, now: "2026-12-08T11:00:00.000Z" });
        assert.deepEqual(readEventSteps(journal, "ev-old").map((step) => step.status), ["superseded"]);
        assert.deepEqual(readEventSteps(journal, "ev-new").map((step) => step.status), ["pending"]);
      });
    },
  },
  {
    name: "rekey-journal (224/01): a second journal plan after an apply lists no move, only the history left in place",
    async run() {
      await withJournal(async ({ append, plan, apply }) => {
        await append({ eventId: `workspace-changed:${FROM}:d2`, payload: { workspaceId: FROM }, collapseKey: `ws:${FROM}` });
        assert.equal((await plan()).filter((entry) => entry.kind === "move").length, 2);
        await apply();
        assert.deepEqual((await plan()).map((entry) => entry.kind), ["history"]);
      });
    },
  },
];
