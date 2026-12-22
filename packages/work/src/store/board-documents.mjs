import path from "node:path";
import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { commandError } from "@aof/contracts/error";
import { RECORD_DOC_BY_TYPE } from "../identity.mjs";
import { inside, localBoardItems } from "./board-links.mjs";
import { conflictError, latchDocuments } from "./board-conflicts.mjs";
import { normalizedRef, publishTasks } from "./board-publication.mjs";

// 219/ADR-007: a board that declares `documents: board` holds each item's documents, and wiki/work
// keeps a working copy plus everything else. This module is the one door between them (FF-21904):
// it decides which files are board-held, hands the adapter text and never a path, keeps each
// document's base beside the journal, and merges line by line when both sides changed. A base is two
// texts (219 F-08): wiki/work's as last synced, and the board's as read back after AOF's last write
// (`rendered`), because a board may store Markdown in its own style (Linear writes `*` bullets,
// `[X]`, `[url](<url>)`). A local change is the file against the first; a teammate's, the board
// against the second; and a change pulled in arrives in AOF's own Markdown style. An overlap is never written in either direction: the item latches a
// document conflict and the board's text is kept beside the file as `<file>.board`.

const MARKDOWN = /^[^/\\]+\.md$/u;
const DIAGRAM_LINK = /\]\((diagrams\/[^)\s/\\]+\.svg)\)/gu;
// STATE.md is appended to by every lane, so it merges as a union, as `merge=union` does in git.
const UNION = new Set(["STATE.md"]);
const BOARD_SUFFIX = ".board";

// ── the board-held set ────────────────────────────────────────────────────────────────────────

// An item's own Markdown documents (its record document included) and nothing below its folder:
// a milestone's stories are their own items, and diagram and mock sources, run records,
// observability, the feedback log and the board key stay in wiki/work. A task is its story's.
async function itemDocuments(home) {
  const names = [];
  for (const entry of await readdir(home, { withFileTypes: true }).catch(error => error.code === "ENOENT" ? [] : Promise.reject(error))) {
    if (entry.isFile() && MARKDOWN.test(entry.name)) names.push(entry.name);
  }
  return names.sort();
}

async function readText(file) {
  try {
    return await readFile(file, "utf8");
  } catch (error) {
    if (error.code === "ENOENT") return undefined;
    throw error;
  }
}

// The file's frontmatter travels apart from its body, so the adapter can give it the board's own
// home (a fenced block titled `aof`, in Linear's template) and the pull restores the bytes.
export function splitDocument(text) {
  const match = /^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/u.exec(text);
  return match ? { frontmatter: match[0], body: text.slice(match[0].length) } : { frontmatter: null, body: text };
}

export function joinDocument({ frontmatter, body }) {
  return (frontmatter ?? "") + (body ?? "");
}

// A board's Markdown in AOF's style: the rewrites Linear makes on storing a document, measured on
// VoiceVox (2026-12-06), undone: `*` bullets, `[X]` ticks, a URL or bare domain autolinked as
// `[text](<url>)`, every link target wrapped in `<…>`, and `#`, `*` and the like escaped.
export function inAofStyle(text) {
  return text
    .replace(/^(\s*)\* /gmu, "$1- ")
    .replace(/^(\s*- )\[X\] /gmu, "$1[x] ")
    .replace(/\[([^\]\n]+)\]\(<(?:https?:\/\/)?\1\/?>\)/gu, "$1")
    .replace(/\]\(<([^>\n]+)>\)/gu, "]($1)")
    .replace(/\\([\\`*_{}[\]()#+\-.!|<>~])/gu, "$1");
}

// The same document in AOF's terms: the board's style undone, and what Linear reflows left out:
// every run of whitespace, line breaks included (Linear joins a code span broken across lines), a
// table's cell padding and divider dashes, and
// emphasis marks (Linear writes `_x_` as `*x*`, and closes bold at a line break or a code span).
// It is the test only where no read-back is kept yet; after a write the board's text is compared exactly.
export function sameInAofTerms(a, b) {
  const shape = text => inAofStyle(text).split("\n").map(line => {
    const trimmed = line.trim();
    if (!trimmed.startsWith("|")) return trimmed;
    return trimmed.split("|").map(cell => cell.trim()).map(cell => /^:?-{2,}:?$/u.test(cell) ? "---" : cell).join("|");
  }).map(line => line.replace(/[*_]/gu, "")).join(" ").replace(/\s+/gu, " ").trim();
  return shape(a) === shape(b);
}

// How a board's text reads in AOF's terms (software-factory 02 F-14). `restyled`, the default, is
// Linear's: its Markdown style is undone and its reflow ignored. A board that declares `markdown: exact`
// stores the bytes it is given, so its text is taken as it stands: undoing a style it never applied
// would strip a `\|` from a table cell, or a `\` from a Windows path, that the author wrote.
const EXACT = Object.freeze({ restyle: text => text, same: (a, b) => a === b });
const RESTYLED = Object.freeze({ restyle: inAofStyle, same: sameInAofTerms });
const textOf = board => board?.markdown === "exact" ? EXACT : RESTYLED;

// ── merging ───────────────────────────────────────────────────────────────────────────────────

const lines = text => text === "" ? [] : text.split(/(?<=\n)/u);
const same = (a, b) => a.length === b.length && a.every((line, index) => line === b[index]);

// The longest common subsequence of two line lists, as matched index pairs in order.
function matched(a, b) {
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) { endA--; endB--; }
  const n = endA - start;
  const m = endB - start;
  const table = new Uint32Array((n + 1) * (m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      table[i * (m + 1) + j] = a[start + i] === b[start + j]
        ? table[(i + 1) * (m + 1) + j + 1] + 1
        : Math.max(table[(i + 1) * (m + 1) + j], table[i * (m + 1) + j + 1]);
    }
  }
  const pairs = new Map();
  for (let i = 0; i < start; i++) pairs.set(i, i);
  for (let i = 0, j = 0; i < n && j < m;) {
    if (a[start + i] === b[start + j]) { pairs.set(start + i, start + j); i++; j++; }
    else if (table[(i + 1) * (m + 1) + j] >= table[i * (m + 1) + j + 1]) i++;
    else j++;
  }
  for (let i = endA, j = endB; i < a.length; i++, j++) pairs.set(i, j);
  return pairs;
}

// A three-way merge by lines against the base. A region only one side changed takes that side; one
// both changed alike takes it once; one both changed differently is a conflict, or under `union`
// the board's lines followed by wiki/work's.
export function mergeDocument(base, local, board, { union = false } = {}) {
  const [o, a, b] = [lines(base), lines(local), lines(board)];
  const inA = matched(o, a);
  const inB = matched(o, b);
  const merged = [];
  let conflict = false;
  let [i, ia, ib] = [0, 0, 0];
  for (;;) {
    while (i < o.length && inA.get(i) === ia && inB.get(i) === ib) { merged.push(o[i]); i++; ia++; ib++; }
    let j = i;
    while (j < o.length && !(inA.has(j) && inB.has(j))) j++;
    const [ea, eb] = j < o.length ? [inA.get(j), inB.get(j)] : [a.length, b.length];
    const [was, ours, theirs] = [o.slice(i, j), a.slice(ia, ea), b.slice(ib, eb)];
    if (same(ours, was)) merged.push(...theirs);
    else if (same(theirs, was) || same(ours, theirs)) merged.push(...ours);
    else if (union) merged.push(...theirs, ...ours);
    else conflict = true;
    [i, ia, ib] = [j, ea, eb];
    if (i >= o.length) break;
  }
  return conflict ? { conflict: true } : { conflict: false, text: merged.join("") };
}

// ── what a sync covers ────────────────────────────────────────────────────────────────────────

// The linked item a ref names, its ancestors and its descendants; with no ref, every linked item.
function scopeOf(linked, ref) {
  const items = [...linked.values()];
  if (ref == null) return items;
  const target = items.find(item => normalizedRef(item.ref) === normalizedRef(ref));
  if (!target) return null;
  const byRef = new Map(items.map(item => [item.ref, item]));
  const ancestors = [];
  for (let row = byRef.get(target.parent); row; row = byRef.get(row.parent)) ancestors.push(row);
  const under = item => { for (let row = item; row; row = byRef.get(row.parent)) if (row === target) return true; return false; };
  return [...ancestors, ...items.filter(under)];
}

// One board item's documents: an item's own, or a task's one .feature. `name` is the path in the
// item's folder; `boardName` the name the adapter knows it by.
async function unitsOf(workspace, state, bases, item, key) {
  const entry = state.links[key];
  const home = path.resolve(workspace.workDir, item.documentHome);
  if (!inside(workspace.workDir, home)) throw commandError("Invalid board document home.", "work-board-home-invalid", 409);
  const record = RECORD_DOC_BY_TYPE[item.type];
  const groups = [{ item, entry, owner: entry, home, ref: item.ref, request: { id: entry.id, ...(record && { record }) },
    names: new Set([...await itemDocuments(home), ...Object.keys(bases.items[entry.id]?.documents ?? {})]) }];
  for (const task of Object.values(state.links)) {
    if (task.story !== key || task.id == null || task.documentHome !== item.documentHome) continue;
    const boardName = path.posix.basename(task.task);
    groups.push({ item, entry: task, owner: entry, home, ref: task.ref, task: task.task, request: { id: task.id, task: boardName }, names: new Set([boardName]) });
  }
  return groups;
}

const pathOf = (group, boardName) => group.task ?? boardName;

async function readBoard(board, groups, bases) {
  if (groups.length === 0) return new Map();
  const reply = await board.readDocuments({ items: groups.map(group => ({
    ...group.request,
    attachments: Object.fromEntries(Object.entries(bases.items[group.entry.id]?.attachments ?? {}).map(([file, row]) => [file, row.url])),
  })) });
  if (reply?.fault) throw commandError(`Board documents are unavailable: ${reply.fault.message ?? reply.fault.code}`, "work-board-readback", 409);
  const found = new Map();
  for (const row of reply?.items ?? []) {
    const documents = new Map();
    for (const document of row.documents ?? []) {
      if (typeof document?.name !== "string") continue;
      documents.set(document.name, joinDocument(document));
    }
    found.set(row.id, documents);
  }
  return found;
}

// A sync is planned from one read of the board: per document its text in wiki/work (`local`), on the
// board (`remote`) and as last synced (`base`), each undefined when absent.
async function plan(context, state, bases, ref) {
  const { workspace, board, file } = context;
  const local = await file.snapshot();
  const linked = await localBoardItems(workspace.workDir, local, state.links);
  const scope = scopeOf(linked, ref);
  if (scope == null) {
    if (local.items.some(item => normalizedRef(item.ref) === normalizedRef(ref))) return { local, linked, groups: [], unlinked: true };
    throw commandError(`No work item matches ${ref}.`, "ref-not-found", 404);
  }
  const keys = new Map([...linked].map(([key, item]) => [item, key]));
  const groups = [];
  for (const item of scope) {
    const key = keys.get(item);
    if (state.links[key]?.id == null) continue;
    groups.push(...await unitsOf(workspace, state, bases, item, key));
  }
  return { local, linked, scope, keys, groups };
}

async function documentsOf(group, remote, bases, board) {
  const onBoard = remote.get(group.entry.id) ?? new Map();
  const names = new Set([...group.names, ...[...onBoard.keys()].filter(name => group.task ? name === group.request.task : MARKDOWN.test(name))]);
  const rows = [];
  for (const boardName of [...names].sort()) {
    const name = pathOf(group, boardName);
    rows.push({
      group, boardName, name,
      local: await readText(path.join(group.home, name)),
      remote: onBoard.get(boardName),
      base: bases.items[group.entry.id]?.documents?.[boardName],
      rendered: bases.items[group.entry.id]?.rendered?.[boardName],
      latched: group.owner.conflict?.documents?.includes(name) === true,
      text: textOf(board),
    });
  }
  return rows;
}

function setBase(bases, row, text, rendered) {
  const item = bases.items[row.group.entry.id] ??= { documents: {}, attachments: {} };
  item.documents ??= {};
  item.documents[row.boardName] = text;
  if (rendered !== undefined) (item.rendered ??= {})[row.boardName] = rendered;
}

// What one document needs, from its four texts. `toLocal` and `toBoard` are the texts to write;
// `pushed` and `pulled` the wiki/work base after a push and after a pull (a pull leaves a local
// change pending); `rendered` the board base, unless the board is written and then read back.
function resolve(row) {
  const { local, remote, base, text: { restyle, same } } = row;
  let { rendered } = row;
  const union = UNION.has(row.name);
  if (local === undefined) return remote === undefined ? null : { restore: restyle(remote), rendered: remote };
  if (remote === undefined) return { toBoard: local, pushed: local, pulled: base };
  if (rendered === undefined) {
    // The same document on both sides, or a base kept before the board's text was (219 F-08): the
    // board's text is taken as its rendering of what AOF last pushed.
    if (same(local, remote)) return { pushed: local, pulled: local, rendered: remote, settled: base !== local || row.rendered !== remote };
    if (base === undefined) return { conflict: true };
    rendered = remote;
  }
  if (remote === rendered) {
    if (local === base) return row.rendered === rendered ? null : { pushed: local, pulled: local, rendered, settled: true };
    return { toBoard: local, pushed: local, pulled: base, rendered };
  }
  const merged = mergeDocument(restyle(rendered), local, restyle(remote), { union });
  if (merged.conflict) return { conflict: true };
  const theirs = local === base ? merged : mergeDocument(restyle(rendered), base ?? local, restyle(remote), { union });
  return {
    toLocal: merged.text !== local ? merged.text : null,
    toBoard: local !== base ? merged.text : null,
    pushed: merged.text, pulled: theirs.conflict ? merged.text : theirs.text, rendered: remote,
  };
}

// ── writing ───────────────────────────────────────────────────────────────────────────────────

async function writeLocal(row, text) {
  await writeFile(path.join(row.group.home, row.name), text, "utf8");
}

// The diagrams a document embeds, read from the item's folder. A diagram already uploaded with the
// same content is named by its upload, so it is sent once.
async function attachmentsOf(row, text, bases) {
  const known = bases.items[row.group.entry.id]?.attachments ?? {};
  const wanted = [];
  for (const [, file] of text.matchAll(DIAGRAM_LINK)) {
    if (wanted.some(entry => entry.path === file)) continue;
    const source = path.join(row.group.home, file);
    if (!inside(row.group.home, source)) continue;
    const bytes = await readFile(source).catch(() => null);
    if (bytes == null) continue;
    const contentKey = createHash("sha256").update(file).update("\0").update(bytes).digest("hex");
    wanted.push(known[file]?.contentKey === contentKey && known[file].url ? { path: file, contentKey, url: known[file].url } : { path: file, contentKey, bytes });
  }
  return wanted;
}

async function conflictOn(row, boardText, latched) {
  await writeFile(path.join(row.group.home, row.name + BOARD_SUFFIX), boardText, "utf8");
  latched.push(row);
}

function latchAll(latched) {
  const byOwner = new Map();
  for (const row of latched) byOwner.set(row.group.owner, [...byOwner.get(row.group.owner) ?? [], row.name]);
  for (const [owner, names] of byOwner) latchDocuments(owner, names);
}

// Writes one board item's changed documents, after a compare board's second read (ADR-002): a change
// found there is merged once more, and an overlap then is a conflict like any other.
async function writeGroup(board, group, rows, bases, latched) {
  if (board.guard === "compare") {
    const again = (await readBoard(board, [group], bases)).get(group.entry.id) ?? new Map();
    for (const row of [...rows]) {
      const now = again.get(row.boardName);
      if (now === row.remote) continue;
      const merged = row.remote === undefined ? { conflict: now !== row.merged, text: row.merged } : mergeDocument(row.text.restyle(row.remote), row.merged, row.text.restyle(now ?? ""), { union: UNION.has(row.name) });
      if (merged.conflict) {
        rows.splice(rows.indexOf(row), 1);
        await conflictOn(row, now ?? "", latched);
        continue;
      }
      row.merged = merged.text;
      row.remote = now;
    }
  }
  if (rows.length === 0) return { outcome: "applied", rows };
  const attachments = [];
  const documents = [];
  for (const row of rows) {
    for (const attachment of await attachmentsOf(row, row.merged, bases)) {
      if (!attachments.some(entry => entry.path === attachment.path)) attachments.push(attachment);
    }
    documents.push({ name: row.boardName, ...splitDocument(row.merged) });
  }
  let reply;
  try {
    reply = await board.writeDocuments({ items: [{ ...group.request, documents, attachments }] });
  } catch (error) {
    return { outcome: "unknown", code: error.code ?? "work-board-document-write-uncertain", rows };
  }
  const result = reply?.results?.find(entry => entry.id === group.entry.id);
  if (result?.outcome !== "applied") {
    return { outcome: result?.outcome ?? "unknown", code: result?.code ?? "work-board-document-write-uncertain", message: result?.message, rows };
  }
  const item = bases.items[group.entry.id] ??= { documents: {}, attachments: {} };
  item.attachments ??= {};
  for (const upload of result.uploads ?? []) {
    const sent = attachments.find(entry => entry.path === upload.path);
    if (sent && upload.url) item.attachments[upload.path] = { contentKey: sent.contentKey, url: upload.url };
  }
  // What the board stored, which is the board side of each base (219 F-08).
  const readback = (await readBoard(board, [group], bases)).get(group.entry.id) ?? new Map();
  return { outcome: "applied", rows, readback };
}

// ── the verbs ─────────────────────────────────────────────────────────────────────────────────

const view = row => ({ ref: row.group.ref, document: row.name });

async function pullRow(row, bases, latched, written) {
  if (row.remote === undefined || row.latched) return;
  const plan = resolve(row);
  if (plan == null) return;
  if (plan.conflict) {
    await conflictOn(row, row.remote, latched);
    return;
  }
  // A file missing from wiki/work is restored: the board is the copy (story 08 clears wiki/work).
  if (plan.restore !== undefined) {
    await mkdir(path.dirname(path.join(row.group.home, row.name)), { recursive: true });
    await writeLocal(row, plan.restore);
    written.push({ ...view(row), to: "wiki/work" });
    setBase(bases, row, plan.restore, plan.rendered);
    return;
  }
  if (plan.toLocal != null) {
    await writeLocal(row, plan.toLocal);
    written.push({ ...view(row), to: "wiki/work" });
  }
  setBase(bases, row, plan.pulled, plan.rendered);
}

async function push(context, state, save, bases, groups, latched, written, pending) {
  const { board } = context;
  for (const group of groups) {
    const rows = [];
    const settled = [];
    for (const row of await documentsOf(group, context.remote, bases, board)) {
      if (row.local === undefined || row.latched) continue;
      const plan = resolve(row);
      if (plan == null) continue;
      if (plan.conflict) {
        await conflictOn(row, row.remote, latched);
        continue;
      }
      row.plan = plan;
      if (plan.toBoard != null) {
        row.merged = plan.toBoard;
        rows.push(row);
      } else settled.push(row);
    }
    for (const row of settled) {
      if (row.plan.toLocal != null) {
        await writeLocal(row, row.plan.toLocal);
        written.push({ ...view(row), to: "wiki/work" });
      }
      setBase(bases, row, row.plan.pushed, row.plan.rendered);
    }
    const reply = await writeGroup(board, group, rows, bases, latched);
    if (reply.outcome !== "applied") {
      pending.push({ ref: group.ref, code: reply.code, ...(reply.message && { message: reply.message }), documents: reply.rows.map(row => row.name) });
      await context.links.documents.write(bases);
      continue;
    }
    for (const row of rows) {
      if (latched.includes(row)) continue;
      if (row.merged !== row.local) {
        await writeLocal(row, row.merged);
        written.push({ ...view(row), to: "wiki/work" });
      }
      written.push({ ...view(row), to: "board" });
      setBase(bases, row, row.merged, reply.readback.get(row.boardName));
    }
    await context.links.documents.write(bases);
  }
  if (latched.length) {
    latchAll(latched);
    await save();
  }
}

// Pull: the board's changes come into wiki/work. Push: wiki/work's changes go to the board, and a
// board change found on the way is brought back too, so both sides end with the merged text. A
// push first publishes the tasks of each story in scope, so a new task and a changed tick reach
// the board as its own sub-issue.
export async function syncBoardDocuments(context, { ref = null, direction, check = false }) {
  const { links } = context;
  if (check) {
    const [state, bases] = await Promise.all([links.read(), links.documents.read()]);
    const { groups, unlinked } = await plan(context, state, bases, ref);
    if (unlinked) return { ref, direction: "pull", check: true, linked: false, differences: [] };
    return { ref, direction: "pull", check: true, differences: (await compare(context, groups, bases)).differences };
  }
  return links.claim((state, save) => syncInClaim(context, state, save, { ref, direction }));
}

// A document is in sync when neither side changed since the last sync: wiki/work holds its base, and
// the board what it read back then. With no board base, the two must say the same in AOF's terms.
function inSync({ local, remote, base, rendered, text }) {
  if (local === undefined || remote === undefined) return false;
  return rendered === undefined ? text.same(local, remote) : local === base && remote === rendered;
}

// Every board-held document of the groups against the board's text, and every diagram a document
// embeds against the upload its base records, by content (story 08). `files` is what was compared.
async function compare(context, groups, bases) {
  const remote = await readBoard(context.board, groups, bases);
  const differences = [];
  const files = [];
  for (const group of groups) {
    for (const row of await documentsOf(group, remote, bases, context.board)) {
      if (!inSync(row)) differences.push(view(row));
      else files.push(path.join(group.home, row.name));
      if (row.local === undefined) continue;
      for (const attachment of await attachmentsOf(row, row.local, bases)) {
        const source = path.join(group.home, attachment.path);
        if (attachment.url == null) differences.push({ ref: group.ref, document: attachment.path });
        else if (!files.includes(source)) files.push(source);
      }
    }
  }
  return { differences, files };
}

async function syncInClaim(context, state, save, { ref, direction }) {
  const { links, board } = context;
  const bases = await links.documents.read();
  let planned = await plan(context, state, bases, ref);
  if (planned.unlinked) return { ref, direction, linked: false, written: [], conflicts: [], pending: [] };
  const tasks = [];
  if (direction === "push") {
    for (const item of planned.scope) {
      if (item.type !== "story" || state.links[planned.keys.get(item)]?.id == null) continue;
      const results = await publishTasks(context, board, state, save, item);
      tasks.push(...results.map(row => ({ ref: row.ref, id: row.id, outcome: row.outcome, ...(row.code && { code: row.code }) })));
    }
    planned = await plan(context, state, bases, ref);
  }
  const remote = await readBoard(board, planned.groups, bases);
  const latched = [];
  const written = [];
  const pending = tasks.filter(row => row.outcome !== "verified");
  if (direction === "pull") {
    for (const group of planned.groups) {
      for (const row of await documentsOf(group, remote, bases, board)) await pullRow(row, bases, latched, written);
    }
    await links.documents.write(bases);
    if (latched.length) {
      latchAll(latched);
      await save();
    }
  } else {
    await push({ ...context, remote }, state, save, bases, planned.groups, latched, written, pending);
  }
  // A document conflict latched before this sync still stops its item, and its documents were
  // left alone in both directions.
  const fresh = new Set(latched.map(row => row.group.owner));
  const stopped = [...new Set(planned.groups.map(group => group.owner))]
    .filter(owner => owner.conflict?.documents?.length && !fresh.has(owner))
    .map(owner => ({ ref: owner.ref, documents: owner.conflict.documents, resync: `aof work board resync ${owner.ref}` }));
  return {
    ref, direction, written,
    conflicts: latched.map(row => ({ ...view(row), item: row.group.owner.ref, board: `${row.name}${BOARD_SUFFIX}` })),
    pending, stopped, ...(tasks.length && { tasks }),
  };
}

// Archive on a board that holds the documents (219/ADR-007, story 08), under the journal's claim:
// a latched conflict refuses it; the drivers and their descendants are pushed; every board-held
// file must then read back identical; only then is the folder moved (`move`) and the files that read
// back deleted from where it landed. A failure before the move deletes nothing. A driver never
// published has nothing on the board, so its files move with it untouched.
export async function archiveBoardDocuments(context, { names }, move) {
  const { workspace, links } = context;
  return links.claim(async (state, save) => {
    const local = await context.file.snapshot();
    const linked = await localBoardItems(workspace.workDir, local, state.links);
    const drivers = [...linked].filter(([key, item]) => names.includes(item.documentHome) && state.links[key].id != null);
    const homes = new Set(drivers.map(([, item]) => item.documentHome));
    for (const [key, item] of linked) {
      const entry = state.links[key];
      if (entry.conflict != null && [...homes].some(home => item.documentHome === home || item.documentHome.startsWith(`${home}/`))) throw conflictError(entry);
    }
    const cleared = [];
    for (const [, driver] of drivers) {
      const pushed = await syncInClaim(context, state, save, { ref: driver.ref, direction: "push" });
      const unsettled = [...pushed.conflicts.map(row => `${row.document} (${row.ref})`), ...pushed.pending.map(row => `${row.ref} (${row.code})`)];
      if (unsettled.length) {
        const error = commandError(`${driver.ref} cannot be archived: the push left ${unsettled.join(", ")} unsettled. Nothing was deleted or moved.`, "work-board-archive-unsynced", 409);
        error.detail = { ref: driver.ref, conflicts: pushed.conflicts, pending: pushed.pending };
        throw error;
      }
      const bases = await links.documents.read();
      const { groups } = await plan(context, state, bases, driver.ref);
      const { differences, files } = await compare(context, groups, bases);
      if (differences.length) {
        const named = differences.map(row => `${row.document} ${row.ref}`).join(", ");
        const error = commandError(`${driver.ref} cannot be archived: ${named} did not read back identical from the board. Nothing was deleted or moved; run "aof work board pull ${driver.ref}" to see the board's text.`, "work-board-archive-readback", 409);
        error.detail = { ref: driver.ref, differences };
        throw error;
      }
      const from = path.resolve(workspace.workDir, driver.documentHome);
      cleared.push(...files.map(file => ({ name: driver.documentHome, rel: path.relative(from, file) })));
    }
    const result = await move();
    // The folders the move landed, as archive names them; not an item's archived flag (FF-12706).
    const { archived: landed = [] } = result;
    for (const { name, rel } of cleared) {
      const moved = landed.find(entry => entry.name === name);
      if (moved) await rm(path.join(moved.to, rel), { force: true });
    }
    return { ...result, cleared: cleared.map(({ name, rel }) => `${name}/${rel.replaceAll("\\", "/")}`) };
  });
}

// The operator settled a document conflict in wiki/work: their text is pushed as it stands, each
// `<file>.board` is removed, and the latch clears. A tracked-value conflict latched beside it is
// left for the tracked resync (`pendingTracked`).
export async function resyncBoardDocuments(context, { ref }) {
  const { workspace, board, links } = context;
  return links.claim(async (state, save) => {
    const bases = await links.documents.read();
    const local = await context.file.snapshot();
    const linked = await localBoardItems(workspace.workDir, local, state.links);
    const found = [...linked].find(([, item]) => normalizedRef(item.ref) === normalizedRef(ref));
    const entry = found && state.links[found[0]];
    const names = entry?.conflict?.documents ?? [];
    if (!found || names.length === 0) return { ref, resynced: false, reason: "no-document-conflict" };
    const groups = await unitsOf(workspace, state, bases, found[1], found[0]);
    for (const group of groups) {
      const rows = (await documentsOf(group, new Map(), bases, board)).filter(row => names.includes(row.name) && row.local !== undefined);
      if (rows.length === 0) continue;
      for (const row of rows) row.merged = row.local;
      const reply = await writeGroup({ ...board, guard: "provider" }, group, rows, bases, []);
      if (reply.outcome !== "applied") {
        throw commandError(`The board did not take ${rows.map(row => row.name).join(", ")} for ${ref} (${reply.code}). Retry the resync.`, reply.code ?? "work-board-document-write-uncertain", 409);
      }
      for (const row of rows) {
        setBase(bases, row, row.local, reply.readback.get(row.boardName));
        await rm(path.join(group.home, row.name + BOARD_SUFFIX), { force: true });
      }
    }
    await links.documents.write(bases);
    const tracked = entry.conflict.tracked !== false;
    if (tracked) delete entry.conflict.documents;
    else entry.conflict = null;
    await save();
    return { ref, id: entry.id, resynced: true, documents: names, pendingTracked: tracked };
  });
}
