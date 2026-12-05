import { commandError } from "@aof/contracts/error";
import { isLiveStreamRow } from "../discovery.mjs";
import { itemBoardKey } from "./board-links.mjs";
import { dependencyRefsOf, desiredBoardValues, normalizedRef, reconcileBoardItem } from "./board-publication.mjs";
import { conflictError } from "./board-conflicts.mjs";

// 219/ADR-005: publish an existing stream, every live stream row and every backlog row, through
// the publication journal. One snapshot is planned; the dry run returns the plan and writes
// nothing (no journal entry, no board key, no board write), and the real run walks the same plan
// inside the journal's write claim, stopping at the first row it cannot verify.

const backlogRoot = (item, byRef) => {
  let row = item;
  while (row?.parent != null && byRef.has(row.parent)) row = byRef.get(row.parent);
  return row?.number == null;
};

// Parents first, then dependencies, then stream order, with the backlog last. Each row places its
// prerequisites just before itself, so every other row keeps its place.
function publicationOrder(rows, prerequisites) {
  const ordered = [];
  const marks = new Map();
  const visit = (row, path) => {
    const mark = marks.get(row.ref);
    if (mark === "placed") return;
    if (mark === "visiting") {
      const cycle = [...path.slice(path.indexOf(row.ref)), row.ref];
      const error = commandError(`The stream's dependencies form a cycle: ${cycle.join(" → ")}. Break it before publishing.`, "work-board-dependency-cycle", 409);
      error.detail = { cycle };
      throw error;
    }
    marks.set(row.ref, "visiting");
    for (const before of prerequisites(row)) visit(before, [...path, row.ref]);
    marks.set(row.ref, "placed");
    ordered.push(row);
  };
  for (const row of rows) visit(row, []);
  return ordered;
}

function unmapped(definition, item, status) {
  const { types, states } = definition.mappings;
  if (types[item.type] == null) return { ref: item.ref, reason: "type", type: item.type, message: `${item.ref} is a ${item.type}, a type the board definition does not map.` };
  if (states[item.type]?.[status] == null) {
    return { ref: item.ref, reason: "status", type: item.type, status, message: `${item.ref} is ${status}, a status the board definition does not map for a ${item.type}.` };
  }
  return null;
}

// The definition's optional `dryRun` sees the planned changes as `applyChanges` would, except
// that a relation names the planned change it points at by its `key` (the item's ref), since an
// item not yet created has no board ID. It answers per key; a refused `depends` relation is left
// off, and an item it cannot represent at all refuses the run like an unmapped type.
async function boardPreview(board, rows) {
  if (!board.dryRun) return new Map();
  const reply = await board.dryRun({ changes: rows.map(row => ({
    key: row.ref, ...row.values, ...(row.id != null && { id: row.id }),
    parentId: row.parent, dependsIds: row.depends,
  })) });
  return new Map((reply?.results ?? []).map(result => [result.key, result]));
}

export async function planStream({ workspace, board, file }, state, local) {
  const byRef = new Map(local.items.map(item => [item.ref, item]));
  // The live stream and the backlog. A numbered row that is not live is archived, and stays out.
  const publishable = item => isLiveStreamRow(item) || item.number == null;
  const candidates = local.items.filter(publishable);
  const planned = new Map(candidates.map(item => [normalizedRef(item.ref), item]));
  const archived = new Set(local.items.filter(item => !publishable(item)).map(item => normalizedRef(item.ref)));
  const sortKey = new Map(candidates.map((item, index) => [item.ref, [backlogRoot(item, byRef) ? 1 : 0, index]]));
  const streamOrder = [...candidates].sort((a, b) => {
    const [x, y] = [sortKey.get(a.ref), sortKey.get(b.ref)];
    return x[0] - y[0] || x[1] - y[1];
  });

  const rows = new Map();
  for (const item of streamOrder) {
    const record = await local.read(item.ref, { documentHome: item.documentHome });
    if (record?.fault) throw commandError(`The local document for ${item.ref} is unusable.`, "work-board-document-unusable", 409);
    const meta = record?.metadata ?? {};
    const depends = [];
    const leftOff = [];
    for (const ref of dependencyRefsOf(item, meta)) {
      const target = planned.get(normalizedRef(ref));
      if (target) depends.push(target.ref);
      else leftOff.push({ ref, reason: archived.has(normalizedRef(ref)) ? `${ref} is archived` : `nothing in the stream holds ${ref}` });
    }
    const key = await itemBoardKey(workspace.workDir, item.documentHome);
    const entry = key == null ? null : state.links[key];
    rows.set(item.ref, {
      item, key, entry, depends, leftOff,
      ref: item.ref, type: item.type,
      parent: item.parent != null && planned.has(normalizedRef(item.parent)) ? planned.get(normalizedRef(item.parent)).ref : null,
      values: {
        type: item.type, ref: item.ref, title: meta.title ?? item.slug, status: meta.status ?? "not-started",
        rank: item.number == null ? null : Number(item.number),
        membership: item.number == null ? "backlog" : "active",
      },
    });
  }
  const ordered = publicationOrder([...rows.values()], row =>
    [row.parent, ...row.depends].filter(ref => ref != null).map(ref => rows.get(ref)));

  // A board key with no board ID is a create whose reply was lost: one read by key finds it.
  const unlinked = ordered.filter(row => row.key != null && row.entry?.id == null);
  const found = new Map();
  if (unlinked.length) {
    const reply = await board.readItems({ keys: unlinked.map(row => row.key) });
    if (reply.authoritative === false || reply.fault) throw commandError("Board readback is unavailable.", "work-board-readback", 409);
    for (const item of reply.items) found.set(item.key, item);
  }
  for (const row of ordered) {
    row.found = row.entry?.id == null ? found.get(row.key) ?? null : null;
    row.id = row.entry?.id ?? row.found?.id ?? null;
    row.action = row.entry?.conflict != null ? "blocked" : row.entry?.id != null ? "verify" : found.has(row.key) ? "link" : "create";
  }

  const unrepresentable = ordered.map(row => unmapped(board.definition, row.item, row.values.status)).filter(Boolean);
  const preview = await boardPreview(board, ordered);
  for (const row of ordered) {
    const answer = preview.get(row.ref);
    if (answer?.representable === false) {
      unrepresentable.push({ ref: row.ref, reason: "board", type: row.type, message: `${row.ref} cannot be represented on the board: ${answer.reason ?? "the board's dry run refused it"}.` });
    }
    for (const refused of answer?.refused ?? []) {
      if (refused.relation !== "depends" || !row.depends.includes(refused.key)) continue;
      row.depends = row.depends.filter(ref => ref !== refused.key);
      row.leftOff.push({ ref: refused.key, reason: refused.reason ?? "the board cannot carry this relation" });
    }
  }
  return { rows: ordered, unrepresentable };
}

const view = row => ({
  ref: row.ref, type: row.type, action: row.action, ...(row.id != null && { id: row.id }),
  parent: row.parent, depends: row.depends, leftOff: row.leftOff,
});

export async function previewStream(context) {
  const [state, local] = await Promise.all([context.links.read(), context.file.snapshot()]);
  const { rows, unrepresentable } = await planStream(context, state, local);
  return { dryRun: true, rows: rows.map(view), unrepresentable };
}

export async function publishStream(context) {
  const { workspace, board, file, links } = context;
  return links.claim(async (state, save) => {
    const local = await file.snapshot();
    const { rows, unrepresentable } = await planStream(context, state, local);
    if (unrepresentable.length) {
      const error = commandError(`The board cannot represent ${unrepresentable.map(gap => gap.ref).join(", ")}; nothing was published. ${unrepresentable.map(gap => gap.message).join(" ")}`, "work-board-unrepresentable", 409);
      error.detail = { unrepresentable };
      throw error;
    }
    const results = [];
    for (const row of rows) {
      const key = row.key ?? await itemBoardKey(workspace.workDir, row.item.documentHome, { create: true });
      const entry = state.links[key] ??= { key };
      Object.assign(entry, { ref: row.ref, documentHome: row.item.documentHome });
      if (row.leftOff.length) entry.leftOff = row.leftOff.map(off => off.ref);
      else delete entry.leftOff;
      // A link: the board already holds the item under this board key, so it is AOF's own create
      // whose reply was lost, possibly part-way through (a create, then its relations). It is
      // adopted as the board holds it, and the reconcile below brings it to the desired values.
      if (row.action === "link" && row.found) {
        const { found } = row;
        Object.assign(entry, {
          id: found.id, revision: found.revision, pending: null,
          acknowledged: {
            type: found.type, ref: found.ref, title: found.title, status: found.status, rank: found.rank ?? null,
            membership: found.membership, parentId: found.parentId ?? null, dependsIds: [...found.dependsIds ?? []].sort(),
          },
        });
      }
      await save();
      if (entry.conflict != null) {
        const { message, detail } = conflictError(entry);
        results.push({ ...view(row), outcome: "pending", code: "work-board-conflict", message, resync: detail.resync });
        break;
      }
      const desired = await desiredBoardValues(row.item, local, state.links, { leftOff: entry.leftOff });
      const outcome = await reconcileBoardItem(board, entry, desired, save, { verifyExisting: true });
      results.push({ ...view(row), id: outcome.id, outcome: outcome.outcome, ...(outcome.code && { code: outcome.code }) });
      if (outcome.outcome !== "verified") break;
    }
    const published = results.length === rows.length && results.every(row => row.outcome === "verified");
    const newlyPublished = results.filter(row => row.outcome === "verified" && row.action !== "verify").map(row => row.ref);
    return { dryRun: false, published, newlyPublished, rows: results, unrepresentable: [] };
  });
}
