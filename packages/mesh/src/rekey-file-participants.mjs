// THE FILE REKEY PARTICIPANTS (milestone 224 / story 02; ADR-002, ADR-003, ADR-006). Three
// participants over the files that name a workspace id, each with the register's plan and apply
// contract:
//   - descriptors: `workspaces/<id>.json`, renamed to the canonical id's file name and rewritten;
//   - records: the loop's asks, stops, resumes and starts and the Discord ask index, each rewritten
//     by its own home (`ask-request.mjs`, `stop-request.mjs`, `ask-messages.mjs`), which keeps the
//     one spelling of its path (FF-13001);
//   - identity: the pin and the published marker of every workspace that still resolves `from`,
//     and the managed checkout, renamed and never deleted. It runs last (ADR-002, ADR-006).
//
// `apply` composes them in that order. Every participant plans before the first write, any
// blocker refuses the whole apply, and a failure part way leaves the identity unwritten, so the
// workspace still resolves `from` and running the same apply again completes the move.
import { readFile, rename, stat, unlink } from "node:fs/promises";
import path from "node:path";
import { writeText } from "@aof/foundation/fs";
import { workspaceDescriptorPath } from "./global-node-registry.mjs";
import { writeRepoPublishedMarker } from "./repo-marker.mjs";
import { WORKSPACE_KEYED_PLACES, blockerEntry, collisionEntry, collisionWinner, moveEntry } from "./workspace-keyed-places.mjs";

const DESCRIPTORS = "workspaces/";
const CHECKOUTS = "checkouts/";
const PIN = "mesh.workspaceId";
const MARKER = "mesh.repo.workspaceId";

async function readJsonOrNull(file) {
  let text;
  try {
    text = await readFile(file, "utf8");
  } catch (error) {
    if (error?.code === "ENOENT") return null;
    throw error;
  }
  return JSON.parse(text);
}

async function exists(target) {
  try {
    await stat(target);
    return true;
  } catch (error) {
    if (error?.code === "ENOENT") return false;
    throw error;
  }
}

const writeJsonText = (file, value) => writeText(file, `${JSON.stringify(value, null, 2)}\n`);

// The rekey moves a marker; it never publishes, so it never asks git for a clone url.
const noRemote = async () => ({ stdout: "", stderr: "", status: 1 });

// A record home names its records by kind (`ask`, `stop`, `resume`, `start`); the register names
// the place each kind is, so no directory literal is spelled outside its home (FF-13001).
function recordPlace(record) {
  const entry = WORKSPACE_KEYED_PLACES.find((place) => place.record === record);
  if (entry == null) throw new TypeError(`The workspace-keyed register has no place for a ${record} record.`);
  return entry.place;
}

// A plan entry from a record home's plain one, in the register's frozen shape.
function registerEntry(entry) {
  const place = recordPlace(entry.record);
  return entry.kind === "collision"
    ? collisionEntry({ place, key: entry.key, winner: entry.winner, from: entry.from, to: entry.to })
    : moveEntry({ place, key: entry.key });
}

// The register places each participant moves (FF-22403). The records are every place a home names
// by its `record` word; the identity is the pin, the marker and the checkout.
export const FILE_REKEY_CLAIMS = Object.freeze({
  descriptors: Object.freeze([DESCRIPTORS]),
  records: Object.freeze(WORKSPACE_KEYED_PLACES.filter((entry) => entry.record != null).map((entry) => entry.place)),
  identity: Object.freeze([PIN, MARKER, CHECKOUTS]),
});

export function createRekeyFileParticipants({ globalMeshPaths, askRequests, stopRequests, askMessages, loadWorkspace, resolveWorkspaceId, pinWorkspaceIdInCheckout, meshCheckoutPath }) {
  const ports = { globalMeshPaths, loadWorkspace, resolveWorkspaceId, pinWorkspaceIdInCheckout, meshCheckoutPath };
  for (const [name, port] of Object.entries(ports)) {
    if (typeof port !== "function") throw new TypeError(`createRekeyFileParticipants requires ${name}.`);
  }
  for (const [name, home] of Object.entries({ askRequests, stopRequests, askMessages })) {
    if (typeof home?.rekeyWorkspaceRecords !== "function") throw new TypeError(`createRekeyFileParticipants requires ${name} with rekeyWorkspaceRecords.`);
  }

  // ------------------------------------------------------------------- descriptors ----

  function descriptorPaths({ from, to, env }) {
    const root = globalMeshPaths({ env }).workspacesRoot;
    return { fromPath: workspaceDescriptorPath(root, from), toPath: workspaceDescriptorPath(root, to) };
  }

  async function descriptorWork(options) {
    const { fromPath, toPath } = descriptorPaths(options);
    const fromRecord = await readJsonOrNull(fromPath);
    if (fromRecord == null) return { entries: [], fromPath, toPath, fromRecord, toRecord: null };
    const toRecord = await readJsonOrNull(toPath);
    const entry = toRecord == null
      ? moveEntry({ place: DESCRIPTORS, key: options.from })
      : collisionEntry({ place: DESCRIPTORS, key: options.from, winner: collisionWinner({ at: fromRecord.publishedAt }, { at: toRecord.publishedAt }), from: fromRecord, to: toRecord });
    return { entries: [entry], fromPath, toPath, fromRecord, toRecord };
  }

  const descriptors = Object.freeze({
    name: "descriptors",
    async plan(options) {
      return (await descriptorWork(options)).entries;
    },
    async apply(options) {
      const { entries, fromPath, toPath, fromRecord } = await descriptorWork(options);
      const losers = [];
      for (const entry of entries) {
        if (entry.kind === "move" || entry.winner === "from") await writeJsonText(toPath, { ...fromRecord, workspaceId: options.to });
        if (entry.kind === "collision") losers.push({ place: DESCRIPTORS, key: entry.key, winner: entry.winner, row: entry.winner === "from" ? entry.to : entry.from });
        await unlink(fromPath);
      }
      return { applied: true, entries, blockers: [], losers };
    },
  });

  // ------------------------------------------------------------------ loop records ----

  async function loopRecordsRun(options, apply) {
    const homes = [
      await askRequests.rekeyWorkspaceRecords({ from: options.from, to: options.to, env: options.env, apply }),
      await stopRequests.rekeyWorkspaceRecords({ from: options.from, to: options.to, env: options.env, apply, winner: collisionWinner }),
      // The Discord ask index's home is the process's, as its secret store is: it takes no env.
      await askMessages.rekeyWorkspaceRecords({ from: options.from, to: options.to, apply }),
    ];
    return {
      entries: homes.flatMap((home) => home.entries.map(registerEntry)),
      losers: homes.flatMap((home) => home.losers.map(({ record, ...loser }) => ({ place: recordPlace(record), ...loser }))),
    };
  }

  const loopRecords = Object.freeze({
    name: "loop-records",
    async plan(options) {
      return (await loopRecordsRun(options, false)).entries;
    },
    async apply(options) {
      const { entries, losers } = await loopRecordsRun(options, true);
      return { applied: true, entries, blockers: [], losers };
    },
  });

  // ---------------------------------------------------------------------- identity ----

  // The project roots that may resolve `from`: the ones the descriptors under either id name.
  // Reading `to`'s too is what lets the identity run after the descriptor has moved.
  async function candidateRoots(options) {
    const { fromPath, toPath } = descriptorPaths(options);
    const roots = new Set();
    for (const record of [await readJsonOrNull(fromPath), await readJsonOrNull(toPath)]) {
      if (typeof record?.projectRoot === "string" && record.projectRoot.length > 0 && await exists(record.projectRoot)) roots.add(path.resolve(record.projectRoot));
    }
    return [...roots];
  }

  async function identityWork(options) {
    const { from, to, env } = options;
    const entries = [];
    const pins = [];
    const markers = [];
    const checkoutFrom = meshCheckoutPath(from, { env });
    const checkoutTo = meshCheckoutPath(to, { env });
    const [fromHeld, toHeld] = [await exists(checkoutFrom), await exists(checkoutTo)];
    if (fromHeld && toHeld) {
      entries.push(blockerEntry({
        place: CHECKOUTS,
        code: "rekey-checkout-held-under-both",
        message: `Both ${checkoutFrom} and ${checkoutTo} exist. A checkout can hold unpushed work, so the rekey never deletes one: remove one of the two, then apply again.`,
        detail: { from: checkoutFrom, to: checkoutTo },
      }));
    }
    for (const root of [...await candidateRoots(options), ...(fromHeld ? [checkoutFrom] : [])]) {
      const workspace = await loadWorkspace(root, undefined, { env });
      // The pin seam writes `.aof/aof.config.json`. A workspace configured only by a root
      // `aof.config.json` would gain a second config that shadows its own, so it is refused.
      if (resolveWorkspaceId(workspace) === from && !await exists(path.join(root, ".aof", "aof.config.json")) && await exists(path.join(root, "aof.config.json"))) {
        entries.push(blockerEntry({
          place: PIN,
          code: "rekey-config-not-pinnable",
          message: `${root} is configured by aof.config.json at its root, and the pin is written to .aof/aof.config.json: move the config into .aof/, then apply again.`,
          detail: { root },
        }));
        continue;
      }
      if (resolveWorkspaceId(workspace) === from) {
        pins.push(root);
        entries.push(moveEntry({ place: PIN, key: root }));
      }
      const repo = workspace?.config?.mesh?.repo;
      if (repo?.workspaceId === from) {
        markers.push({ root, publishedAt: repo.publishedAt ?? null });
        entries.push(moveEntry({ place: MARKER, key: root }));
      }
    }
    const checkoutMove = fromHeld && !toHeld ? { from: checkoutFrom, to: checkoutTo } : null;
    if (checkoutMove) entries.push(moveEntry({ place: CHECKOUTS, key: from, detail: checkoutMove }));
    return { entries, pins, markers, checkoutMove };
  }

  const identity = Object.freeze({
    name: "identity",
    async plan(options) {
      return (await identityWork(options)).entries;
    },
    async apply(options) {
      const { entries, pins, markers, checkoutMove } = await identityWork(options);
      const blockers = entries.filter((entry) => entry.kind === "blocker");
      if (blockers.length > 0) return { applied: false, entries, blockers, losers: [] };
      for (const root of pins) await pinWorkspaceIdInCheckout(root, options.to);
      for (const { root, publishedAt } of markers) {
        await writeRepoPublishedMarker({ configPath: path.join(root, ".aof", "aof.config.json"), workspaceId: options.to, now: publishedAt, projectRoot: root, gitRemoteExec: noRemote });
      }
      // The checkout is re-pinned in place first, so a rename that fails leaves a directory that is
      // still found under `from` by the next apply.
      if (checkoutMove) await rename(checkoutMove.from, checkoutMove.to);
      return { applied: true, entries, blockers: [], losers: [] };
    },
  });

  // ------------------------------------------------------------------- composition ----

  const inOrder = Object.freeze([descriptors, loopRecords, identity]);

  // plan(options) → every participant's entries, in apply order. apply(options) plans all three
  // first and refuses on any blocker before the first write; then applies them in order, the
  // identity last.
  async function plan(options) {
    const entries = [];
    for (const participant of inOrder) entries.push(...await participant.plan(options));
    return entries;
  }

  async function apply(options) {
    const planned = await plan(options);
    const blockers = planned.filter((entry) => entry.kind === "blocker");
    if (blockers.length > 0) return { applied: false, entries: planned, blockers, losers: [] };
    const entries = [];
    const losers = [];
    for (const participant of inOrder) {
      const result = await participant.apply(options);
      entries.push(...result.entries);
      losers.push(...result.losers);
    }
    return { applied: true, entries, blockers: [], losers };
  }

  return Object.freeze({ descriptors, loopRecords, identity, plan, apply });
}
