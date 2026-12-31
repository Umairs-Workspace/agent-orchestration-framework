// Fitness function: FF-22801 (228/ADR-001) —
//
//   "The move of a story to `in-review` or `done` cannot succeed without a ratchet result whose legs are clean,
//    discharged or unclassified, unless the project has no git history to measure against. The snapshot is
//    written only by the `run.started` reactor; the `stream.reindexed` reactor alone re-keys one, moving an
//    existing snapshot to a story's new ref and never creating one. `work:rescope` alone narrows one, on the owner's
//    approval at a terminal, and cuts the new base from the old and never from the working tree (story 257).
//    A `--base` replaces a pinned snapshot only on that same approval, and an agent's session is refused."
//    (ADR-001 as amended at build: an unclassified finding is
//    reported on the result, never refused; the `in-progress → done` edge skips review and runs the same door.)
//
// ── WHY BOTH HALVES ARE EXERCISED, NOT READ ──────────────────────────────────────────────────────────────
// A ratchet that nothing calls is the defect this milestone exists to close (RESEARCH R2), and a control that
// greps for the call site passes the day someone leaves the call in and routes around it. So the first leg
// DRIVES THE SHIPPED VERB through plants: a ratchet that fires must refuse the move and write nothing, a verb
// handed no ratchet must refuse rather than admit, and a clean ratchet must admit it (the control's own
// non-vacuity: without that case a verb that refused everything would pass). The second leg drives the
// shipped reactor: only the `run.started` reactor asks for a snapshot, it asks for a story's first run only,
// and the git recipe and the ref's namespace have ONE home. The third reads source for the one thing a plant
// cannot see: no other module in a package's `src/` names the `refs/aof/ratchet` namespace.
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { createItemStatusCommand } from "@aof/work/commands/item-status";
import { createWorkEffects } from "@aof/work/effects";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

const base = { commit: "c".repeat(40), source: "resolved" };
const leg = (disposition, findings = []) => ({ id: "contract", disposition, findings });
const fired = leg("fired", [{ code: "ratchet-contract-shrank", disposition: "fired", paths: ["tasks/00_x.feature"] }]);
const discharged = leg("discharged", [{ code: "ratchet-contract-shrank", disposition: "discharged", paths: ["tasks/00_x.feature"], authority: "ADR-001" }]);

function verb({ answer, wired = true, status = "in-progress", type = "story", checkout = true, head = "c".repeat(40), pinned = null, env = {} }) {
  const item = { ref: "01/00", dir: root, type, status };
  const calls = [];
  const { itemStatusCommand } = createItemStatusCommand({
    resolveItemExact: async () => item,
    requireLocalCheckout: () => {},
    doctorWork: async () => [],
    threadPropagationWarnings: (result) => result,
    transitionItemStatus: async (_item, input) => { calls.push("transition"); return { record: { ref: item.ref, status: input.toStatus }, effects: [] }; },
    ...(wired ? {
      ratchetCommand: { run: async () => { calls.push("ratchet"); return answer; } },
      askEnvFor: () => env,
      contractSnapshot: { read: async () => pinned, drop: async () => ({ dropped: false }), inCheckout: async () => checkout, headCommit: async () => head },
    } : {}),
  });
  return { calls, run: (input, ctx = {}) => itemStatusCommand.run({ ref: item.ref, status: "in-review", ...input }, { workspace: { workDir: root, projectRoot: root, config: {} }, ...ctx }) };
}

async function sourceFiles(directory) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await sourceFiles(full));
    else if (entry.name.endsWith(".mjs")) files.push(full);
  }
  return files;
}
const stripComments = (source) => source.replace(/^\s*\/\/.*$/gmu, "").replace(/\s\/\/ .*$/gmu, "").replace(/\/\*[\s\S]*?\*\//gu, "");

export const archTests = [
  {
    name: "arch/228 FF-22801: a story's move to in-review or done cannot succeed without a ratchet whose legs are clean, discharged or unclassified",
    run: async () => {
      // BOTH EDGES that leave in-progress: the one into review and the one that skips it.
      for (const to of ["in-review", "done"]) {
        const where = `in-progress → ${to}`;
        // A fired leg refuses with the ratchet's own code, runs the ratchet before the transition, writes nothing.
        const refusing = verb({ answer: { ok: true, base, legs: [fired] } });
        await assert.rejects(refusing.run({ status: to }), (error) => error.code === "ratchet-contract-shrank", where);
        assert.deepEqual(refusing.calls, ["ratchet"], `${where}: the ratchet ran and no transition followed`);

        // No resolvable base refuses as well — an unanswered ratchet is not a clean one.
        const unresolved = verb({ answer: { ok: false, code: "ratchet-base-unresolved", base: null, legs: [] } });
        await assert.rejects(unresolved.run({ status: to }), (error) => error.code === "ratchet-base-unresolved", where);
        assert.deepEqual(unresolved.calls, ["ratchet"]);

        // A project with no git history has nothing to measure against, so it is the ONE unresolved base that is
        // admitted — a project that is no git work tree, and a repository with no commit yet — and the result
        // says so with its own reason. The same unresolved answer in a repository with history refused above.
        const unresolvedAnswer = { ok: false, code: "ratchet-base-unresolved", base: null, legs: [] };
        const noRepository = await verb({ answer: unresolvedAnswer, checkout: false }).run({ status: to });
        assert.equal(noRepository.moved, true);
        assert.equal(noRepository.ratchet.skipped, "not-a-git-checkout");
        const unborn = await verb({ answer: unresolvedAnswer, head: null }).run({ status: to });
        assert.equal(unborn.moved, true);
        assert.equal(unborn.ratchet.skipped, "no-head-commit");

        // A verb handed no ratchet cannot admit the move.
        const unwired = verb({ answer: null, wired: false });
        await assert.rejects(unwired.run({ status: to }), (error) => error.code === "ratchet-unavailable", where);
        assert.deepEqual(unwired.calls, [], "nothing was written");

        // NON-VACUITY: clean, discharged and unclassified legs admit it, so the refusals above are the ratchet's.
        for (const admittedLeg of [leg("clear"), discharged, leg("unclassified", [{ code: "ratchet-unclassified", disposition: "unclassified", path: "test/a.test.mjs" }])]) {
          const admitting = verb({ answer: { ok: true, base, legs: [admittedLeg] } });
          const moved = await admitting.run({ status: to });
          assert.equal(moved.moved, true, `${where}: a ${admittedLeg.disposition} leg admits the move`);
          assert.deepEqual(admitting.calls, ["ratchet", "transition"], "the ratchet ran first");
          // An unclassified finding is REPORTED on the result and never refused.
          assert.equal(moved.ratchet.unclassified.length, admittedLeg.disposition === "unclassified" ? 1 : 0);
        }

        // A fired leg beside an unclassified one still refuses.
        const both = verb({ answer: { ok: true, base, legs: [fired, leg("unclassified", [{ code: "ratchet-unclassified", disposition: "unclassified", path: "test/a.test.mjs" }])] } });
        await assert.rejects(both.run({ status: to }), (error) => error.code === "ratchet-contract-shrank");

        // `--base` over a pinned contract is the owner's: an agent's session is refused before anything runs, even
        // with a base that would admit the move, and only the story's ref typed at a terminal lets it through.
        const clean = { ok: true, base: { ...base, source: "supplied" }, legs: [leg("clear")] };
        const asked = { status: to, base: "HEAD", baseReason: "why" };
        const typing = (typed) => ({ ownerTerminal: { interactive: true, say: () => {}, ask: async () => typed } });
        const agent = verb({ answer: clean, pinned: base.commit, env: { CLAUDECODE: "1" } });
        await assert.rejects(agent.run(asked, typing("01/00")), (error) => error.code === "ratchet-base-owner", where);
        assert.deepEqual(agent.calls, [], `${where}: an agent's --base ran nothing`);
        const cancelled = verb({ answer: clean, pinned: base.commit });
        await assert.rejects(cancelled.run(asked, typing("yes")), (error) => error.code === "ratchet-base-cancelled", where);
        assert.ok(!cancelled.calls.includes("transition"));
      }

      // The gate is the story's edges out of in-progress: an acceptance from in-review, and a milestone, are not asked.
      const accepted = verb({ answer: null, wired: false, status: "in-review" });
      assert.equal((await accepted.run({ status: "done" })).moved, true);
      const milestone = verb({ answer: null, wired: false, type: "milestone" });
      assert.equal((await milestone.run({})).moved, true);
    },
  },
  {
    name: "arch/228 FF-22801: only the run.started reactor takes the contract snapshot, once per story, never for a repair or a review run",
    run: async () => {
      const taken = [];
      const effects = createWorkEffects(async () => ({
        loadWorkspace: async () => ({ projectRoot: "/repo" }),
        contractSnapshot: { take: async (input) => { taken.push(input); return { pinned: true }; } },
      }));
      const reactors = effects.events["run.started"];
      const snapshot = reactors.find((reactor) => reactor.key === "snapshot-contract");
      assert.ok(snapshot, "run.started declares a snapshot-contract reactor");
      assert.equal(snapshot.locus, "checkout");
      for (const [name, reactorEvents] of Object.entries(effects.events)) {
        if (name === "run.started") continue;
        assert.ok(!reactorEvents.some((reactor) => /snapshot/u.test(reactor.key)), `${name} declares no snapshot reactor`);
      }

      const payload = (extra = {}) => ({ payload: { ref: "01/00", itemDir: "/repo/wiki/work/01_m/stories/00_s", itemType: "story", workspaceRoot: "/repo", ...extra } });
      await snapshot.apply(payload());
      assert.deepEqual(taken, [{ projectRoot: "/repo", ref: "01/00", itemDir: "/repo/wiki/work/01_m/stories/00_s" }], "a story's run asks for its snapshot");
      for (const skipped of [{ phase: "repair" }, { phase: "review" }, { itemType: "milestone" }, { itemType: "task" }, { itemDir: "" }]) {
        assert.equal((await snapshot.apply(payload(skipped))).skipped, true, `skipped for ${JSON.stringify(skipped)}`);
      }
      assert.equal(taken.length, 1, "no other run asked");
    },
  },
  {
    name: "arch/228 FF-22801: the snapshot's namespace and its git recipe have one home, and one caller writes through it",
    run: async () => {
      const packages = path.join(root, "packages");
      const homes = new Set();
      const takers = new Set();
      const rekeyers = new Set();
      const narrowers = new Set();
      for (const pkg of await readdir(packages)) {
        const src = path.join(packages, pkg, "src");
        let files;
        try {
          files = await sourceFiles(src);
        } catch (error) {
          if (error?.code === "ENOENT") continue;
          throw error;
        }
        for (const file of files) {
          const code = stripComments(await readFile(file, "utf8"));
          const rel = path.relative(root, file).split(path.sep).join("/");
          if (/refs\/aof\/ratchet/u.test(code)) homes.add(rel);
          if (/\bcontractSnapshot\s*\.\s*take\s*\(/u.test(code)) takers.add(rel);
          if (/\bcontractSnapshot\s*\.\s*rekey\s*\(/u.test(code)) rekeyers.add(rel);
          if (/\bcontractSnapshot\s*\.\s*narrow\s*\(/u.test(code)) narrowers.add(rel);
        }
      }
      assert.deepEqual([...homes].sort(), ["packages/work/src/contract-snapshot.mjs"], "the refs/aof/ratchet namespace is named in one module");
      assert.deepEqual([...takers].sort(), ["packages/work/src/effects.mjs"], "the reactor is the one caller that takes a snapshot");
      assert.deepEqual([...rekeyers].sort(), ["packages/work/src/effects.mjs"], "the stream.reindexed reactor is the one caller that re-keys a snapshot");
      assert.deepEqual([...narrowers], ["packages/work/src/commands/rescope.mjs"], "the owner's re-scope is the one caller that narrows a snapshot");
      const effectsSource = stripComments(await readFile(path.join(packages, "work", "src", "effects.mjs"), "utf8"));
      assert.match(effectsSource, /"stream\.reindexed":[\s\S]*?remapRunRecordRefs/u, "…and it does so from the stream.reindexed cascade");
      const recipe = await readFile(path.join(packages, "work", "src", "contract-snapshot.mjs"), "utf8");
      assert.match(recipe, /await treeKey\(\{ projectRoot \}\)/u, "the tree is the one content key (FF-19004), built in a throwaway index, never the operator's");
      assert.doesNotMatch(stripComments(recipe), /GIT_INDEX_FILE|"write-tree"/u, "…and the module spells no second recipe for it");
      assert.match(recipe, /"update-ref", name, commit, ""/u, "the ref is created only where none exists");
      assert.equal(stripComments(recipe).match(/treeKey\(\{/gu).length, 1, "only `take` reads the working tree: a narrowed base comes from the base it replaces");
      assert.match(recipe, /await record\(commit\);\s*(?:\/\/[^\n]*\s*)*await git\(projectRoot, \["update-ref", name, commit, pinned \?\? ""\]\)/u, "…and is recorded before the ref moves, against the pin it saw");
      assert.match(recipe, /"update-ref", snapshotRefName\(move\.to\), move\.commit, ""/u, "a re-key creates the new ref only where none exists");
      assert.match(recipe, /"update-ref", "-d", snapshotRefName\(move\.from\), move\.commit/u, "…and deletes the old one against the commit it moved");
    },
  },
];
