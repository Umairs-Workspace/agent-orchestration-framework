import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { readdir, readFile, realpath } from "node:fs/promises";
import picomatch from "picomatch";
import { commandError } from "@aof/contracts/error";
import { asList } from "../dependencies.mjs";
import { isLiveStreamRow } from "../discovery.mjs";
import { RECORD_DOC_BY_TYPE } from "../identity.mjs";
import { parseFeature } from "../feature-parse.mjs";
import { guardSpecClose, statusMoveRefusal } from "../records.mjs";
import { inside, itemBoardKey, localBoardItems } from "./board-links.mjs";
import { classifyObserved, conflictError, recordWriteWindow } from "./board-conflicts.mjs";

const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const sortIds = ids => [...(ids ?? [])].sort((a, b) => String(a).localeCompare(String(b)));

function resultOf(entry, outcome, code) {
  return { ref: entry.ref, id: entry.id ?? null, outcome, ...(code && { code }) };
}

export function matchesTracked(actual, desired) {
  if (!actual || actual.id == null || actual.revision == null || actual.fault || desired == null) return false;
  return Object.entries(desired).every(([key, value]) => {
    if (key === "dependsIds") return equal(sortIds(actual[key]), sortIds(value));
    if (key === "parentId") return (actual[key] ?? null) === value;
    return actual[key] === value;
  });
}

export function normalizedRef(ref) {
  return /^\d+(?:\/\d+)*$/.test(ref) ? ref.split("/").map(Number).join("/") : ref;
}

function lookupRef(links, ref) {
  return Object.values(links).find(entry => entry.id != null && normalizedRef(entry.ref) === normalizedRef(ref));
}

// A story's `depends:` may name a sibling by its bare number.
export function dependencyRefsOf(item, metadata) {
  return asList(metadata?.depends).map(dep => {
    const ref = String(dep);
    return item.parent != null && !ref.includes("/") ? `${item.parent}/${ref}` : ref;
  });
}

// `dependencies: "omit"` is placement's: a move can leave a sibling's `depends:` naming a ref
// nothing holds any more (file mode keeps it as written), and the board then carries only the
// relations it can name. Publication stays strict, so a dependency is linked before its dependent.
// `leftOff` names the dependencies a stream publication left off because the board cannot carry
// them (219/ADR-005). The link entry records them, so every later write leaves them off too.
export async function desiredBoardValues(item, local, links, { dependencies = "require", leftOff = [] } = {}) {
  const record = await local.read(item.ref, { documentHome: item.documentHome });
  if (record?.fault) throw commandError(`The local document for ${item.ref} is unusable.`, "work-board-document-unusable", 409);
  const meta = record?.metadata ?? {};
  const dependencyRefs = dependencyRefsOf(item, meta);
  const parent = item.parent == null ? null : lookupRef(links, item.parent);
  if (item.parent != null && !parent) throw commandError(`Publish parent ${item.parent} before ${item.ref}.`, "work-board-parent-unpublished", 409);
  const dependsIds = dependencyRefs.flatMap(ref => {
    if (leftOff.some(off => normalizedRef(off) === normalizedRef(ref))) return [];
    const dependency = lookupRef(links, ref);
    if (dependency) return [dependency.id];
    if (dependencies === "omit") return [];
    throw commandError(`Publish dependency ${ref} before ${item.ref}.`, "work-board-dependency-unpublished", 409);
  });
  return {
    type: item.type, ref: item.ref, title: meta.title ?? item.slug, status: meta.status ?? "not-started",
    rank: item.number == null ? null : Number(item.number),
    membership: item.number == null ? "backlog" : "active",
    parentId: parent?.id ?? null,
    dependsIds: sortIds(dependsIds),
  };
}

async function readEntry(board, entry) {
  const request = entry.id == null ? { keys: [entry.key] } : { ids: [entry.id] };
  const read = await board.readItems(request);
  if (read.authoritative === false || read.fault) throw commandError("Board readback is unavailable.", "work-board-readback", 409);
  const candidates = read.items.filter(item => entry.id == null ? item.key === entry.key : item.id === entry.id);
  if (candidates.length > 1) throw commandError(`Multiple board items claim ${entry.ref}.`, "work-board-key-duplicate", 409);
  return candidates[0];
}

function acknowledge(entry, record, desired) {
  entry.id = record.id;
  entry.revision = record.revision;
  entry.acknowledged = desired;
  entry.pending = null;
  return resultOf(entry, "verified");
}

// The board moved under a linked item: a provider refused a guarded write, or a compare board's
// read found a revision other than the acknowledged one. Classify what moved it before anything
// else is attempted: a change AOF does not track is acknowledged and the write retried once under
// the new revision; any other change latches the conflict. `observed` undefined: the read could
// not answer, so nothing is classified.
async function boardMoved(board, entry, desired, save, options, observed, code) {
  if (observed !== undefined && classifyObserved(entry, observed)) {
    entry.pending = null;
    await save();
    if (entry.conflict != null) return resultOf(entry, "pending", "work-board-conflict");
    if (!options.retried) return reconcileBoardItem(board, entry, desired, save, { ...options, retried: true });
  }
  return resultOf(entry, "pending", code);
}

const readMoved = (board, entry) => readEntry(board, entry).then(item => item ?? null, () => undefined);

export async function reconcileBoardItem(board, entry, desired, save, { verifyExisting = false, retried = false } = {}) {
  if (entry.conflict != null) return resultOf(entry, "pending", "work-board-conflict");
  if (entry.pending && !equal(entry.pending.desired, desired)) {
    return resultOf(entry, "pending", "work-board-other-intent");
  }

  const alreadyAcknowledged = entry.id != null && equal(entry.acknowledged, desired);
  if (entry.pending || entry.id == null || (verifyExisting && alreadyAcknowledged)) {
    const observed = await readEntry(board, entry).catch(() => null);
    if (matchesTracked(observed, desired)) {
      const result = acknowledge(entry, observed, desired);
      await save();
      return result;
    }
    // A create whose reply was lost, found by AOF's own key but not yet as intended: a board whose
    // create ignores a value and sets it by a later update was interrupted between the two (219,
    // A2). The item was never acknowledged, so no one else's change is at stake: adopt it and
    // apply the same intent to it again, as an update.
    if (observed && entry.id == null && entry.pending?.uncertain) {
      entry.id = observed.id;
      entry.revision = observed.revision;
      await save();
    } else if (observed && entry.pending?.uncertain && entry.acknowledged && observed.revision != null) {
      // An update whose outcome was lost and which did not land (219 F-12): at the acknowledged
      // revision nothing has moved, so the same intent is written again; past it, the board moved,
      // and the move is classified like any other, so a teammate's change stops the item for resync.
      if (observed.revision !== entry.revision) {
        return boardMoved(board, entry, desired, save, { verifyExisting, retried }, observed, "work-board-values-unverified");
      }
    } else if (observed === null || entry.pending?.uncertain || (observed && entry.id == null) || (verifyExisting && alreadyAcknowledged)) {
      return resultOf(entry, "pending", observed ? "work-board-values-unverified" : "work-board-readback-pending");
    }
  }
  if (alreadyAcknowledged) {
    return resultOf(entry, "verified");
  }

  // A compare board cannot refuse a stale write, so AOF reads the linked item first, inside the
  // claim this write already holds, and the write then carries no expected revision (219/ADR-002).
  const compare = board.guard === "compare";
  let read = null;
  if (compare && entry.id != null && entry.acknowledged) {
    const observed = await readMoved(board, entry);
    if (observed === undefined) return resultOf(entry, "pending", "work-board-readback-pending");
    if (observed === null || observed.revision !== entry.revision) {
      return boardMoved(board, entry, desired, save, { verifyExisting, retried }, observed, "work-board-refused");
    }
    read = observed.revision;
  }

  const key = entry.pending?.operationKey ?? (entry.id == null ? entry.key : randomUUID());
  entry.desired = desired;
  entry.pending = { desired, operationKey: key, uncertain: true };
  await save();
  let reply;
  try {
    reply = await board.applyChanges({ changes: [{
      ...desired, key, correlationKey: entry.key,
      ...(entry.id != null && { id: entry.id, ...(!compare && { expectedRevision: entry.revision }) }),
    }] });
  } catch {
    reply = { writeCode: "work-board-write-uncertain" };
  }
  const write = reply?.results?.find(candidate => candidate.key === key);
  if (write?.outcome === "refused") {
    entry.pending.uncertain = false;
    await save();
    if (entry.id != null && entry.acknowledged) {
      return boardMoved(board, entry, desired, save, { verifyExisting, retried }, await readMoved(board, entry), write.code ?? "work-board-refused");
    }
    return resultOf(entry, "pending", write.code ?? "work-board-refused");
  }
  if (write?.outcome === "applied" && write.id != null) {
    entry.id = write.id;
    await save();
  }
  const observed = await readEntry(board, entry).catch(() => null);
  if (!matchesTracked(observed, desired)) {
    const pending = resultOf(entry, "pending", observed ? "work-board-values-unverified" : "work-board-readback-pending");
    return reply?.writeCode == null ? pending : { ...pending, writeCode: reply.writeCode };
  }
  const result = acknowledge(entry, observed, desired);
  if (read != null) recordWriteWindow(entry, read, observed.revision);
  await save();
  return result;
}

// 219/ADR-007: under `documents: board` each task is a tracked child of its story, ref
// `<story ref>/<NN>` from the file's number, titled by its `Feature:` line, and `done` once its line
// in the story's `## Tasks` is ticked. A task has no folder, so its board key is derived from its
// story's and its number, and a lost create is found by it as any item's is. Its link lives in the
// journal like any item's, and the snapshot never lists it as a stream item.
const TASK_FILE = /^(\d+)_[^/\\]*\.feature$/u;

export function taskKey(storyKey, ordinal) {
  const hex = createHash("sha256").update(`${storyKey}/task/${Number(ordinal)}`).digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-${(8 | (Number.parseInt(hex[16], 16) & 3)).toString(16)}${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

export async function storyTasks(workDir, story) {
  if (story.type !== "story" || !story.documentHome) return [];
  const home = path.resolve(workDir, story.documentHome);
  let names;
  try {
    names = (await readdir(path.join(home, "tasks"))).filter(name => TASK_FILE.test(name)).sort();
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
  const record = await readFile(path.join(home, RECORD_DOC_BY_TYPE.story), "utf8").catch(() => "");
  // A task line names its file as a link, `[…](tasks/NN_x.feature)`, or as the STORY template writes
  // it, a code span `` `tasks/NN_x.feature` `` (219 F-09).
  const ticked = new Set([...record.matchAll(/^\s*[-*] \[[xX]\] .*?(?:\(|`)tasks\/([^)`\s]+\.feature)[)`]/gmu)].map(match => match[1]));
  return Promise.all(names.map(async name => {
    const text = await readFile(path.join(home, "tasks", name), "utf8");
    return {
      name, file: `tasks/${name}`, ordinal: TASK_FILE.exec(name)[1],
      title: parseFeature(text).feature ?? name.replace(/\.feature$/u, ""),
      done: ticked.has(name),
    };
  }));
}

function taskValues(story, task, storyEntry) {
  return {
    type: "task", ref: `${story.ref}/${task.ordinal}`, title: task.title, status: task.done ? "done" : "not-started",
    rank: Number(task.ordinal), membership: story.number == null ? "backlog" : "active",
    parentId: storyEntry.id, dependsIds: [],
  };
}

// The values a linked task entry should hold now, for a resync: its story and its file as they stand.
export async function taskDesiredValues(workDir, local, links, entry) {
  const linked = await localBoardItems(workDir, local, links);
  const story = linked.get(entry.story);
  const task = story && (await storyTasks(workDir, story)).find(row => row.file === entry.task);
  if (!task || links[entry.story]?.id == null) throw commandError(`No work item matches ${entry.ref}.`, "ref-not-found", 404);
  return taskValues(story, task, links[entry.story]);
}

// Publishes or updates each task of a linked story, in file order, stopping at the first it cannot
// verify. `verifyExisting` re-reads an acknowledged task, as publication does every item.
export async function publishTasks({ workspace }, board, state, save, story, { verifyExisting = false } = {}) {
  const storyKey = await itemBoardKey(workspace.workDir, story.documentHome);
  const storyEntry = storyKey == null ? null : state.links[storyKey];
  if (storyEntry?.id == null) return [];
  const results = [];
  for (const task of await storyTasks(workspace.workDir, story)) {
    const key = taskKey(storyKey, task.ordinal);
    const entry = state.links[key] ??= { key };
    Object.assign(entry, { ref: `${story.ref}/${task.ordinal}`, documentHome: story.documentHome, task: task.file, story: storyKey });
    await save();
    const outcome = entry.conflict != null ? resultOf(entry, "pending", "work-board-conflict")
      : await reconcileBoardItem(board, entry, taskValues(story, task, storyEntry), save, { verifyExisting });
    results.push({ ...outcome, type: "task" });
    if (outcome.outcome !== "verified") break;
  }
  return results;
}

async function artifacts(home, matcher, folder = home) {
  const candidates = [];
  for (const entry of await readdir(folder, { withFileTypes: true })) {
    const file = path.join(folder, entry.name);
    if (entry.isDirectory()) {
      candidates.push(...await artifacts(home, matcher, file));
      continue;
    }
    const relative = path.relative(home, file).replaceAll("\\", "/");
    if (!matcher(relative) || (!entry.isFile() && !entry.isSymbolicLink())) continue;
    const real = await realpath(file).catch(() => null);
    if (real && inside(home, real)) candidates.push({ relative, file: real });
  }
  return candidates;
}

async function copyArtifacts(board, entry, workDir, save) {
  const patterns = board.definition.capabilities?.attachments?.paths;
  if (!board.copyAttachment || !patterns?.length) return true;
  const home = await realpath(path.resolve(workDir, entry.documentHome));
  if (!inside(await realpath(workDir), home)) throw commandError("The artifact home is outside the work directory.", "work-board-home-invalid", 409);
  entry.attachments ??= {};
  for (const { relative, file } of await artifacts(home, picomatch(patterns))) {
    const bytes = await readFile(file);
    const contentKey = createHash("sha256").update(relative).update("\0").update(bytes).digest("hex");
    if (entry.attachments[contentKey]?.url) continue;
    entry.attachments[contentKey] = { path: relative };
    await save();
    const result = await board.copyAttachment({ id: entry.id, expectedRevision: entry.revision, name: path.basename(relative), bytes, contentKey });
    if (result?.outcome !== "applied" || !result.url || result.revision == null) return false;
    entry.revision = result.revision;
    entry.attachments[contentKey].url = result.url;
    await save();
  }
  return true;
}

export async function publishRefined({ workspace, board, file, links }, { ref, descendants = false }) {
  return links.claim(async (state, save) => {
    const local = await file.snapshot();
    const roots = local.items.filter(item => normalizedRef(item.ref) === normalizedRef(ref) && isLiveStreamRow(item));
    if (roots.length > 1) throw commandError(`Multiple local drafts match ${ref}.`, "work-board-draft-ambiguous", 409);
    const [root] = roots;
    if (!root) throw commandError(`No numbered local draft matches ${ref}.`, "work-board-draft-not-found", 404);
    const candidates = descendants ? [root, ...local.items.filter(item => item.parent === root.ref)] : [root];
    const results = [];
    let done = 0;
    for (const item of candidates) {
      const key = await itemBoardKey(workspace.workDir, item.documentHome, { create: true });
      const entry = state.links[key] ??= { key };
      Object.assign(entry, { ref: item.ref, documentHome: item.documentHome });
      await save();
      if (entry.conflict != null) {
        results.push(resultOf(entry, "pending", "work-board-conflict"));
        break;
      }
      const desired = await desiredBoardValues(item, local, state.links, { leftOff: entry.leftOff });
      const outcome = await reconcileBoardItem(board, entry, desired, save, { verifyExisting: true });
      if (outcome.outcome === "verified" && !await copyArtifacts(board, entry, workspace.workDir, save)) {
        results.push(resultOf(entry, "pending", "work-board-attachment-unverified"));
      } else {
        results.push(outcome);
      }
      if (results.at(-1).outcome !== "verified") break;
      if (board.documents === "board") {
        results.push(...await publishTasks({ workspace }, board, state, save, item, { verifyExisting: true }));
        if (results.at(-1).outcome !== "verified") break;
      }
      done++;
    }
    return { ref, published: done === candidates.length && results.every(row => row.outcome === "verified"), results };
  });
}

export async function mutateBoardLifecycle({ workspace, board, file, links }, request) {
  return links.claim(async (state, save) => {
    const local = await file.snapshot();
    const item = local.items.find(row => row.ref === request.ref && (request.documentHome == null || request.documentHome === row.documentHome));
    const key = await itemBoardKey(workspace.workDir, item?.documentHome);
    const entry = key == null ? null : state.links[key];
    if (!entry || entry.id == null) return file.mutate(request);
    if (entry.conflict != null) throw conflictError(entry);
    const { toStatus, expectFrom } = request;
    const record = await local.read(item.ref, { documentHome: item.documentHome });
    if (record?.fault) throw commandError(`The local document for ${item.ref} is unusable.`, "record-doc-unusable", 422);
    const from = record?.metadata?.status;
    // The file store's own refusal, so a refused move reads the same in either store (209/05).
    const refusal = statusMoveRefusal(item, from, toStatus, { operation: request.operation, expectFrom });
    if (refusal != null) throw refusal;
    await guardSpecClose(item, toStatus, record.metadata, request.specClose);
    const desired = { ...entry.acknowledged, status: toStatus };
    const outcome = await reconcileBoardItem(board, entry, desired, save);
    if (outcome.code === "work-board-conflict") throw conflictError(entry);
    if (outcome.outcome !== "verified") {
      throw commandError(`Board update pending for ${item.ref} (board ID ${entry.id}). Retry the same status change.`, outcome.code, 409);
    }
    return file.mutate(request);
  });
}
