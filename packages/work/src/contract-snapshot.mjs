import { readdir } from "node:fs/promises";
import path from "node:path";
import { commandError } from "@aof/contracts/error";

// THE CONTRACT SNAPSHOT (228/ADR-001 §1) — the base the ratchet measures a build against.
//
// WHY IT EXISTS. The ratchet's one base used to be "the first first-parent commit whose record reads
// `in-progress`", and no recent story has one: the loop commits nothing between phases, and a build
// branch is merged. The base has to be CAPTURED when the build starts, not searched for afterwards.
// So a story's first run after its tasks exist pins the working tree as it stands, as a commit object
// whose parent is HEAD, under `refs/aof/ratchet/<item-ref-slug>`.
//
// THE OPERATOR'S INDEX IS NEVER TOUCHED, AND THE TREE HAS ONE PRODUCER. The tree is the working tree's
// content key (`treeKey`, `packages/work/src/testing/record.mjs`, FF-19004): built in a throwaway index from
// a copy of the operator's, then `add -A` records what the working tree adds, edits or removes — a tracked
// file that is also ignored keeps its WORKING-TREE content, as any tracked file does. Ignored untracked files
// stay out. A second recipe here would be a second producer of the same key (190/ADR-001 §2).
//
// THE GIT PORT AND THE KEY ARE INJECTED (`execFileAsync` and `treeKey`, supplied by core's composition, as
// the ratchet command's port is). This module owns the commit, the ref and its name, and holds no process of
// its own.
export const SNAPSHOT_NAMESPACE = "refs/aof/ratchet";

// `228/00` → `refs/aof/ratchet/228-00`. Item refs are digits and slashes; every other character, the dot
// included (so `..` and a `.lock` suffix cannot form), is spelled `-`.
export function snapshotRefName(itemRef) {
  const slug = String(itemRef ?? "").trim().replace(/[^A-Za-z0-9_]+/gu, "-").replace(/^-+|-+$/gu, "");
  if (slug === "") throw new TypeError("A contract snapshot needs an item ref.");
  return `${SNAPSHOT_NAMESPACE}/${slug}`;
}

const NOT_A_CHECKOUT = "not-a-git-checkout";
export const GIT_UNAVAILABLE = "ratchet-git-unavailable";
const NO_HEAD = "no-head-commit";
const GIT_TIMEOUT_MS = 30_000;

async function taskFeatures(dir) {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch (error) {
    if (error?.code === "ENOENT" || error?.code === "ENOTDIR") return 0;
    throw error;
  }
  let count = 0;
  for (const entry of entries) {
    if (entry.isDirectory()) count += await taskFeatures(path.join(dir, entry.name));
    else if (entry.isFile() && entry.name.endsWith(".feature")) count += 1;
  }
  return count;
}

// THE ONE READ OF A STORY'S SNAPSHOT: the commit its ref names, or null when there is none. The port is
// whatever `gitOutput(projectRoot, args)` the caller already holds (the ratchet command's, or this module's
// own), so the recipe is written once. `rev-parse --verify --quiet` exits non-zero for an absent ref, which is
// the answer "none yet", returned as null for the caller to branch on.
export async function readSnapshotCommit(gitOutput, projectRoot, itemRef) {
  if (typeof itemRef !== "string" || itemRef.trim() === "") return null;
  try {
    const commit = (await gitOutput(projectRoot, ["rev-parse", "--verify", "--quiet", `${snapshotRefName(itemRef)}^{commit}`])).trim();
    return commit === "" ? null : commit;
  } catch {
    return null;
  }
}

export function createContractSnapshot({ execFileAsync, treeKey, env = {} }) {
  if (typeof treeKey !== "function") throw new TypeError("createContractSnapshot: treeKey is required");
  async function git(projectRoot, args, extraEnv = null) {
    const { stdout } = await execFileAsync("git", args, {
      cwd: projectRoot,
      encoding: "utf8",
      timeout: GIT_TIMEOUT_MS,
      windowsHide: true,
      ...(extraEnv == null ? {} : { env: { ...env, ...extraEnv } }),
    });
    return stdout;
  }

  const read = (projectRoot, itemRef) => readSnapshotCommit(git, projectRoot, itemRef);

  async function identityArgs(projectRoot) {
    const configured = async (key) => {
      try {
        return (await git(projectRoot, ["config", "--get", key])).trim() !== "";
      } catch {
        return false;
      }
    };
    return [
      ...(await configured("user.name") ? [] : ["-c", "user.name=aof"]),
      ...(await configured("user.email") ? [] : ["-c", "user.email=aof@localhost"]),
    ];
  }

  // Is `projectRoot` inside a git work tree at all? A project with no repository has no history to measure a
  // contract against, which is a different fact from a repository whose story has no resolvable base. ONLY
  // git's own "not a git repository" answers false: any other failure (git missing from PATH, dubious
  // ownership, a timeout, an unreadable directory) is not an answer about the project, so it is refused with
  // its own code and git's text rather than read as "no repository" and admitted.
  async function inCheckout(projectRoot) {
    try {
      return (await git(projectRoot, ["rev-parse", "--is-inside-work-tree"])).trim() === "true";
    } catch (error) {
      if (/not a git repository/iu.test(String(error?.stderr ?? ""))) return false;
      const text = String(error?.stderr ?? "").trim() || String(error?.message ?? error);
      throw commandError(`Git could not be asked about ${projectRoot}, so the contract ratchet cannot run: ${text}`, GIT_UNAVAILABLE, 409);
    }
  }

  // HEAD's commit, or null for a repository whose branch has no commit yet (`rev-parse --verify --quiet` exits 1,
  // silently, for exactly that). No history means no base can exist, which is an answer about the project; any
  // other failure is not, and is refused as `ratchet-git-unavailable` like every other broken git.
  async function headCommit(projectRoot) {
    try {
      return (await git(projectRoot, ["rev-parse", "--verify", "--quiet", "HEAD^{commit}"])).trim() || null;
    } catch (error) {
      if (error?.code === 1 && String(error?.stderr ?? "").trim() === "") return null;
      const text = String(error?.stderr ?? "").trim() || String(error?.message ?? error);
      throw commandError(`Git could not be asked about ${projectRoot}, so the contract ratchet cannot run: ${text}`, GIT_UNAVAILABLE, 409);
    }
  }

  // Take the snapshot once: never over an existing one, and only when the story holds a task feature.
  async function take({ projectRoot, ref, itemDir }) {
    const name = snapshotRefName(ref);
    if (await taskFeatures(path.join(itemDir, "tasks")) === 0) return { skipped: true, reason: "no-task-features" };
    if (!await inCheckout(projectRoot)) return { skipped: true, reason: NOT_A_CHECKOUT };
    const existing = await read(projectRoot, ref);
    if (existing != null) return { skipped: true, reason: "already-pinned", commit: existing };
    const head = await headCommit(projectRoot);
    if (head == null) return { skipped: true, reason: NO_HEAD };

    const keyed = await treeKey({ projectRoot });
    if (keyed?.ok !== true) {
      throw commandError(`Git could not build the working tree of ${projectRoot}, so the contract snapshot cannot be taken: ${keyed?.reason ?? "no key"}`, GIT_UNAVAILABLE, 409);
    }
    const tree = keyed.key;
    const commit = (await git(projectRoot, [
      ...await identityArgs(projectRoot), "commit-tree", tree, "-p", head, "-m", `aof ratchet base for ${ref}`,
    ])).trim();
    // The empty old value means "must not exist": a racing second start cannot replace the first.
    try {
      await git(projectRoot, ["update-ref", name, commit, ""]);
    } catch (error) {
      const raced = await read(projectRoot, ref);
      if (raced == null) throw error;
      return { skipped: true, reason: "already-pinned", commit: raced };
    }
    return { pinned: true, ref: name, commit, tree, parent: head };
  }

  // Drop the ref once the story is accepted. Idempotent: a story with no snapshot has nothing to drop.
  async function drop(projectRoot, itemRef) {
    const name = snapshotRefName(itemRef);
    if (await read(projectRoot, itemRef) == null) return { dropped: false, reason: "no-snapshot" };
    try {
      await git(projectRoot, ["update-ref", "-d", name]);
      return { dropped: true, ref: name };
    } catch (error) {
      return { dropped: false, reason: "update-ref-failed", message: String(error?.message ?? error) };
    }
  }

  // Re-key snapshots after a renumber or reindex (`stream.reindexed`): each `{ from, to }` whose old ref names a
  // commit is MOVED — created under the new name only where none exists (create-only), then the old name is
  // deleted against the commit it was seen at. A move never creates a snapshot: it carries an existing one to
  // the story's new ref, so the story keeps its first base and a later story that takes the old ref number
  // starts clean instead of being answered `already-pinned` against another story's start commit.
  // A remap can chain (`3→4` beside `4→5`), so moves whose target is still held are retried after the others
  // have vacated; a target that stays held (a snapshot already under the new name) leaves both refs and is
  // reported as a conflict, never overwritten.
  async function rekey(projectRoot, moves) {
    const pending = [];
    for (const { from, to } of moves) {
      if (from === to) continue;
      const commit = await read(projectRoot, from);
      if (commit != null) pending.push({ from, to, commit });
    }
    const moved = [];
    let progressed = true;
    while (pending.length > 0 && progressed) {
      progressed = false;
      for (const move of [...pending]) {
        if (await read(projectRoot, move.to) != null) continue;
        await git(projectRoot, ["update-ref", snapshotRefName(move.to), move.commit, ""]);
        await git(projectRoot, ["update-ref", "-d", snapshotRefName(move.from), move.commit]);
        moved.push({ from: move.from, to: move.to, commit: move.commit });
        pending.splice(pending.indexOf(move), 1);
        progressed = true;
      }
    }
    return { moved, conflicts: pending.map(({ from, to }) => ({ from, to })) };
  }

  return Object.freeze({ read, take, drop, inCheckout, headCommit, rekey });
}
