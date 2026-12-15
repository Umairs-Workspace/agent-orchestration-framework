import { listItems, findWork, listStream } from "./discovery.mjs";
import { readWorkItemView } from "./store/work-item-store.mjs";
import { nextWork } from "./readiness.mjs";
import { cacheAnswers, locallyChanged, projectedRow, reportedElsewhere, rowFingerprint } from "./local-change.mjs";
import { processCostMeter } from "@aof/foundation/cost-meter";
import { recordedDelivery } from "@aof/contracts/delivery";
import { DECISIONS_DOC, decisionSummary, readDecisions } from "@aof/contracts/decision-record";
import { parseFrontmatter } from "./records.mjs";
import { readFile } from "node:fs/promises";
import path from "node:path";

// A missing local register means there were no choices to record. A missing
// worker copy is inconclusive. Only the ids and counts leave the reader.
export async function readDecisionSummary(workspace, row, readWorkerDoc, options) {
  const remote = row.answeredFrom === "cache" || row.dir == null;
  try {
    const text = remote
      ? (await readWorkerDoc?.(workspace, row.ref, "DECISIONS", options))?.body
      : await readFile(path.join(row.dir, DECISIONS_DOC), "utf8");
    return typeof text === "string" ? decisionSummary(readDecisions(text)) : null;
  } catch (error) {
    return !remote && error.code === "ENOENT" ? decisionSummary(readDecisions("")) : null;
  }
}

// Core supplies cache, execution and mesh collaborators explicitly.
// 167/ADR-001 — `resolveWorkspaceId` names the workspace a read was for, on its cost count and on
// its degrade line; absent, the pinned `config.mesh.workspaceId` is the only id it states.
export function createWorkReader({ readCachedItemRows, readWorkerDoc, sharedProjectionStore, reportDegrade, isUnderMeshWorktreesRoot, isUnderMeshSessionWorktreesRoot, isUnderMeshDispatchWorktreesRoot, resolveWorkspaceId = (workspace) => workspace?.config?.mesh?.workspaceId ?? null, costMeter = processCostMeter }) {
// src/work/read.mjs — THE CACHE-FIRST READ SEAM (milestone 43 / story 06, ADR-005).
//
// THE DISEASE, in the milestone's own recorded words (43/03's accept note, from a live
// two-node run): "`aof work list` on the control still answers from the control's own disk,
// so it did not show the worker-authored stories during the run." A worker builds an item
// in its own worktree, streams it into the cache, finishes and deletes the worktree — and
// the control node, which never held anything but the pre-run scaffold, goes on answering
// from that scaffold forever. Every control-side read command had the same disease because
// every one of them read the same disk.
//
// THE CURE, and its shape. This module exposes cache-first equivalents of `work.mjs`'s four
// disk readers — `listItems` / `findWork` / `nextWork` / `listStream` — each answering from
// the cache where the cache can answer, falling back to this node's disk where it cannot,
// and stamping EVERY returned row with which side answered it.
//
// THE DEPENDENCY DIRECTION IS FIXED AND IS THE WHOLE BOUNDARY: this module imports
// disk discovery and readiness; those modules NEVER import this one. That is m41/ADR-001's rule
// and for the same reason — `src/work.mjs` is the 37-importer god-node, so a new capability
// lives BESIDE it, consuming its readers, never inside it. `acd-cache-read-surface-boundary`
// holds both halves, and it also holds the OTHER half of the boundary POSITIVELY: the
// worker-side reads and the structural (rename/insert/upgrade/doctor) reads must KEEP
// importing the disk readers. A worker that read the control's opinion of its own checkout
// would close a loop in which the mesh observes nothing; a rename that ran against a set
// that is not the set on disk would renumber folders that are not there.
//
// FOUR RULES THIS MODULE EXISTS TO KEEP, each of which a plausible implementation breaks:
//
//   1. CACHE-FIRST, NEVER CACHE-ONLY. A control node that has never published — a fresh
//      workspace, a torn store, a single-machine install that has no mesh at all — must
//      still answer. A read seam that could refuse to answer would be strictly worse than
//      the disk reader it replaces.
//   2. THE DEGRADE IS REPORTED, NOT SILENT. Falling back is a designed path, and it says so
//      on the durable degrade sink — once per coded class per read, never once per row (a
//      hot read loop must not turn the sink into the noise it exists to replace).
//   3. EVERY ROW SAYS WHICH SIDE ANSWERED IT. `answeredFrom` is "cache" or "disk" on every
//      row this module returns. A cache-answered row also carries `reportedBy` + `syncedAt`
//      (43/04's wire names, through 43/04's one mapper). A disk-answered row carries NEITHER
//      — an unobserved freshness is never fabricated, and "never cache-published" is a
//      different fact from "cache-published, author unknown" (which does carry both keys,
//      explicitly null).
//   4. NO PATH IS EVER FABRICATED. A cache-answered row for a ref this node does not hold
//      carries `dir: null` (ADR-010/R6.4). Every reader that reaches THROUGH a row into its
//      folder must therefore handle null — refuse coded at a WRITE door, skip-and-count at
//      an indexer, mark-and-report at a read door — and never guess a path.
//
// WHAT IT DOES NOT DO: it re-derives none of `work.mjs`'s rules. The query-match rule, the
// depth-first stream order and the whole `nextWork` candidacy walk stay in exactly one
// place; this module builds a merged VIEW in `work.mjs`'s own vocabulary and hands it back
// through the optional `view` seam. "Two definitions of what is next" would be the defect
// this milestone has already been burned by in four other shapes.
// The node's read of the shared cache (rows + per-row provenance, already through
// cache-provenance.mjs's ONE storage→wire mapper). Null means the cache cannot answer at
// all, which is a different fact from an empty answer.
// m42 item 3 — "errors are events, not silence". ADR-005's degrade is EXPLICIT, and this is
// the channel that makes it so; `reportDegrade` throttles per code, which is precisely rule 2.
// THE OTHER SIDE OF THE BOUNDARY (see `isMeshWorktree` below). The three predicates are
// the ONE definitions of the assignment, session and local-dispatch roots and are reused
// rather than re-spelled — the module they come from is a near-leaf (node builtins plus
// the degrade sink), so nothing heavy is dragged into a read.

// The two coded degrade classes, named here so a reader of the sink meets one vocabulary.
// They are genuinely different operator situations:
//   · UNAVAILABLE — this node has no usable cache for this workspace at all (never
//     published, torn, no identity). EVERY row degraded; the mesh is not answering here.
//   · MISS — the cache is answering, but it holds no row for some of the refs in this read.
//     Ordinary on a healthy mesh (a local item nobody has published yet), and worth one
//     line rather than none, because a read that quietly half-degrades is how a stale answer
//     gets mistaken for an authoritative one.
const DEGRADE_CACHE_UNAVAILABLE = "work-read-cache-unavailable";
const DEGRADE_CACHE_MISS = "work-read-cache-miss";
// …and the third, which is not about the cache but about the REACH-THROUGH: a leaf that
// needs real files under a row's `dir` stepped over a row that has none. Reported rather
// than swallowed, because "this node indexed/swept fewer items than the stream contains" is
// a fact an operator can act on, and because several of these leaves return a frozen record
// shape with nowhere to carry it.
const DEGRADE_NO_LOCAL_CHECKOUT = "work-read-no-local-checkout";

// How many refs a MISS line names before it summarises. The point of the line is to be
// actionable, not exhaustive — the row set itself is the exhaustive record.
const MISS_SAMPLE = 8;

// ------------------------------------------------------------ the boundary ----

// isMeshWorktree(projectRoot) — is THIS workspace a materialised mesh worktree?
//
// THE ECHO CHAMBER, CLOSED AT ITS ONE REMAINING DOOR (ADR-005's worker-side clause). The
// worker's EXECUTION reads go through `work.mjs` directly and are pinned there by
// `acd-cache-read-surface-boundary` — but a control-side COMMAND run inside a worktree
// (`aof work find`, `aof work list`) reaches this seam, and a per-assignment worktree reports
// under the SAME workspace id as the control. Without this check, `aof work find` inside a
// worker's own checkout answered with ANOTHER NODE'S OPINION of the work that checkout is
// currently authoring — precisely the closed loop the boundary exists to prevent, arriving
// through the command layer instead of the execution layer. MEASURED, not theorised: with the
// worktree's workspace id pinned as production pins it, the seam returned the cache's
// `in-progress` over the worktree's own freshly-authored `done`.
//
// The shape is the signal and it is a LOCAL one: a materialised worktree lives under one
// of the assignment/session/dispatch roots owned by mesh-worktree.mjs. Four levels up from
// any candidate is the origin root those roots are built from, so their existing predicates
// answer the question without a second spelling of any path convention.
//
// A worktree therefore reads its OWN disk, always, and every row it returns says `disk`. That
// is not a degrade — nothing failed — so nothing is written to the degrade sink; the honest
// report is the per-row stamp itself.
//
// EXPORTED, and that is the ruling rather than a convenience (m43 / ADR-016/G4, MEASURED).
// This started as a module-private helper, which made "is this workspace a materialised mesh
// worktree?" a property of THIS READER instead of a fact about the workspace — so it closed
// the seam's door and left every OTHER cache-read door open. `src/commands/doctor.mjs` calls
// `readCachedWorkFacts` directly, and inside a worker's own worktree that produced
// `cache-status-divergence` on every item whose disk had moved past the last stream tick (the
// normal mid-phase state), plus a knock-on `started-story-no-tasks` off the overlaid status.
// The general rule this pays for: A GUARD THAT ANSWERS A QUESTION ABOUT THE WORKSPACE BELONGS
// WHERE EVERY CONSUMER OF THAT WORKSPACE CAN REACH IT. One home for the predicate; each door
// applies it where its own read happens.
function isMeshWorktree(projectRoot) {
  if (typeof projectRoot !== "string" || projectRoot.length === 0) return false;
  const originRoot = path.resolve(projectRoot, "..", "..", "..", "..");
  return isUnderMeshWorktreesRoot(originRoot, projectRoot)
    || isUnderMeshSessionWorktreesRoot(originRoot, projectRoot)
    || isUnderMeshDispatchWorktreesRoot(originRoot, projectRoot);
}

// ------------------------------------------------------------------- the view ----

// cacheOnlyItem(row) — a `listItems`-shaped item for a ref the cache knows and this node's
// disk does not. `dir` and `name` are NULL, not invented: both are facts about a FOLDER,
// and there is no folder here (rule 4). Everything else is the cache's own row.
//
// milestone 127 / ADR-006 §1 (story 04) — THE TWO SHAPES ARE READ OFF THE ROW'S FACTS, never
// off the ref's spelling. A backlog row's ref is its slug, so deriving `number` from the ref
// answered `number: "gamma"` and `isLiveStreamRow` said TRUE of an un-numbered idea; an
// archived row's flag was never rebuilt, so a remote `next` could propose a driver the owning
// node had put away. The store carries both facts now (`backlog`'s PRESENCE is what `number:
// null` derives from — `""` is the top of the backlog and is a string; `archived: true` rides
// as itself), and the rebuilt item is the enumerator's own row for that root: a backlog leaf
// is `{ number: null, …, parent: null, backlog }`, an archived row is the numbered shape plus
// `archived: true`, and every other row is byte-identical to before. `name` and `dir` stay
// null on all three — a backlog leaf's folder name is as absent here as a numbered one's.
function cacheOnlyItem(row) {
  if (typeof row.backlog === "string") {
    return { number: null, type: row.type, slug: row.slug ?? "", name: null, dir: null, ref: row.ref, parent: null, backlog: row.backlog };
  }
  const parent = row.parent == null ? null : String(row.parent);
  return {
    number: String(row.ref).includes("/") ? String(row.ref).split("/")[1] : String(row.ref),
    type: row.type,
    slug: row.slug ?? "",
    name: null,
    dir: null,
    ref: row.ref,
    parent,
    ...(row.archived === true ? { archived: true } : {}),
  };
}

// The facts a cache row overlays onto an item's own frontmatter. STATE only — never
// identity, never `depends`. Two reasons, both measured elsewhere in this milestone:
//   · identity (type/slug/parent/dir) belongs to the folder that is actually here, and
//     43/02's renumber regression is exactly what a cache row parked at an old ref looks
//     like — letting it re-name a local folder's item would propagate that fault into
//     every read instead of leaving it visible as a status disagreement;
//   · `depends` is a gate this node can read perfectly well from its own disk, and losing
//     it to a status overlay would make a migrated `next` stop honouring gates.
// This is `mergeWorkerItems`' rule ("the worker's status/title win; the row keeps its local
// dir"), applied one layer down so every reader inherits it rather than the board alone.
//
// 127/04, a documented default: `archived` and `backlog` are LOCATION facts and are NOT
// overlaid either. A checkout that still holds `12` at the stream root while the owning node
// has archived it answers `12` as a live row with its OWN `dir` — the honest report of a
// checkout that has not pulled — and never a `dir` under an `archive/` it does not have. The
// disagreement stays visible rather than papered over, the same class doctor's
// `cache-status-divergence` already reports for status.
function stateOverlay(row) {
  const overlay = {};
  if (row.status !== undefined) overlay.status = row.status ?? null;
  if (row.title !== undefined) overlay.title = row.title ?? null;
  return overlay;
}

// buildStreamView(workspace, options) — the merge, and the one place it happens.
//
// Returns { view, answeredFrom, provenance }:
//   view        — `{ items, meta }` in work.mjs's own vocabulary (its optional `view` seam)
//   answeredFrom— Map<ref, "cache" | "disk">, the per-row fact rule 3 requires
//   provenance  — Map<ref, { reportedBy, syncedAt }> for the cache-answered refs
//
// The DEGRADE is reported HERE, once per read, because this is the one place that knows
// both what was asked for and what the cache could answer.
async function buildStreamView(workspace, options = {}) {
  // THE BOUNDARY, checked before the cache is opened at all: a materialised worktree answers
  // from the checkout it is working in, whatever the mesh believes about it.
  const worktree = isMeshWorktree(workspace.projectRoot);
  // 167/ADR-001 — each read is COUNTED for the workspace it read.
  const workspaceId = worktree ? null : resolveWorkspaceId(workspace) ?? null;
  const labelled = workspaceId ? { workspaceId } : {};
  // 167/ADR-003 — the disk side comes off the remembered stream snapshot: an unchanged tree costs
  // one stat walk and parses nothing (the snapshot counts its own parse or memo answer). A work dir
  // that cannot be listed answers what the enumerator always answered — never a refused read.
  const localView = await readWorkItemView(workspace, { meter: costMeter, labels: labelled, reportDegrade });
  if (localView.snapshot.source === "board") {
    return { view: localView, answeredFrom: new Map(), provenance: new Map() };
  }
  const diskItems = localView.items;
  const frontmatterOf = localView.frontmatter;
  const cache = worktree
    ? { rows: new Map(), provenance: new Map() }
    : await readCachedItemRows(workspace, {
      globalWorkStoreOptions: options.globalWorkStoreOptions ?? {},
      ...(options.openStore ? { openStore: options.openStore } : {}),
    });

  const rows = cache?.rows ?? new Map();
  const provenance = cache?.provenance ?? new Map();
  // "The cache cannot answer" covers BOTH the hard fault (null — unopenable, torn, no
  // workspace identity) and the workspace the cache simply holds nothing for. They are one
  // operator situation — every row on this read came off the local disk — and they are one
  // coded class, with the message carrying which of the two it was.
  const unavailable = cache == null || rows.size === 0;

  const items = [...diskItems];
  const answeredFrom = new Map();
  const meta = new Map();
  const missed = [];

  // 164/ADR-005 — a cached row stands in for a LOCAL record only when another node reported it
  // and the local record has not changed since this node observed it (`cacheAnswers`, the one
  // predicate doctor asks too). A ref the rule hands to the disk is answered from disk BY RULE,
  // not by degrade, so it is not a cache miss.
  const selfNodeId = cache?.selfNodeId ?? null;
  const observations = cache?.observations ?? new Map();
  const answersFromCache = async (item) => {
    const reportedBy = provenance.get(item.ref)?.reportedBy ?? null;
    // The authorship clause first: a row this node reported never needs the record read.
    if (!cacheAnswers({ reportedBy }, { selfNodeId })) return false;
    const baseline = observations.get(item.ref);
    if (baseline == null) return true; // a missing baseline is never a change
    const record = await localView.record(item);
    if (record == null) return true;
    const changed = locallyChanged(rowFingerprint(projectedRow(item, record.metadata, record.recordDocument)), baseline);
    return cacheAnswers({ reportedBy }, { selfNodeId, locallyChanged: changed });
  };

  for (const item of diskItems) {
    const row = rows.get(item.ref);
    if (row == null) {
      answeredFrom.set(item.ref, "disk");
      missed.push(item.ref);
      continue;
    }
    if (!(await answersFromCache(item))) {
      answeredFrom.set(item.ref, "disk");
      continue;
    }
    answeredFrom.set(item.ref, "cache");
    meta.set(item.ref, stateOverlay(row));
  }
  for (const [ref, row] of rows) {
    if (answeredFrom.has(ref)) continue;
    items.push(cacheOnlyItem(row));
    answeredFrom.set(ref, "cache");
    meta.set(ref, stateOverlay(row));
  }

  // A worktree's disk-only answer is the boundary working, not a fallback from a failure —
  // labelling it a degrade would put correct behaviour in the sink that exists for faults.
  // 167/ADR-001 — each read is COUNTED by the side that answered it, whether or not the degrade
  // line below survives its throttle. The disk parse itself is the snapshot's to count (a memo
  // answer parses nothing); a read the snapshot could not serve is a full disk read here.
  if (worktree) {
    // nothing to report; the per-row `answeredFrom: "disk"` is the honest statement
  } else if (unavailable) {
    reportDegrade(
      DEGRADE_CACHE_UNAVAILABLE,
      cache == null
        ? "the work cache could not be read on this node — every row answered from local disk"
        : "the work cache holds no rows for this workspace — every row answered from local disk",
      labelled,
    );
  } else if (missed.length > 0) {
    costMeter.count("cache-miss", labelled);
    // ONE line for the whole read, naming the refs it degraded on (rule 2). The refs matter:
    // "some rows came off the disk" is not actionable, "43/06 and 43/07 came off the disk" is.
    const sample = missed.slice(0, MISS_SAMPLE).join(", ");
    reportDegrade(
      DEGRADE_CACHE_MISS,
      `the work cache holds no row for ${missed.length} ref(s) — answered from local disk: ${sample}${missed.length > MISS_SAMPLE ? ", …" : ""}`,
      labelled,
    );
  } else {
    costMeter.count("cache-hit", labelled);
  }

  return { view: { items, meta, frontmatter: frontmatterOf, record: localView.record }, answeredFrom, provenance };
}

// Use the same snapshot as the list. A worker's slotted row must never pick up
// the method of an older local scaffold, even if the worker's SPEC is missing.
async function milestoneDelivery(workspace, view, row, options) {
  try {
    if (row.answeredFrom === "cache") {
      const spec = await readWorkerDoc?.(workspace, row.ref, "SPEC", options);
      if (typeof spec?.body !== "string") return null;
      const meta = parseFrontmatter(spec.body);
      if (meta.type !== "milestone" || (meta.slug && meta.slug !== row.slug)) return null;
      return recordedDelivery(meta, spec.body);
    }
    const record = await view.record(row);
    if (record?.fault || !record?.metadata) return null;
    // A board projection can carry an explicit value without a document.
    // Inferring a legacy method, however, requires a readable record.
    if (record.recordText == null && !Object.hasOwn(record.metadata, "delivery")) return null;
    return recordedDelivery(record.metadata, record.recordText);
  } catch (error) {
    reportDegrade("work-read-delivery", error, { ref: row.ref });
    return null;
  }
}

// stampRow(row, built) — rule 3, at ONE application point for every reader below. A
// cache-answered row gains `answeredFrom: "cache"` plus its provenance; a disk-answered row
// gains `answeredFrom: "disk"` and NOTHING else (no fabricated instant, no invented author).
function stampRow(row, { answeredFrom, provenance }) {
  if (row == null || typeof row.ref !== "string") return row;
  if (answeredFrom.get(row.ref) !== "cache") return { ...row, answeredFrom: "disk" };
  return { ...row, answeredFrom: "cache", ...(provenance.get(row.ref) ?? {}) };
}

const stampRows = (rows, built) => rows.map((row) => stampRow(row, built));

// ANSWERING_SIDE_KEYS — the complete set of keys rule 3 can add to a row, named ONCE, here,
// beside the stamp that adds them. Anything that has to REMOVE them (a frozen face, below)
// reuses this list rather than re-spelling it, so the strip and the stamp cannot drift apart.
const ANSWERING_SIDE_KEYS = Object.freeze(["answeredFrom", "reportedBy", "syncedAt"]);

// withoutAnsweringSide(row) — the row as it was BEFORE rule 3 stamped it.
//
// THE ONE FACE THAT NEEDS THIS, and why it is a projection rather than an un-stamping
// (m43 / ADR-016/G1): milestone 03 / ADR-002 froze `aof work list --json`'s element at an
// EXACT seven-key set, and ADR-010/R4.1 has twice ruled that an enrichment on this route
// rides the FACE (the board's HTTP envelope), never the frozen CLI array. The decisive reason
// is measured and is about WIDTH: the stamp is not one key — a disk-answered row carries
// `answeredFrom` alone, a cache-answered row carries all three (`stampRow` above, by design)
// — so amending the frozen contract to admit it would make its key set depend on whether this
// machine has a mesh cache and whether that cache holds the row. A frozen contract whose width
// varies by deployment is not frozen. The command RESULT keeps the stamp; only that one `json`
// adapter strips it.
function withoutAnsweringSide(row) {
  if (row == null || typeof row !== "object") return row;
  const out = { ...row };
  for (const key of ANSWERING_SIDE_KEYS) delete out[key];
  return out;
}

// reportedElsewhere(row, selfNodeId) — ONE home for "did ANOTHER node put this row's value in the
// cache" (m43 / ADR-016/G10). Its clauses moved into `local-change.mjs` with `cacheAnswers`
// (164/ADR-005), whose first half they are; this seam re-exports it unchanged for `doc`/`tasks`.

// --------------------------------------------------------------- the readers ----

// listItemsCacheFirst(workspace, options) — `listItems`' cache-first equivalent: the merged
// item set, each item stamped with the side that answered it. A cache-only item carries
// `dir: null` (rule 4), which every caller that reaches through a `dir` must handle.
async function listItemsCacheFirst(workspace, options = {}) {
  const built = await buildStreamView(workspace, options);
  return stampRows(await listItems(workspace.workDir, { view: built.view }), built);
}

// findWorkCacheFirst(workspace, query, options) — `findWork`'s cache-first equivalent. The
// MATCH RULE is unchanged and un-copied: a bare number is the top-level item, `NN/SS` a
// story, anything else a slug/name substring — work.mjs's own, applied to the merged view.
async function findWorkCacheFirst(workspace, query, options = {}) {
  const built = await buildStreamView(workspace, options);
  const rows = stampRows(await findWork(workspace.workDir, query, { view: built.view }), built);
  if (options.includeDelivery && rows.length === 1 && rows[0].type === "milestone") {
    const [row] = rows;
    row.delivery = await milestoneDelivery(workspace, built.view, row, options);
    row.decisionSummary = await readDecisionSummary(workspace, row, readWorkerDoc, options);
  }
  if (built.view.snapshot?.source !== "board") return rows;
  return Promise.all(rows.map(async row => {
    const item = built.view.items.find(item => item.ref === row.ref && item.dir === row.dir);
    const record = item && await built.view.record(item);
    return record?.fault && record.boardId != null ? { ...row, boardId: record.boardId, fault: record.fault } : row;
  }));
}

// listStreamCacheFirst(workspace, options) — `listStream`'s cache-first equivalent: the whole
// stream in the SAME depth-first preorder, with the worker-authored rows the control's disk
// has never seen taking their place under their milestone. This is the headline read.
// milestone 127 / ADR-002 §2 — `all` is THREADED, not decided: the default/`--all` split lives in
// `listStream` (the one predicate's home), and this seam passes the option through so the face
// never re-implements the split over the seven-key row.
async function listStreamCacheFirst(workspace, options = {}) {
  const built = await buildStreamView(workspace, options);
  const rows = stampRows(await listStream(workspace.workDir, { view: built.view, ...(options.all ? { all: true } : {}) }), built);
  if (!options.includeDelivery) return rows;
  // Share one lazy projection handle across all remote milestone records.
  // Decision registers are read only for a selected item, never on a list poll.
  const batch = sharedProjectionStore?.(options);
  try {
    const readOptions = batch ? { ...options, openStore: batch.openStore } : options;
    for (const row of rows) {
      if (row.type === "milestone") row.delivery = await milestoneDelivery(workspace, built.view, row, readOptions);
    }
    return rows;
  } finally {
    batch?.close();
  }
}

// nextWorkCacheFirst(workspace, scopeRef, options) — `nextWork`'s cache-first equivalent, and
// the one whose migration changes a DECISION rather than a display: a driver that is `done`
// only in the cache must unblock its dependents, or the operator is told to wait on work
// that is finished. The candidacy walk, the depends gate and the whole lease/routing guard
// are work.mjs's, unchanged; only the STATUS each step reads is now cache-authoritative.
//
// `candidacyView` passes straight through — it is the m26/ADR-005 seam this one is modelled
// on, and the two compose rather than compete.
//
// m65 / story 01 — THE STAMP IS APPLIED PER MEMBER. This function used to stamp only
// `if (typeof result?.ref === "string")`, which was exactly right while the answer was one
// item and exactly wrong the moment it also carried a SET: every member after the head
// would have silently lost `answeredFrom`/`reportedBy`, so a cache-answered ready item
// dispatched from the set would have looked like a local-disk one. Rule 3 ("every row says
// which side answered it") is a property of a ROW, so it is applied to every row the answer
// returns — the head and each member alike — from this one application point.
async function nextWorkCacheFirst(workspace, scopeRef, options = {}) {
  const built = await buildStreamView(workspace, options);
  const result = await nextWork(workspace.workDir, scopeRef, {
    ...(options.candidacyView ? { candidacyView: options.candidacyView } : {}),
    ...(options.throughReview ? { throughReview: true } : {}),
    view: built.view,
  });
  // `{ state: "done" }` carries no ref and no set, and gains no stamp — there is no row to
  // attribute. Anything else is stamped at the head and, when present, member by member.
  const stamped = typeof result?.ref === "string" ? stampRow(result, built) : result;
  if (!Array.isArray(result?.readySet)) return stamped;
  return { ...stamped, readySet: stampRows(result.readySet, built) };
}

// localItemsOnly(rows) — the reach-through filter, shared by every leaf that needs REAL
// FILES under a row's `dir` (ADR-010/R6.4: `memory/local-indexing` and `notion/sync-work`
// "SKIP non-local rows and report the skip count"). Returns `{ items, skipped }` so the
// caller reports the skip rather than swallowing it: an indexer that silently indexed an
// empty body as though it were the item would be a worse lie than the one this story cures.
function localItemsOnly(rows) {
  const items = [];
  const skipped = [];
  for (const row of rows) {
    if (typeof row?.dir === "string" && row.dir.length > 0) items.push(row);
    else skipped.push(row?.ref ?? null);
  }
  return { items, skipped };
}

// reportReachThroughSkips(surface, skipped) — the companion REPORT for the filter above,
// kept separate so the filter itself stays pure and testable. One coded line naming the
// surface and the refs it stepped over; silent when nothing was skipped, so an ordinary
// single-node read adds nothing to the sink.
function reportReachThroughSkips(surface, skipped = []) {
  if (!Array.isArray(skipped) || skipped.length === 0) return;
  const sample = skipped.slice(0, MISS_SAMPLE).filter((ref) => ref != null).join(", ");
  reportDegrade(
    DEGRADE_NO_LOCAL_CHECKOUT,
    `${surface} skipped ${skipped.length} cache-known ref(s) with no local checkout: ${sample}${skipped.length > MISS_SAMPLE ? ", …" : ""}`,
  );
}

return { ANSWERING_SIDE_KEYS, DEGRADE_CACHE_MISS, DEGRADE_CACHE_UNAVAILABLE, DEGRADE_NO_LOCAL_CHECKOUT, findWorkCacheFirst, isMeshWorktree, listItemsCacheFirst, listStreamCacheFirst, localItemsOnly, nextWorkCacheFirst, reportReachThroughSkips, reportedElsewhere, withoutAnsweringSide };
}
