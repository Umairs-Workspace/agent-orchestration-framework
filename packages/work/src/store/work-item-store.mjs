import { commandError } from "@aof/contracts/error";
import path from "node:path";
import { createFileWorkItemStore } from "./file-store.mjs";

// A work tree's FILES, watched whichever provider holds its items: run records live on disk either way.
export { observeFiles as observeWorkTree } from "./file-store.mjs";

const stores = new WeakMap();

// Workspace identity scopes the provider. A test or embedding application can
// supply a store without constructing a tracking directory.
export function resolveWorkItemStore(workspace) {
  if (workspace.workItemStore != null) return workspace.workItemStore;
  return workspaceStore(workspace);
}

export function bindWorkItemStore(workspace) {
  Object.defineProperty(workspace, "workItemStore", { get: () => workspaceStore(workspace) });
  return workspace;
}

// Compatibility for existing query rules and repository-document readers. Only
// this edge turns the store's optional document home into the legacy dir field.
// A bare work directory is retained for older package callers; production passes
// its workspace so an injected or configured store is never lost.
export async function readWorkItemView(workspaceOrDir, options) {
  const workspace = typeof workspaceOrDir === "string" ? { workDir: workspaceOrDir } : workspaceOrDir;
  const snapshot = await resolveWorkItemStore(workspace).snapshot(options);
  const homes = new WeakMap();
  const items = snapshot.items.map(({ documentHome, ...identity }) => {
    const dir = documentHome == null ? null : path.resolve(workspace.workDir, documentHome);
    const item = {
      number: identity.number, type: identity.type, slug: identity.slug,
      name: dir == null ? null : path.basename(dir), dir,
      ref: identity.ref, parent: identity.parent,
      ...(identity.backlog !== undefined ? { backlog: identity.backlog } : {}),
      ...(identity.archived === true ? { archived: true } : {}),
    };
    homes.set(item, documentHome);
    return item;
  });
  const record = (item, options = {}) => snapshot.read(item.ref, {
    ...options,
    documentHome: homes.get(item) ?? (item.dir == null ? undefined : path.relative(workspace.workDir, item.dir).replaceAll("\\", "/")),
  });
  return { items, snapshot, record, frontmatter: async item => (await record(item))?.metadata ?? {} };
}

function boardManifest(workspace) {
  const selection = workspace.config?.work?.store;
  if (selection === undefined || selection === "files") return null;
  if (selection && Object.keys(selection).length === 1 && typeof selection.manifest === "string" && selection.manifest.trim() !== "") {
    return selection.manifest;
  }
  throw commandError(`Unsupported work.store ${JSON.stringify(selection)}. Use files or a board manifest selection.`, "work-store-unsupported", 400);
}

// Which nodes may reach the workspace's board: `none` when it keeps its tracking in files, else
// the definition's `access` (`any`, or `control` when only control nodes hold its credentials,
// 219/ADR-001). The definition is validated, and its adapter is never imported.
export async function boardAccess(workspace) {
  const manifest = boardManifest(workspace);
  if (manifest == null) return "none";
  const { readBoardAccess } = await import("./board-store.mjs");
  return readBoardAccess(workspace, manifest);
}

// Where the workspace's item documents live: `repository` unless its board definition declares
// `documents: board` (219/ADR-007). The definition is validated, and its adapter is never imported.
export async function boardDocuments(workspace) {
  const manifest = boardManifest(workspace);
  if (manifest == null) return "repository";
  const { readBoardDefinition } = await import("./board-definition.mjs");
  return (await readBoardDefinition(workspace, manifest)).definition.documents ?? "repository";
}

function lazyBoardStore(workspace, manifest) {
  let selected;
  const load = () => selected ??= import("./board-store.mjs")
    .then(({ createBoardWorkItemStore }) => createBoardWorkItemStore(workspace, manifest));
  const operations = ["snapshot", "changeToken", "readItems", "readChanges", "applyChanges", "boardCapabilities", "boardConflicts", "pollChanges", "resync", "syncDocuments", "mutate"];
  const store = Object.fromEntries(operations.map(operation =>
    [operation, async (...args) => (await load())[operation](...args)]));
  // Observation is synchronous at the launcher's door, so the handle forwards a dispose that
  // settles once the selected store has armed its own.
  // A worker arms nothing for a board only control nodes may reach (219/04).
  store.observe = options => {
    const permitted = options?.nodeRole === "worker" ? boardAccess(workspace).then(access => access !== "control") : Promise.resolve(true);
    const handle = permitted.then(arm => arm ? load().then(selected => selected.observe(options)) : null).catch(error => {
      options?.reportDegrade?.("work-store-observation-unavailable", error);
      return null;
    });
    return { dispose: () => handle.then(armed => armed?.dispose()) };
  };
  return store;
}

function workspaceStore(workspace) {
  let store = stores.get(workspace);
  if (store == null) {
    const manifest = boardManifest(workspace);
    store = manifest == null ? createFileWorkItemStore(workspace.workDir) : lazyBoardStore(workspace, manifest);
    stores.set(workspace, store);
  }
  return store;
}

// The launcher retains workspace observations without knowing their mechanism.
// Tokens remain authoritative for polling providers that need no observation handle.
export function createWorkItemObservations(options = {}) {
  const entries = new Map();
  let closed = false;
  const keyOf = workspace => path.resolve(typeof workspace === "string" ? workspace : workspace.workDir);
  const dispose = entry => {
    const close = () => {
      if (entry.disposed) return;
      entry.disposed = true;
      return entry.handle?.dispose?.();
    };
    try {
      return Promise.resolve(entry.pending ? entry.pending.then(close) : close())
        .catch(error => options.reportDegrade?.("work-store-observation-dispose", error));
    } catch (error) { options.reportDegrade?.("work-store-observation-dispose", error); }
  };
  return {
    async arm(workspaces) {
      for (const workspace of workspaces) {
        if (closed) break;
        const key = keyOf(workspace);
        if (entries.has(key)) continue;
        const entry = { handle: null, pending: null, disposed: false };
        entries.set(key, entry);
        try {
          entry.pending = Promise.resolve(resolveWorkItemStore(workspace).observe?.(options))
            .then(handle => { entry.handle = handle; });
          await entry.pending;
        } catch (error) { options.reportDegrade?.("work-store-observation-unavailable", error, { path: key }); }
        finally { entry.pending = null; }
        if (entries.get(key) !== entry) await dispose(entry);
      }
    },
    // settled(workspaces) — whether every one is observed and none has moved since it was last read. A
    // provider whose observation cannot say so (a polled board) is never settled.
    settled(workspaces) {
      return [...workspaces].every(workspace => entries.get(keyOf(workspace))?.handle?.settled?.() === true);
    },
    // The observation held for one workspace, or null.
    observation: workspace => entries.get(keyOf(workspace))?.handle ?? null,
    retain(workspaces) {
      const keep = new Set([...workspaces].map(keyOf));
      const pending = [];
      for (const [key, entry] of entries) {
        if (keep.has(key)) continue;
        entries.delete(key);
        pending.push(dispose(entry));
      }
      return Promise.all(pending);
    },
    close() {
      closed = true;
      const pending = [...entries.values()].map(dispose);
      entries.clear();
      return Promise.all(pending);
    },
  };
}
