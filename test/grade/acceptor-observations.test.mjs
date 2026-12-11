import { defaultApplication as _aofApplication } from "aof/default-application";
// Traceability wiring for milestone 61 / story 02 — the observation census, narrowed by 228/04 to what
// survives the removal of `work:acceptor`.
//
//   tasks/00_the-census-says-what-it-filtered.feature — the two folding scenarios only
//
// The census itself (`countPopulation`, `observationCensus`, `readObservationCensus`, the sweeps and the
// findings that named what a count filtered) was the acceptor command's input, and went with it. What stays
// is `foldDispatchWorktree`, which the Discord bot uses to resolve a mesh member's root to the workspace a
// dispatch worktree belongs to. It exercises the REAL module and composes every dispatch-worktree path through
// the REAL `mesh/worktree` seam rather than spelling the convention here.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";

const dispatchWorktreeSlug = _aofApplication.mesh.worktree.dispatchWorktreeSlug;
const meshDispatchWorktreePath = _aofApplication.mesh.worktree.meshDispatchWorktreePath;
const foldDispatchWorktree = _aofApplication.work.acceptor.observations.foldDispatchWorktree;

const WORKSPACE = path.resolve("/aof-census-workspace");
const OTHER_WORKSPACE = path.resolve("/aof-census-other-workspace");
const ITEM_REF = "61/02";

export const acceptorObservationsTests = [
  {
    name: "61/02 task 00 — a dispatch worktree does not become a second workspace",
    run() {
      const worktree = meshDispatchWorktreePath(WORKSPACE, ITEM_REF);
      const folded = foldDispatchWorktree(worktree);
      assert.equal(folded.workspace, WORKSPACE, "a dispatch worktree answers the workspace it was dispatched from");
      assert.equal(folded.folded, true);
      for (const root of [WORKSPACE, OTHER_WORKSPACE]) {
        const own = foldDispatchWorktree(root);
        assert.equal(own.workspace, root, "a workspace root answers itself");
        assert.equal(own.folded, false, "…and is not folded");
      }
    },
  },
  {
    name: "61/02 task 00 — the folding follows the worktrees the framework actually creates",
    async run() {
      const worktree = meshDispatchWorktreePath(WORKSPACE, ITEM_REF);
      const deeper = path.join(worktree, "wiki", "work", "61", "stories");
      for (const written of [worktree, deeper]) {
        const seen = foldDispatchWorktree(written);
        assert.equal(seen.workspace, WORKSPACE, `${written} folds into the parent workspace`);
        assert.equal(seen.folded, true, `${written} is recorded as folded`);
        assert.deepEqual(seen.worktrees.map((entry) => entry.slug), [dispatchWorktreeSlug(ITEM_REF)], "the folded worktree is named by the lane's own slug");
        assert.equal(seen.worktrees[0].minted, true, "…and is recognised as one the dispatch lane minted");
      }
      const nested = meshDispatchWorktreePath(worktree, "61/03");
      assert.equal(foldDispatchWorktree(nested).workspace, WORKSPACE, "a nested dispatch worktree folds all the way to the workspace");
      const lookalike = foldDispatchWorktree(path.join(WORKSPACE, "dispatch-61-02"));
      assert.equal(lookalike.folded, false, "a directory that merely looks like a worktree is not folded");
      assert.equal(foldDispatchWorktree(meshDispatchWorktreePath(WORKSPACE, "999/47")).workspace, WORKSPACE, "a worktree for a ref never seen before folds identically");
      // 228/04 (ADR-005 §2): the census went with `work:acceptor`; folding is the observations face's whole surface.
      assert.deepEqual(Object.keys(_aofApplication.work.acceptor.observations), ["foldDispatchWorktree"], "the observations face exposes folding and no census");

      const source = await readFile(new URL("../../packages/core/src/application/bindings/work-acceptor/observations.mjs", import.meta.url), "utf8");
      const code = source.split(/\r?\n/u).filter((line) => !line.trim().startsWith("//")).join("\n");
      assert.equal(code.includes("dispatch-worktrees"), false, "the binding spells the worktree directory nowhere in its code");
      assert.match(code, /const \{[^}]*dispatchWorktreeSlug[^}]*\} = meshWorktreeServices/u, "the shared worktree service supplies the convention");
    },
  },
];
