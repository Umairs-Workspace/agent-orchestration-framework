import path from "node:path";

// Inert composition: the dispatch lane's path policy stays supplied by the application.
export function createAcceptorObservations({ dispatchWorktreeSlug, isUnderMeshDispatchWorktreesRoot, meshDispatchWorktreesRoot }) {
  for (const [name, service] of Object.entries({ dispatchWorktreeSlug, isUnderMeshDispatchWorktreesRoot, meshDispatchWorktreesRoot })) {
    if (typeof service !== "function") throw new TypeError(`createAcceptorObservations: ${name} is required`);
  }

// DISPATCH-WORKTREE FOLDING — the one part of the observation census that survives 228/04.
//
// The census itself (the sweeps, `countPopulation`, `observationCensus`, `readObservationCensus`
// and the findings that named what it filtered) was the acceptor command's input, and went with
// `work:acceptor`. This is what remains, because the Discord bot still resolves a mesh member's
// project root to the workspace it belongs to: a worktree the framework creates to dispatch an item
// registers its own root, so work done inside it would otherwise read as a DIFFERENT workspace.

// The framework's dispatch-worktree slug PREFIX, derived rather than typed: the lane's own
// slug function applied to a probe ref returns `<prefix><probe>`, so what remains when the
// probe is removed IS the prefix. A rename in `mesh-worktree.mjs` moves this with it.
const SLUG_PROBE = "probe";
const DISPATCH_SLUG_PREFIX = dispatchWorktreeSlug(SLUG_PROBE).slice(0, -SLUG_PROBE.length);

// foldDispatchWorktree(candidate) — a worktree the framework created to dispatch an item is
// NOT a workspace; it is work done inside its parent. Returns the workspace the path belongs
// to, plus the worktrees it was folded out of.
//
// The parent is FOUND rather than parsed: each ancestor is offered to the dispatch lane's own
// predicate, and the ancestor that answers "yes, this path is under my dispatch root" is the
// parent workspace. Nothing here spells the directory name, so the convention has one home.
// The loop repeats, so a dispatch worktree materialised inside another one folds all the way
// home rather than half-way.
function foldDispatchWorktree(candidate) {
  if (typeof candidate !== "string" || candidate.length === 0) return { workspace: null, folded: false, worktrees: Object.freeze([]) };
  let workspace = path.resolve(candidate);
  const worktrees = [];
  for (;;) {
    const parent = dispatchParentOf(workspace);
    if (parent == null) break;
    const slug = path.relative(meshDispatchWorktreesRoot(parent), workspace).split(path.sep)[0];
    worktrees.push(Object.freeze({
      slug,
      path: path.join(meshDispatchWorktreesRoot(parent), slug),
      parent,
      // Did the dispatch lane MINT this directory, or is it a stray under the lane's root? It
      // folds either way — it is not a workspace in either case — and `minted` says which.
      minted: typeof slug === "string" && slug.startsWith(DISPATCH_SLUG_PREFIX),
    }));
    workspace = parent;
  }
  return { workspace, folded: worktrees.length > 0, worktrees: Object.freeze(worktrees) };
}

function dispatchParentOf(candidate) {
  let directory = path.resolve(candidate);
  for (;;) {
    const parent = path.dirname(directory);
    if (parent === directory) return null;
    if (isUnderMeshDispatchWorktreesRoot(parent, candidate)) return parent;
    directory = parent;
  }
}

  return { foldDispatchWorktree };
}
