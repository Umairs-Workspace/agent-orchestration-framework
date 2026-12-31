// File record authority and legacy compatibility: workspace-bearing mutations use its selected store.
import path from "node:path";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { writeText } from "@aof/foundation/fs";
import { isStatusWord, itemStatusEdges, statusVocabularyFor } from "./lifecycle.mjs";
import { RECORD_DOC_BY_TYPE } from "./identity.mjs";

// SPEC and its publication reader share one heading. This is independent of a loop record.
export const SPEC_SIGN_OFF = "## Sign-off";
export const isSpecSignOff = line => line.trimEnd() === SPEC_SIGN_OFF;
export const specReceipt = receipt => "<!-- aof-spec-close: " + receipt + " -->";

// A spec draft can already contain a Delivered section. Only the receipt
// shared by the accepted contract and published outcome makes it recallable.
export function hasSpecReceipt(meta, source, outcome) {
  const receipt = /<!-- aof-spec-close: ([a-f0-9]{64}) -->\s*$/u.exec(source);
  return meta.status === "done" && Boolean(receipt) && outcome.includes(specReceipt(receipt[1]));
}

export async function readOptionalRecord(item, file) {
  try { return await readFile(path.join(item.dir, file), "utf8"); }
  catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}

export async function readSpecRecord(item) {
  if (item.type !== "milestone" || recordDoc(item) !== "SPEC.md") return "";
  return await readOptionalRecord(item, "SPEC.md") ?? "";
}

// Publication is bound to the signed document on disk, even for a cached item.
export async function readSpecPublication(item) {
  const source = await readSpecRecord(item);
  return { source, meta: parseFrontmatter(source) };
}

export async function publishedOutcome(item, outcome) {
  const { source, meta } = await readSpecPublication(item);
  return meta.delivery !== "spec" || hasSpecReceipt(meta, source, outcome);
}

function workError(message, code, status = 400) {
  const error = new Error(message);
  error.code = code;
  error.status = status;
  return error;
}

// Resolve an item's record doc — the single file whose frontmatter carries the
// item's identity/status. For a milestone the flow is AOF.md-first: a milestone
// CONVERTED into aof (its pre-aof SPEC.md left untouched) is represented by an
// `AOF.md` digest, and that digest IS its record doc. A native milestone (no
// AOF.md) keeps SPEC.md. Stories/uat are unaffected — only milestones mint a
// digest. The validate schema is then chosen dynamically off the resolved doc
// (digest vs native — see validateWork).
export function recordDoc(item) {
  if (item.type === "milestone") {
    return existsSync(path.join(item.dir, "AOF.md")) ? "AOF.md" : RECORD_DOC_BY_TYPE.milestone;
  }
  // Every other type is the pure map in the identity leaf (168/ADR-002) — one entry per type,
  // `prototype` included; a type it does not name (an adhoc `task`) carries no record doc.
  return RECORD_DOC_BY_TYPE[item.type] ?? null;
}

// typeHasRecordDoc(type) — does an item of this TYPE carry a record doc at all? Derived
// from recordDoc above so the fact keeps one home: the types that carry none are exactly
// the ones whose branch there falls through to `null` (an adhoc top-level `task` is a
// folder holding one `.feature` — "a task has no status field"). A milestone's branch
// consults the folder for AOF.md-first, and always names one either way; every other
// branch is a pure type→filename map, so the folder is not needed to answer this.
// Appends `line` under `heading` in the item's own record doc, starting the heading when it is not
// there yet — the one shape every reasoned waiver the status verb records takes (a code-review skip, a
// supplied ratchet base, a plan step skip). The line goes to the end of its own section, whatever follows it.
export async function appendRecordLine(item, heading, line) {
  const target = path.join(item.dir, recordDoc(item));
  const body = (await readFile(target, "utf8")).replace(/\s*$/u, "");
  const start = body.indexOf(`\n${heading}\n`);
  if (start < 0) return await writeText(target, `${body}\n\n${heading}\n\n${line}\n`);
  const next = body.indexOf("\n## ", start + heading.length + 1);
  const section = next < 0 ? body : body.slice(0, next).replace(/\s*$/u, "");
  await writeText(target, `${section}\n${line}\n${next < 0 ? "" : body.slice(next)}${next < 0 ? "" : "\n"}`);
}

export function typeHasRecordDoc(type) {
  return type === "milestone" || recordDoc({ type }) != null;
}

// Minimal frontmatter reader: `key: value`, inline lists `[a, b]`, quoted
// scalars. Block lists/maps are not needed — the only collection any record doc
// authors is `depends: [a, b]`. Inline FLOW MAPS `{ … }` are deliberately NOT
// parsed (18/ADR-007): routing intent lives in the per-folder `.integrations.json`
// descriptor, never milestone frontmatter, so this shared seam (the 14-importer
// god-node's parser) parses nothing brace-wrapped into an object.
export function parseFrontmatter(text) {
  const block = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!block) return {};
  const out = {};
  for (const line of block[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!kv) continue;
    out[kv[1]] = parseScalarOrCollection(kv[2].trim());
  }
  return out;
}

// One frontmatter value: an inline list `[a, b]` or a quoted scalar. Nested
// collections are not parsed — one level of inline list is all the work stream
// authors. Inline FLOW MAPS `{ … }` are NOT parsed into an object (18/ADR-007 —
// the prior milestone-18 `notion: { parent: <key> }` extension was REVERTED): a
// brace-wrapped value is not a list, so it falls straight to the final
// quote-strip return and round-trips as its VERBATIM string (braces retained),
// routing nothing. This keeps the shared 14-importer seam minimal and de-risked.
function parseScalarOrCollection(value) {
  if (value.startsWith("[") && value.endsWith("]")) {
    return value
      .slice(1, -1)
      .split(",")
      .map((part) => part.trim().replace(/^["']|["']$/g, ""))
      .filter(Boolean);
  }
  return value.replace(/^["']|["']$/g, "");
}

// One item's frontmatter, with the OPTIONAL view's overlay applied on top (ADR-005).
// Two shapes, and the difference matters:
//   · an item this node HAS on disk keeps its own frontmatter — `depends`, `created`,
//     everything — and the overlay replaces only the facts it carries (status/title). A
//     cache-authoritative status must never cost the driver its own `depends`, or a
//     migrated `next` would stop honouring gates it can read perfectly well.
//   · an item this node does NOT have (`dir == null` — a ref only the cache knows) has no
//     frontmatter to read, so the overlay IS the answer. No path is fabricated to go
//     looking for one.
export async function readItemMeta(item, view) {
  const overlay = view?.meta?.get?.(item.ref);
  if (typeof view?.frontmatter === "function") {
    const metadata = await view.frontmatter(item);
    return overlay == null ? metadata : { ...metadata, ...overlay };
  }
  if (item.dir == null) return overlay ?? {};
  const doc = recordDoc(item);
  if (!doc) return overlay ?? {};
  let meta = {};
  try {
    meta = parseFrontmatter(await readFile(path.join(item.dir, doc), "utf8"));
  } catch {
    meta = {};
  }
  return overlay == null ? meta : { ...meta, ...overlay };
}

// -------------------------------------------------------- version model ----

// The current work-item record-doc schema (ADR-001, milestone 40) — the ONE
// exported integer constant declaring "the current document shape", mirroring
// GLOBAL_WORK_SCHEMA_VERSION's single-constant idiom (global-work-store.mjs:7).
// It lives HERE (not in a later registry module) because the reader/born-stamp
// (story 01) must consume it before the migration registry (story 02) exists.
// Bump this — and add a registered transform reaching it — when a migration
// changes the document shape.
export const WORK_ITEM_SCHEMA_VERSION = 1;

// Coerce a raw frontmatter `schema` scalar to a non-negative integer: a
// missing key or a non-numeric string reads as the pre-versioning baseline 0
// (ADR-003), mirroring readSchemaVersion's null/absent -> 0 treatment
// (global-work-store.mjs:80-87, parseInt + isFinite). Deliberately NOT clamped
// to WORK_ITEM_SCHEMA_VERSION: an item stamped AHEAD (schema: 2) must read 2,
// faithfully — story 03's staleness check depends on comparing the item's OWN
// schema against the current constant, not a clamped value.
export function coerceSchemaVersion(raw) {
  if (raw === undefined || raw === null || raw === "") return 0;
  const version = Number.parseInt(String(raw), 10);
  // Non-negative by contract: a NaN or a malformed negative (never produced by
  // the born-stamp or a genuine older aof) both read as the baseline 0.
  return Number.isFinite(version) && version >= 0 ? version : 0;
}

// The version READER (ADR-001/ADR-003) — the public seam over readMeta's
// frontmatter read (the core compatibility surface keeps it private; `aof work list
// --json`'s 7-field shape is frozen and does not surface `schema`). Neither
// function widens `parseFrontmatter` (18/ADR-007 protected) — both keys
// already parse as raw scalars; the int coercion lives here, in the reader,
// not the shared parser.
//
// readItemSchema resolves the item's `schema` key to a non-negative integer
// (missing/non-integer -> the baseline 0).
export async function readItemSchema(item) {
  const meta = await readItemMeta(item);
  return coerceSchemaVersion(meta.schema);
}

// readItemVersion resolves the item's `aofVersion` key to a plain provenance
// STRING — never coerced to a number, never parsed for logic. Missing ->
// empty string (there is no numeric "baseline" concept for provenance).
export async function readItemVersion(item) {
  const meta = await readItemMeta(item);
  return typeof meta.aofVersion === "string" ? meta.aofVersion : "";
}

// ------------------------------------------------------ status lifecycle ----

// The lifecycle TABLE is not here: it lives in acceptance-horizon.mjs, beside the frozen
// five words whose keys it is (ADR-009/F — a second spelling of the vocabulary is a second
// home for it). THIS module is the item-frontmatter AUTHORITY: it owns the two guarded write
// faces below and the one surgical write they share, and it can never permit a move the
// imported table does not declare.

// The DOCUMENT's own fault code, raised by the one surgical writer below and shared by
// both faces (74/01). It is deliberately NOT either face's refusal: a caller that treats
// its own refusal as a sanctioned no-op must not thereby swallow a malformed record doc.
// Module-local, like ROLLBACK_TARGETS below — the code reaches callers as the thrown
// error's `code`, which is the channel every other refusal in this file already uses.
const RECORD_DOC_UNUSABLE = "record-doc-unusable";

// The legal rollback TARGETS (20/ADR-005): from in-progress, a transient reclaim
// rolls to not-started (the PRD's `in_progress → todo` map — re-offered by next); a
// genuine blocker rolls to blocked. Rolling FORWARD (→ in-review / → done) is the one
// move a failure/blocker rollback must never make (it would falsely accept un-done work).
const ROLLBACK_TARGETS = new Set(["not-started", "blocked"]);

// The FIRST programmatic item-frontmatter writer in the codebase (20/ADR-005) —
// work.mjs exported only READERS before this. A bounded status rollback the failed-run
// (work:run-complete --outcome failed) and reclaim (run-store:reclaimStaleRuns) paths
// CALL to leave the stream honest. Bounded HARD: it sets status ONLY from `in-progress`
// to not-started|blocked, NEVER to done/in-review; it touches ONLY the frontmatter
// `status` field (the record-doc body and every other frontmatter key — including
// `updated` — stay byte-identical); and it writes via the atomic fs.mjs:writeText
// temp+rename seam. It lives HERE, not in run-store — the 19/ADR-002 write-scope guard
// forbids the store writing any frontmatter; work.mjs is the item-frontmatter authority.
// `now` is accepted for caller-API symmetry but deliberately NOT written (bumping
// `updated` would violate the "only the status field changes" bound).
// statusMoveRefusal(item, status, toStatus, { operation, expectFrom }) — the refusal a status move
// from `status` answers, or null when the move is legal. The ONE wording both stores give (209/05):
// the file writer below asks it after reading the record doc, and a board store asks it before
// writing the board, so a refused move reads the same whichever store refused it.
export function statusMoveRefusal(item, status, toStatus, { operation = "status", expectFrom = null } = {}) {
  let error;
  if (operation === "rollback") {
    if (!ROLLBACK_TARGETS.has(toStatus)) return workError(`status rollback target must be not-started|blocked (got "${toStatus}")`, "forbidden-rollback", 400);
    if (status === "in-progress") return null;
    error = workError(`status rollback applies only from in-progress (item is "${status ?? "none"}")`, "rollback-not-applicable", 409);
  } else {
    if (!isStatusWord(toStatus)) {
      return workError(`status must be one of ${[...statusVocabularyFor(item.type)].join("|")} (got "${toStatus}")`, "invalid-status", 400);
    }
    const allowed = expectFrom == null ? null : (Array.isArray(expectFrom) ? expectFrom : [expectFrom]);
    if (itemStatusEdges(status, item.type).includes(toStatus) && (allowed == null || allowed.includes(status))) return null;
    error = workError(forwardRefusal(item, status, toStatus, allowed), "status-edge-not-applicable", 409);
  }
  error.detail = { status: status ?? null };
  return error;
}

function forwardRefusal(item, status, toStatus, allowed) {
  if (allowed != null && !allowed.includes(status)) {
    return `item ${item.ref} is "${status ?? "none"}" — this act moves an item to "${toStatus}" only from ${allowed.join("|")}`;
  }
  const edges = itemStatusEdges(status, item.type);
  return edges.length === 0
    ? `item ${item.ref} is "${status ?? "none"}" — it has no legal status move (asked for "${toStatus}")`
    : `item ${item.ref} is "${status ?? "none"}" — its legal moves are ${edges.join("|")} (asked for "${toStatus}")`;
}

export async function rollbackItemStatus(item, toStatus, { now, workspace } = {}) {
  if (workspace != null) return mutateSelected(workspace, item, { operation: "rollback", toStatus, now });
  if (!ROLLBACK_TARGETS.has(toStatus)) {
    throw workError(`status rollback target must be not-started|blocked (got "${toStatus}")`, "forbidden-rollback", 400);
  }
  // Rollback fires ONLY from in-progress — the narrow reclaim/failure seam, not a
  // general status mutator. Any other from-state is left byte-unchanged, and
  // `updated` is never bumped (the "only the status field changes" bound).
  const written = await writeItemStatusLine(item, toStatus, {
    from: ["in-progress"],
    code: "rollback-not-applicable",
    notApplicable: (status) => `status rollback applies only from in-progress (item is "${status ?? "none"}")`,
    bumpUpdated: false,
  });
  // The frozen `{ ref, status }` result (20/ADR-005) — the shared writer's `from` is
  // dropped here rather than widening this face's contract: its from-state is a
  // constant (`in-progress`) and callers deep-equal the pair.
  return { ref: written.ref, status: written.status };
}

// setItemStatus(item, toStatus, { expectFrom, now }) — THE lifecycle-guarded item-status
// writer, and the forward half the stream never had. It shares ONE surgical write with
// the rollback face above (so there is still exactly one place that rewrites a status
// line) but takes its permission from ITEM_STATUS_EDGES rather than from the rollback's
// hard not-started|blocked bound. The two faces stay separate on purpose: the failure/
// reclaim path must be PROVABLY unable to write forward (a bug there would falsely accept
// un-done work), and a bound that lives in the general writer's argument list is a bound a
// caller can pass wrong.
//
// `expectFrom` narrows the door for a caller that knows which from-states its act
// legitimately covers — the `run.started` reactor advances only `not-started|blocked`, so
// a stray mint against an item already `in-review` cannot drag it back to the bench.
// Every refusal is CODED and writes nothing:
//   invalid-status              (400) the target is not one of the five lifecycle words
//   status-edge-not-applicable  (409) no legal edge from the item's current status —
//                                     including the self-edge an at-least-once redelivery
//                                     asks for, and an `expectFrom` miss
//   record-doc-unusable         (422) the DOCUMENT cannot carry a status line at all
//                                     (absent/unreadable/no frontmatter) — a fault, never
//                                     this face's refusal (74/01)
// Unlike the rollback face this DOES bump `updated:` (when the key exists), because a
// lifecycle move is a real event in the item's history and `work doctor`'s stale-updated
// check reads that field.
export async function setItemStatus(item, toStatus, { expectFrom = null, now, workspace, specClose } = {}) {
  if (workspace != null) return mutateSelected(workspace, item, { operation: "status", toStatus, expectFrom, now, ...(specClose ? { specClose } : {}) });
  // The edges are the item's own type's (168/ADR-003): a prototype's four words and moves, every
  // other type's frozen five. A word another type owns reaches the edge check and is refused there
  // with the legal moves named; only a word no type owns is `invalid-status`.
  if (!isStatusWord(toStatus)) {
    const vocabulary = statusVocabularyFor(item.type);
    throw workError(`status must be one of ${[...vocabulary].join("|")} (got "${toStatus}")`, "invalid-status", 400);
  }
  const allowed = expectFrom == null ? null : (Array.isArray(expectFrom) ? expectFrom : [expectFrom]);
  return await writeItemStatusLine(item, toStatus, {
    code: "status-edge-not-applicable",
    from: (status) => itemStatusEdges(status, item.type).includes(toStatus) && (allowed == null || allowed.includes(status)),
    notApplicable: (status) => forwardRefusal(item, status, toStatus, allowed),
    bumpUpdated: true,
    specClose,
    now,
  });
}

// The ONE surgical status write both faces above share: read the record doc, check the
// from-state through the caller's own predicate, and replace ONLY the status line WITHIN
// the frontmatter block (plus `updated`, for the lifecycle face) — the body and every
// other key are reassembled byte-for-byte around it, via the atomic fs.mjs:writeText
// temp+rename seam. An item whose frontmatter carries no `status:` line at all cannot
// reach the write: a missing status has no legal from-state under either face's
// predicate, so it is refused rather than answered with a successful no-write.
//
// A DOC-SHAPE FAULT IS THE DOCUMENT'S, NOT THE TRANSITION'S (74/01, finding F-73-G). The
// three faults below — no record doc, unreadable, no frontmatter block — used to be thrown
// under the CALLER's code, so on the forward face a malformed record doc arrived as
// `status-edge-not-applicable` and on the rollback face as `rollback-not-applicable`. Both
// of those are their caller's SANCTIONED no-op (effects/table.mjs's two reactors), so the
// fault was absorbed as ordinary idempotence and never surfaced: a mint against an item
// whose STORY.md opens with the known `<!-- aof-generated: bundle -->` comment reported
// `{ skipped: true }` and moved nothing, forever. They raise `record-doc-unusable` instead
// — one code, from the one place that detects the fault, which fixes both faces at once and
// leaves each caller's own refusal vocabulary untouched.
async function writeItemStatusLine(item, toStatus, { from, code, notApplicable, bumpUpdated, now, specClose }) {
  const doc = recordDoc(item);
  if (!doc) {
    throw workError(`item ${item.ref} carries no record doc, so it has no status line to move`, RECORD_DOC_UNUSABLE, 422);
  }
  const docPath = path.join(item.dir, doc);
  let text;
  try {
    text = await readFile(docPath, "utf8");
  } catch {
    throw workError(`item ${item.ref}: its record doc ${doc} is absent or unreadable`, RECORD_DOC_UNUSABLE, 422);
  }
  const block = text.match(/^(---\r?\n)([\s\S]*?)(\r?\n---)/);
  if (!block) {
    // The frontmatter fence must be the FIRST line. The hand-authored trap worth naming by
    // itself is a doc whose fence is displaced by a LEADING COMMENT (the known
    // `<!-- aof-generated: bundle -->` copied off a template) or blank lines: its
    // frontmatter parses as nothing, which reads as "this item has no status" everywhere.
    // Bounded to exactly that shape — a `---` rule inside an ordinary body is not a
    // displaced fence, and must not be described as one.
    // Each alternative consumes at least one character, so the scan cannot loop on empty.
    const preamble = text.match(/^(?:\s|<!--[\s\S]*?-->)*/)[0];
    const displaced = preamble.length > 0 && /^---\r?\n/.test(text.slice(preamble.length));
    throw workError(
      displaced
        ? `item ${item.ref}: its record doc ${doc} opens with something before the frontmatter fence — the \`---\` must be the first line`
        : `item ${item.ref}: its record doc ${doc} has no frontmatter block`,
      RECORD_DOC_UNUSABLE,
      422,
    );
  }
  const meta = parseFrontmatter(text);
  const status = meta.status;
  const permitted = typeof from === "function" ? from(status) : from.includes(status);
  if (!permitted) {
    const error = workError(notApplicable(status), code, 409);
    // The writer has just read the authoritative record doc. Carry that observed
    // state on a refusal so an idempotent command does not report the cache-first
    // resolver's older opinion as if it were the disk value that rejected the edge.
    error.detail = { status: status ?? null };
    throw error;
  }
  // The key's whitespace run is matched atomically (a lookahead captures it, a backreference consumes
  // it), so `.*` can never re-split it: the plain `[ \t]*.*` form backtracks polynomially on a line
  // of many tabs (CodeQL js/polynomial-redos).
  let rewritten = block[2].replace(/^(status:(?=([ \t]*))\2).*$/m, `$1${toStatus}`);
  if (bumpUpdated) rewritten = rewritten.replace(/^(updated:(?=([ \t]*))\2).*$/m, `$1${today(now)}`);
  const updated = block[1] + rewritten + block[3] + text.slice(block[0].length) + (specClose?.suffix ?? "");
  await guardSpecClose(item, toStatus, meta, specClose, text);
  await writeText(docPath, updated);
  return { ref: item.ref, status: toStatus, from: status ?? null };
}

// A linked board must refuse the same missing close before changing its remote status.
// The file writer checks again after any remote round trip.
export async function guardSpecClose(item, toStatus, metadata, specClose, observed) {
  const accepting = item.type === "milestone" && toStatus === "done" && metadata?.delivery === "spec";
  if (!accepting && !specClose) return;
  if (!accepting || typeof specClose?.check !== "function" || !specClose.suffix) {
    throw workError("Accept " + item.ref + " with a verified spec sign-off through aof work status.", "spec-close-required", 409);
  }
  await specClose.check(item, observed);
}

async function mutateSelected(workspace, item, request) {
  const { resolveWorkItemStore } = await import("./store/work-item-store.mjs");
  return resolveWorkItemStore(workspace).mutate({
    ...request, ref: item.ref,
    ...(item.dir == null ? {} : { documentHome: path.relative(workspace.workDir, item.dir).replaceAll("\\", "/") }),
  });
}

// The record docs stamp DATES (`updated: 2026-06-30`), not timestamps — so an injected
// `now` (the established ISO-8601 test clock) is truncated to its date part rather than
// written whole, which would change the field's shape.
function today(now) {
  const iso = typeof now === "string" && now.length > 0 ? now : new Date().toISOString();
  return iso.slice(0, 10);
}

// ------------------------------------------------- frontmatter transforms --

// The transform-scoped frontmatter WRITER (ADR-004, milestone 40) — a SEPARATE
// export from rollbackItemStatus above, NOT a widening of it. rollbackItemStatus
// keeps its hard status-only, in-progress-> not-started|blocked bound untouched;
// this writer is the broader primitive a registered migration transform (story
// 02) calls to add/rename/re-value ANY frontmatter key.
//
// `mutate` receives the RAW inner frontmatter block text (the bytes between the
// `---` fences, exclusive) and returns the new raw block text — the SAME
// block-capture + slice idiom rollbackItemStatus uses above (`block[2]`
// in/out), never a parseFrontmatter+reserialize round-trip (that shared
// 14-importer parser drops comments/order/formatting — 18/ADR-007). The body —
// every byte after the closing `---` fence — and everything before the opening
// fence are reassembled byte-for-byte around the mutated block. `mutate` may be
// sync or async. Persists via the atomic fs.mjs:writeText temp+rename seam.
//
// It runs ONLY as the primitive a registered transform calls — it is not a
// public "edit any frontmatter" verb in its own right.
export async function applyItemFrontmatter(item, mutate) {
  const doc = recordDoc(item);
  if (!doc) {
    throw workError(`item ${item.ref} has no record doc to update`, "frontmatter-not-applicable", 409);
  }
  const docPath = path.join(item.dir, doc);
  let text;
  try {
    text = await readFile(docPath, "utf8");
  } catch {
    throw workError(`item ${item.ref} record doc is unreadable`, "frontmatter-not-applicable", 409);
  }
  const block = text.match(/^(---\r?\n)([\s\S]*?)(\r?\n---)/);
  if (!block) {
    throw workError(`item ${item.ref} record doc has no frontmatter`, "frontmatter-not-applicable", 409);
  }
  const rewrittenFrontmatter = await mutate(block[2]);
  // Reassembled byte-for-byte around the mutated block: the opening fence
  // (`block[1]`), the new block, the closing fence (`block[3]`), and every
  // byte of the body (`text.slice(block[0].length)`) are untouched by anything
  // other than the mutate callback itself.
  const updated = block[1] + rewrittenFrontmatter + block[3] + text.slice(block[0].length);
  await writeText(docPath, updated);
  return { ref: item.ref, doc };
}
