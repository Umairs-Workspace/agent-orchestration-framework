import { assertNativeUnits, nativeInventory } from "../../scripts/test-workspace.mjs";
import { defaultWorkspace as _aofWorkspace } from "aof/workspace-services";
import { defaultApplication as _aofApplication } from "aof/default-application";
// Traceability wiring for milestone 08 / story 00 — the command core.
//
// Covers EVERY @executable scenario across the four task features, exercising the
// REAL in-process registry (packages/core/src/command-core.mjs + packages/core/src/commands/*) against temp
// fixture repos — loadWorkspace + invoke, real fs, in-process. One test object
// per @executable scenario (Scenario-Outline rows folded into one entry), each
// name tracing to feature + scenario.
//
//   00_registry-contract.feature    — six ids / getCommand hit+miss / frozen
//        {id,input,run,cli} shape / invoke verbatim / invoke unknown-id throws
//   01_read-commands.feature        — doc present/absent/slug/ref-not-found/
//        invalid-doc ; tasks parsed+counts/empty-dir/ref-not-found
//   02_basis-neutral-paths.feature  — validate raw-abs/clean/unresolved-scope/
//        scoped ; next raw-abs ; list dir == listStream value
//   03_feedback-write-command.feature — one bullet/refs/verbatim-heading/
//        exact-only/milestone+story+uat/missing-fields/raw-ledger+STATE projection
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { importSpecifiers } from "../support/module-family.mjs";
import { assertFrozenShape, assertAnswersFrom } from "../support/answering-side.mjs";
import { mkdtemp, rm, mkdir, writeFile, readFile, readdir, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
const loadWorkspace = _aofWorkspace.work.loadWorkspace;
const listStream = _aofWorkspace.work.listStream;
const getCommand = _aofApplication.getCommand;
const listCommands = _aofApplication.listCommands;
const invoke = _aofApplication.invoke;

// The milestone-08 SIX work operations. Milestone 15 (ADR-001) registers a 7th
// work command — work:doctor, the health lane — into the SAME registry; it is a
// sanctioned extension of the work:* namespace (like graph:* is for the broader
// registry), tracked here so the "exactly these work commands" contract stays
// honest as the namespace grows. Milestone 19 (ADR-003) registers the three
// work:run-* run-lifecycle commands into the SAME core — another sanctioned
// in-namespace extension (the run lifecycle driven through the one registry door);
// only their CLI face is wired here, the board face is milestone 21.
const SIX_IDS = ["work:list", "work:doc", "work:tasks", "work:validate", "work:next", "work:feedback"];
// Milestone 20 (ADR-003) registers a 4th run verb — work:run-retry, the resume-vs-fresh
// command — into the SAME core; another sanctioned in-namespace extension (its CLI face
// is wired; the board face is milestone 21, the BOARD_DEFERRED carve-out).
// Milestone 41 / story 02 (insert-top-level, ADR-002/004/005/006) registers two more —
// work:insert-milestone / work:insert-uat, the top-level placement pair over story 01's
// re-index engine — another sanctioned in-namespace extension (CLI-only by design, per
// ARCHITECTURE ADR-002; the board face is deferred — see BOARD_DEFERRED in
// acd-work-command-route-coverage.test.mjs). Story 03 registers a third —
// work:insert-story, the nested-axis sibling — same carve-out, same design.
// Milestone 39 / story 03 (gap-to-chore, ADR-001) registers two more —
// work:insert-chore (the SAME insert-top-level family, over the chore type) and
// work:promote-gap (the promotion verb over the same engine) — same CLI-only
// carve-out (BOARD_DEFERRED), same design.
// Milestone 40 / story 02 (migration registry & `aof upgrade`, ADR-005)
// registers one more — work:upgrade, the thin face over the NEW
// packages/core/src/work/upgrade.mjs registry engine — another sanctioned in-namespace
// extension, CLI-only by design (same BOARD_DEFERRED carve-out).
const WORK_IDS = [
  ...SIX_IDS,
  "work:doctor",
  "work:renumber", // 182: single-item relocation
  "work:run-start",
  "work:run-complete",
  "work:regression-gate",
    "work:run-status",
  // 2026-08-16 — work:status, the ITEM-lifecycle door (read the status + its legal moves,
  // or move one edge). Distinct from work:run-status, which reads the RUN history: the
  // forward half of the item lifecycle had no command at all, so every forward move was
  // prose in the command bundles and an item read `not-started` while it was being built.
  // CLI/agent-only by design — the board DERIVES status and must never write it
  // (acd-board-write-isolation pins the absent /api/work/status route).
  "work:status",
  "work:run-retry",
  "work:insert-milestone",
  "work:insert-uat",
  "work:insert-story",
  "work:insert-chore",
  "work:promote-gap",
  // milestone 71 / story 01 (71/ADR-004) — work:promote-finding, the SECOND face on the one
  // promotion engine. A sanctioned in-namespace extension: the registry stays the single door,
  // and this verb deliberately ships WITHOUT a `/aof:` bundle wrapper (a door would be a second
  // entry point past ADR-003's four ordered questions).
  "work:promote-finding",
  // milestone 127 / story 02 (127/ADR-003 §1) — work:promote, the ONE mint: a backlog row is moved
  // into the numbered stream and its number minted here and nowhere else (`insert-*` are now
  // aliases of scaffold-into-backlog + `promote --at`). CLI-only, same BOARD_DEFERRED carve-out as
  // the insert family (the mint belongs where the operator's stream is, ADR-003 §7); its `/aof:`
  // wrapper is task 04's and is held to parity by acd-work-insert-command-bundle-parity.
  "work:promote",
  // milestone 127 / story 03 (127/ADR-004 §1) — work:archive, the verbatim MOVE: a done top-level
  // driver's folder goes under `archive/` name verbatim, no number touched, reached through the
  // stream seam (`transitionStreamArchived`). CLI-only, same BOARD_DEFERRED carve-out as `promote`
  // (a mechanical act over the operator's own tree; a served route would let the board host move
  // folders in a checkout it does not own); its `/aof:archive` wrapper is task 04's and is held to
  // parity by acd-work-insert-command-bundle-parity.
  "work:archive",
  // story 215 — the auto-approve opt-in's one writer, CLI-only: it edits one person's local file.
  "work:auto-approve",
  "work:upgrade",
  // work:build (TECH_DEBT item 0 "one door per act") — the SINGLE continue door
  // (CLI, board POST, fleet all route through it; the where-to-run decision lives
  // inside the command) — another sanctioned in-namespace extension.
  "work:build",
  // m42 wave (b) — the one-door-per-act COMPLETION: refine and verify are the SAME
  // door (one factory, one decision, one scope rule) with their own phase.
  "work:refine",
  "work:verify",
  // m43 / story 04 (ADR-006 + ADR-010/R4.2) — work:resync, the milestone's ONE sanctioned
  // pull: ask the node that REPORTED a stale cached row to push a fresh copy. Another
  // sanctioned in-namespace extension, board-served (POST /api/work/resync) as well as
  // CLI-routed, so it is covered by both bijection guards rather than a carve-out.
  "work:resync",
  // m42 wave (d) leg d1 (the CLI-only batch) — the previously CLI-only faces as
  // registered route-table Commands: init/update (the ACD bundle render pair),
  // find/observe (reads), the headroom toggle pair, work:ui (the launcher-seam
  // board door), and the model-config trio (orchestrator / delegation /
  // delegation-model — prompts in async argv adapters, prints in renders).
  "work:init",
  "work:update",
  "work:find",
  "work:observe",
  "work:use-headroom",
  "work:unuse-headroom",
  "work:ui",
  "work:orchestrator",
  "work:delegation",
  "work:delegation-model",
  "work:advise",
  // story 65 / task 02 — work:dispatch, the LOCAL concurrent-dispatch door: it resolves a
  // ready story's own worktree on the item's own branch (over the existing mesh-worktree.mjs
  // machinery, in a third lane root), reports the live lanes and the ONE configured
  // concurrency bound, sweeps stranded lanes and cleans finished ones. Another sanctioned
  // in-namespace extension, CLI-only by design (the same BOARD_DEFERRED carve-out
  // run-start/run-complete/resume take: the act reaches an agent through a spawned session,
  // never a /api/work route).
  "work:dispatch",
  // milestone 52 / story 03 — the loop REGISTRY reads. Inspection of the declared loop
  // graph: show it, render it, check it. (228/ADR-006: the family is `controls`; the validation and
  // the groundedness report are one verb, `check`.) CLI-only by design, and for a stronger reason
  // than the usual carve-out — m52's own FF-5202 bans the loop family from `ui/`, so a
  // board route would be a door no UI is permitted to open.
  "work:controls-show",
  "work:controls-map",
  "work:controls-check",
  // story 79 — work:controls-document, the registry's ONE writer: it projects the four reads above
  // onto a committed markdown document at the work-directory root, so a change to a loop record
  // shows up as a picture in the pull request. Its bare face is a READ and `--write` is the only
  // door to disk. The id carries the EXECUTION family name 52/FF-5201 forces (a `work:loops-…`
  // writer would be red twice over — once for changing that gate's discovered module set, once
  // for writing); the CLI route still sits at `aof work controls document`, beside the reads.
  // BOARD_DEFERRED for the same reason the four reads are: 52/FF-5202 bans the loop family from
  // `ui/`, so a served route would be a door no UI is permitted to open.
  "work:controls-document",
  // milestone 78 / story 02 — work:controls-record, the PER-ITEM loop execution record: it projects the
  // item's own run records against the declared registry and writes `EXECUTION.md` into the item's
  // folder, with a frozen sign-off block a human signs. Its bare face is a READ and `--write` is
  // the only door to disk. The id carries the EXECUTION family name 52/FF-5201 forces, for the same
  // reason `work:controls-document` does; its ROUTE is `aof work controls record <ref>` rather than a fifth
  // `aof work loops …` verb, because it answers for one item and takes a ref while that family
  // answers for the framework-wide registry and takes none. BOARD_DEFERRED on the decision chore 64
  // already recorded for this family (78/ADR-008): 52/FF-5202 bans the loop family from `ui/`, so a
  // served route would be a door no UI is permitted to open, and the record's surface is a committed
  // markdown file the operator already has in their editor.
  "work:controls-record",
  // milestone 53 / story 02 — the code-owned loop shell and its three local phase
  // drivers. `work:loop`'s REGISTERED run is the read-only ten-key probe (FF-5304);
  // the executing form is the launcher body, which the registry never reaches. The
  // three `work:drive-<phase>` executors spawn an agent session, so they take the
  // same BOARD_DEFERRED carve-out as work:dispatch for the same reason (VERIFICATION
  // F-14/F-15).
  "work:loop",
  "work:drive-refine",
  // 147/02 — the fourth phase driver, the lane-halt repair session's.
  "work:drive-repair",
  // 154/06 — the native independent review executor, in the same CLI-only family.
  "work:drive-review",
  "work:drive-decision-review",
  // 229/04 — the assess session's executor and the front door that runs a plan, in the loop's CLI-only family.
  "work:drive-assess",
  "work:start",
  // 229/05 — the lifecycle's stop, beside the start (work:resume was already carried, below).
  "work:stop",
  "work:drive-build",
  "work:drive-verify",
  // PRE-EXISTING STALENESS, found at milestone 53's gate and recorded rather than
  // quietly folded in: neither of these is milestone 53's, and the census had already
  // drifted from the registry before this milestone began. `work:resume`
  // (`packages/core/src/commands/resume.mjs:99`) is m20/348's auto-resume face — run-retry's
  // re-entry, already carried in acd-work-command-route-coverage's BOARD_DEFERRED.
  // `work:init-config` (`packages/core/src/commands/init-update.mjs:149`) is the config-scaffold
  // door beside work:init/work:update.
  "work:resume",
  "work:init-config",
  // milestone 131 / story 04 — work:answer, the operator's answer to a waiting session, beside
  // work:resume in `packages/core/src/commands/resume.mjs`.
  "work:answer",
  // story 163 — work:questions, the read side of work:answer, composed beside it in the same
  // binding and BOARD_DEFERRED: the board reads the ask through work:list's overlay.
  "work:questions",
  // 2026-12-21 — work:approve and work:benchmark, two plan steps as verbs an operator runs by hand and the
  // loop runs too, composed beside work:answer and BOARD_DEFERRED.
  "work:approve",
  "work:benchmark",
  // milestone 229 / story 00 — work:assess, the mechanical half of an item's assessment (229/ADR-002 §1),
  // CLI-only and BOARD_DEFERRED: it writes a tracked file, and the board reads the plan, not the verb.
  "work:assess",
  // milestone 168 / story 01 — work:prototype, the prototype verb (start, ask, log, hand-off).
  "work:prototype",
  "work:publish-board",
  // milestone 219 / story 02 — an existing stream published to the board; 219/05 renamed it
  // work:board-publish-stream (`aof work board publish`) and added work:board-init.
  "work:board-publish-stream",
  "work:board-init",
  "work:resync-board",
  "work:resync-board-alias",
  "work:board-access",
  "work:board-access-alias",
  // milestone 219 / story 06 — the documents of a board that holds them, pulled and pushed by hand.
  "work:board-pull",
  "work:board-push",
  // milestone 54 / story 01 — work:grade, the declared rubric's ONE impure edge (the
  // milestone's only registering story, 54/ADR-003 §2). Its bare face is a READ (the plan
  // plus the last recorded grade, spawning nothing) and `--run` is the only door to
  // execution. BOARD_DEFERRED for a reason unique to it: a served route would let a page
  // load spawn a test run (54/ADR-003 §4); the grade reaches the board on the run record.
  "work:grade",
  // milestone 57 / story 03 — the contract-integrity counter. Its command is the
  // git/tree observation boundary around a pure engine; unresolved history is a
  // coded no-result and the verb is CLI-only.
  "work:ratchet",
  // story 257 — work:rescope, the story owner's approval that tasks left it. CLI-only and BOARD_DEFERRED: it is
  // typed at a terminal, which a served route does not have.
  "work:rescope",
  // milestone 57 / story 04 — the read-only escape/intervention counter face.
  "work:counters",
  // milestone 59 / story 04 — work:audit, the INSTRUMENT lane and `work:doctor`'s sibling on this
  // same core (59/ADR-002 §1/§2). Doctor asks whether the documents are coherent; audit asks
  // whether the instruments that produce them still work, and the second must EXECUTE — which is
  // exactly what 66/ADR-004 §2 forbids the first, so they cannot be one command with a flag.
  // BOARD_DEFERRED for the reason `grade` is: a served route would let a page load spawn a bounded
  // child per cited control.
  "work:audit",
  // milestone 63 / story 05 — the trigger's face, this milestone's ONE registered surface. It
  // composes the four `packages/core/src/work-trigger/` leaves, obtains the two gate readings through this
  // registry and emits the `work:loop` input each declared trigger resolves to plus the argv that
  // carries it; it declares no `cli.launch`, because 53/ADR-005 left the loop exactly one
  // launcher and this face resolves rather than launches. BOARD_DEFERRED (63/ADR-008 §7) for a
  // reason of its own: the level pre-flight reaches work:doctor and work:controls-check, so a
  // served route would let a page load walk the whole work tree.
  "work:trigger",
  // chore (`fc521668`) — work:debt, the maintenance face on `wiki/work/TECH_DEBT.md`. A READ bare
  // face with `--write` as its only mutating door, registered like every other member here.
  // ADDED AT 119/03, WHICH IS LATE AND WORTH SAYING WHY: the command shipped and this list — the
  // control that exists to say the registry holds EXACTLY the known ids — was not updated with it,
  // so the leg has been red on this branch ever since. It surfaced here because 119/03 is the run
  // that had to get the whole tree green, not because the move caused it.
  "work:debt",
  // story 128 — work:memory, the memory seam's door on the route table (05/ADR-003, 05/ADR-004; BOARD_DEFERRED: a CLI + hook affordance).
  "work:memory",
];

// --- fixture builders (mirrors board-api.test.mjs) ---------------------------

async function makeRepo() {
  const repo = await mkdtemp(path.join(os.tmpdir(), "aof-cmdcore-"));
  const workDir = path.join(repo, "wiki", "work");
  await mkdir(path.join(repo, ".aof"), { recursive: true });
  await mkdir(workDir, { recursive: true });
  await writeFile(
    path.join(repo, ".aof", "aof.config.json"),
    JSON.stringify({ name: "fixture", work: { dir: "./wiki/work" } }, null, 2),
    "utf8"
  );
  return { repo, workDir };
}

function frontmatter(fields) {
  const lines = Object.entries(fields).map(([key, value]) => `${key}: ${value}`);
  return `---\n${lines.join("\n")}\n---\n`;
}

async function milestone(workDir, { number, slug, status, title, depends }) {
  const dir = path.join(workDir, `${number}_milestone_${slug}`);
  await mkdir(dir, { recursive: true });
  await writeFile(
    path.join(dir, "SPEC.md"),
    frontmatter({
      type: "milestone",
      number,
      slug,
      status,
      title: `"${title}"`,
      created: "2026-06-19",
      updated: "2026-06-19",
      schema: 1,
      ...(depends ? { depends: `[${depends}]` } : {}),
    }) + `# ${number} · ${title}\n`,
    "utf8"
  );
  return dir;
}

async function story(workDir, milestoneFolder, { number, slug, status, title, parent, withTasksDir = true }) {
  const dir = path.join(workDir, milestoneFolder, "stories", `${number}_story_${slug}`);
  await mkdir(withTasksDir ? path.join(dir, "tasks") : dir, { recursive: true });
  await writeFile(
    path.join(dir, "STORY.md"),
    frontmatter({
      type: "story",
      number,
      slug,
      status,
      title: `"${title}"`,
      parent,
      created: "2026-06-19",
      updated: "2026-06-19",
      schema: 1,
    }) + `# ${number} · ${title}\n`,
    "utf8"
  );
  return dir;
}

// A top-level uat session — like a milestone, a driver, but it groups no stories
// and carries no STATE feedback log (work:feedback must reject it).
async function uat(workDir, { number, slug, status, title }) {
  const dir = path.join(workDir, `${number}_uat_${slug}`);
  await mkdir(dir, { recursive: true });
  await writeFile(
    path.join(dir, "SESSION.md"),
    frontmatter({
      type: "uat",
      number,
      slug,
      status,
      title: `"${title}"`,
      created: "2026-06-19",
      updated: "2026-06-19",
    }) + `# ${number} · ${title}\n`,
    "utf8"
  );
  return dir;
}

// --- helpers -----------------------------------------------------------------

const ctxFor = async (repo) => ({ workspace: await loadWorkspace(repo) });

// Bullets under the verbatim feedback heading (mirrors board-api.test.mjs).
function bulletsUnderHeading(stateText) {
  const lines = stateText.split(/\r?\n/);
  const headingIndex = lines.findIndex((line) => line.trim() === "## Feedback (for retro)");
  if (headingIndex === -1) return [];
  const bullets = [];
  for (let i = headingIndex + 1; i < lines.length; i += 1) {
    if (/^#{1,6}\s/.test(lines[i])) break;
    const line = lines[i];
    if (line.trim().startsWith("- ") && !line.includes("<note>")) bullets.push(line);
  }
  return bullets;
}

async function snapshotDir(dir) {
  const snap = new Map();
  async function walk(current) {
    for (const entry of await readdir(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) await walk(full);
      else if (entry.isFile()) {
        const info = await stat(full);
        snap.set(full, `${info.mtimeMs}:${await readFile(full, "utf8")}`);
      }
    }
  }
  await walk(dir);
  return snap;
}

function diffSnapshots(before, after) {
  const changed = [];
  for (const [file, value] of after) if (before.get(file) !== value) changed.push(file);
  for (const file of before.keys()) if (!after.has(file)) changed.push(file);
  return changed;
}

// Assert a thrown error carries the expected `.code` (the command error contract).
async function assertRejectsWithCode(fn, code) {
  let caught = null;
  try {
    await fn();
  } catch (error) {
    caught = error;
  }
  assert.ok(caught, `expected a thrown error with code "${code}"`);
  assert.equal(caught.code, code, `the error carries code "${code}"`);
  return caught;
}

export const commandCoreContractTests = [
  {
    name: "command-core/effect registration has no static domain or transition cycle",
    async run() {
      const root = fileURLToPath(new URL("../../", import.meta.url));
      const entry = path.join(root, "packages/core/src/application/bindings/effects/table.mjs");
      async function closure(planted = false) {
        const seen = new Set(), visiting = new Set();
        async function visit(file) {
          assert.ok(!visiting.has(file), `Static effect registration cycle at ${file}`);
          if (seen.has(file)) return;
          visiting.add(file);
          let source = await readFile(file, "utf8");
          if (planted && file === entry) source += '\nimport "./table.mjs";';
          for (const { specifier, dynamic } of importSpecifiers(source)) {
            if (dynamic || specifier.startsWith("node:")) continue;
            const target = createRequire(file).resolve(specifier);
            await visit(target);
          }
          visiting.delete(file);
          seen.add(file);
        }
        await visit(entry);
        return [...seen].map(file => path.relative(root, file).replaceAll("\\", "/"));
      }
      const files = await closure();
      for (const name of ["work", "mesh", "integration-notion"]) {
        assert.ok(files.includes(`packages/${name}/src/effects.mjs`), `${name}: its contribution is in the startup closure`);
      }
      for (const forbidden of ["packages/core/src/application/bindings/work.mjs", "packages/core/src/application/bindings/global-work-store.mjs", "packages/core/src/application/bindings/integrations/services.mjs", "packages/mesh/src/assignment-transitions.mjs", "packages/core/src/application/bindings/effects/dispatch.mjs", "packages/core/src/application/bindings/diagnostics/log.mjs"]) {
        assert.ok(!files.includes(forbidden), `registration must not load ${forbidden}`);
      }
      await assert.rejects(closure(true), /Static effect registration cycle/);
    },
  },
  {
    name: "command-core/effects adapters load from every application entry without eager cyclic initialization",
    async run() {
      const root = fileURLToPath(new URL("../../", import.meta.url));
      for (const entry of ["aof/default-application", "aof/foundation-services", "aof/workspace-services", "aof/session-services", "aof/session-hooks", "aof/cli"]) {
        const script = `import '${entry}';
          import assert from 'node:assert/strict';
          import { defaultApplication } from 'aof/default-application';
          const {runEffectsEphemeral} = defaultApplication.effects.dispatcher;
          const {applyEffectAck} = defaultApplication.effects.outbox;
          assert.deepEqual(await runEffectsEphemeral('empty', {}, {effects:{}}), []);
          assert.equal(applyEffectAck(null, {}).code, 'effect-ack-invalid');`;
        const result = spawnSync(process.execPath, ["--input-type=module", "-e", script], { cwd: root, encoding: "utf8", timeout: 30_000 });
        assert.equal(result.status, 0, `${entry}: ${result.error?.message ?? result.stderr}`);
      }
    },
  },
  {
    name: "command-core/workspace packages pass their package-local suites",
    async run() {
      // Every native case is now represented by its own file in the registry. The
      // minimums below are checked again against actual passing TAP counts per file.
      const inventory = nativeInventory();
      const { nativeWorkspaceTests } = await import("./native-units.test.mjs");
      assertNativeUnits(nativeWorkspaceTests, inventory);
      assert.ok(inventory.length >= 62, "all owned native files were discovered");
      assert.ok(inventory.reduce((n, unit) => n + unit.minimum, 0) >= 246);
      assert.deepEqual(new Set(inventory.map(unit => unit.owner)), new Set([
        "@aof/agent-gateway", "@aof/agent-gateway-client", "@aof/agent-gateway-service", "@aof/cloud", "@aof/contracts", "@aof/effects", "@aof/execution", "@aof/foundation", "@aof/integration-notion",
        "@aof/knowledge", "@aof/mesh", "@aof/messaging", "@aof/server", "@aof/ui",
        "@aof/work-graph", "@aof/work-loop", "@aof/work", "aof",
      ]));
    },
  },
  // ════════════════════════ 00_registry-contract.feature ════════════════════
  {
    name: "command-core/00 the registry exposes exactly the known work commands",
    async run() {
      const ids = listCommands().map((command) => command.id);
      // The milestone-08 contract: exactly the six work:* operations are re-homed
      // into the registry — no missing, no extra WORK command. Milestone 09's
      // accepted ADR-001 extends the SAME registry with the graph:* family, so the
      // "no other registered commands" clause is scoped to the work:* namespace
      // (the operations this milestone owns) — graph:* commands are a sanctioned
      // extension, not an 08 regression. See 09 STATE.md §Feedback (for retro).
      // Milestone 15 (ADR-001) adds the 7th work:* command — work:doctor, the
      // health lane — a sanctioned in-namespace extension (WORK_IDS), not a
      // regression: the registry stays the single door for every work operation.
      const workIds = ids.filter((id) => id.startsWith("work:"));
      assert.deepEqual([...workIds].sort(), [...WORK_IDS].sort(), "exactly the known work ids, no more, no fewer");
      assert.equal(workIds.length, WORK_IDS.length, "there are no other registered work commands");
    },
  },
  {
    name: "command-core/00 getCommand resolves a registered id and only a registered id",
    async run() {
      // Examples: work:doc → returns a command ; work:feedback → returns a command ;
      //           work:unknown → returns nothing
      for (const id of ["work:doc", "work:feedback"]) {
        const command = getCommand(id);
        assert.ok(command, `getCommand("${id}") returns a command`);
        assert.equal(command.id, id, "the returned command carries the looked-up id");
      }
      assert.equal(getCommand("work:unknown"), undefined, "an unknown id returns nothing");
    },
  },
  {
    name: "command-core/00 every registered command carries the frozen { id, input, run, cli } shape",
    async run() {
      for (const command of listCommands()) {
        // id is a string equal to its registry key
        assert.equal(typeof command.id, "string", "id is a string");
        assert.equal(getCommand(command.id), command, "id equals its registry key");
        // input is a schema that survives a JSON round-trip unchanged (plain data)
        assert.ok(command.input && typeof command.input === "object", `${command.id} has an input schema`);
        assert.deepEqual(
          JSON.parse(JSON.stringify(command.input)),
          command.input,
          `${command.id} input survives a JSON round-trip unchanged (no functions)`
        );
        // run is an async function
        assert.equal(typeof command.run, "function", `${command.id} has a run function`);
        assert.equal(command.run.constructor.name, "AsyncFunction", `${command.id} run is async`);
        // cli is an adapter with argv + render (json too)
        assert.ok(command.cli && typeof command.cli === "object", `${command.id} has a cli adapter`);
        assert.equal(typeof command.cli.argv, "function", `${command.id} cli.argv is a function`);
        assert.equal(typeof command.cli.render, "function", `${command.id} cli.render is a function`);
      }
    },
  },
  {
    name: "command-core/00 invoke returns the command's result unchanged",
    async run() {
      const { repo, workDir } = await makeRepo();
      try {
        await milestone(workDir, { number: "08", slug: "cli-command-core", status: "in-progress", title: "CLI command core" });
        const ctx = await ctxFor(repo);

        const result = await invoke("work:doc", { ref: "08", doc: "SPEC" }, ctx);
        // carries the fields ref, doc, present, body — plus, since m43 / story 06 (ADR-005
        // rule 3), the answering-side stamp. The guarantee the exact-key form held is kept:
        // nothing frozen was renamed, dropped or retyped, and nothing else was added.
        assertFrozenShape(result, ["body", "doc", "present", "ref"], "work:doc");
        assertAnswersFrom(result, "disk", "work:doc over a local SPEC.md");
        // equals the object the command's own run produces for the same input
        const direct = await getCommand("work:doc").run({ ref: "08", doc: "SPEC" }, ctx);
        assert.deepEqual(result, direct, "invoke returns run's result verbatim (no projection)");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    },
  },
  {
    name: "command-core/00 invoke on an unknown id fails rather than returning undefined",
    async run() {
      const { repo } = await makeRepo();
      try {
        const ctx = await ctxFor(repo);
        let result;
        let caught = null;
        try {
          result = await invoke("work:nope", { anything: true }, ctx);
        } catch (error) {
          caught = error;
        }
        assert.ok(caught instanceof Error, "invoke raises an Error");
        assert.ok(caught.message.includes("work:nope"), "the error names the unknown command id");
        assert.equal(result, undefined, "no result is returned");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    },
  },

  // ════════════════════════ 01_read-commands.feature ════════════════════════
  {
    name: "command-core/01 work:doc returns a present doc with its verbatim body",
    async run() {
      const { repo, workDir } = await makeRepo();
      try {
        const mDir = await milestone(workDir, { number: "08", slug: "cli-command-core", status: "in-progress", title: "CLI command core" });
        const specBody = await readFile(path.join(mDir, "SPEC.md"), "utf8");
        const ctx = await ctxFor(repo);

        const result = await invoke("work:doc", { ref: "08", doc: "SPEC" }, ctx);
        assert.equal(result.ref, "08");
        assert.equal(result.doc, "SPEC");
        assert.equal(result.present, true);
        assert.equal(result.body, specBody, "the body equals the milestone's SPEC.md verbatim");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    },
  },
  {
    name: "command-core/01 a missing doc is present:false with an empty body, not an error",
    async run() {
      const { repo, workDir } = await makeRepo();
      try {
        await milestone(workDir, { number: "08", slug: "cli-command-core", status: "in-progress", title: "CLI command core" });
        // no RETROSPECTIVE.md written
        const ctx = await ctxFor(repo);

        const result = await invoke("work:doc", { ref: "08", doc: "RETROSPECTIVE" }, ctx);
        assert.equal(result.present, false, "an absent doc is present:false");
        assert.equal(result.body, "", "the body is the empty string");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    },
  },
  {
    name: "command-core/01 work:doc resolves a free-text slug to the matching item",
    async run() {
      const { repo, workDir } = await makeRepo();
      try {
        await milestone(workDir, { number: "08", slug: "cli-command-core", status: "in-progress", title: "CLI command core" });
        const ctx = await ctxFor(repo);

        // free-text slug, not an exact id → resolveItem's slug fallback
        const result = await invoke("work:doc", { ref: "cli-command-core", doc: "SPEC" }, ctx);
        assert.equal(result.ref, "08", "the slug resolves to the 08 milestone");
        assert.equal(result.present, true);
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    },
  },
  {
    name: "command-core/01 a ref that resolves to no item raises ref-not-found (work:doc)",
    async run() {
      const { repo, workDir } = await makeRepo();
      try {
        await milestone(workDir, { number: "08", slug: "cli-command-core", status: "in-progress", title: "CLI command core" });
        const ctx = await ctxFor(repo);

        await assertRejectsWithCode(() => invoke("work:doc", { ref: "99", doc: "SPEC" }, ctx), "ref-not-found");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    },
  },
  {
    name: "command-core/01 an unknown doc name is rejected as invalid-doc, distinct from a missing doc",
    async run() {
      const { repo, workDir } = await makeRepo();
      try {
        await milestone(workDir, { number: "08", slug: "cli-command-core", status: "in-progress", title: "CLI command core" });
        const ctx = await ctxFor(repo);

        // invalid-doc is a thrown error, distinct from the present:false an absent
        // valid doc returns (asserted in the missing-doc scenario above).
        const error = await assertRejectsWithCode(() => invoke("work:doc", { ref: "08", doc: "NONSENSE" }, ctx), "invalid-doc");
        assert.notEqual(error.code, "ref-not-found", "invalid-doc is distinct from ref-not-found");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    },
  },
  {
    name: "command-core/01 work:tasks lists a story's parsed feature scenarios with lane counts",
    async run() {
      const { repo, workDir } = await makeRepo();
      try {
        await milestone(workDir, { number: "08", slug: "cli-command-core", status: "in-progress", title: "CLI command core" });
        const storyDir = await story(workDir, "08_milestone_cli-command-core", { number: "00", slug: "command-core", status: "in-progress", title: "The command core", parent: "8" });
        // Two .feature files; 02 sorts after 01.
        await writeFile(
          path.join(storyDir, "tasks", "01_registry.feature"),
          [
            "Feature: registry",
            "",
            "  @executable",
            "  Scenario: the six commands",
            "    Given a registry",
            "",
            "  @manual",
            "  Scenario: a hand-checked thing",
            "    Given something",
            "",
            "  @executable",
            "  Scenario Outline: each row",
            "    Given <x>",
          ].join("\n"),
          "utf8"
        );
        await writeFile(
          path.join(storyDir, "tasks", "02_walkthrough.feature"),
          ["@uat", "Feature: walkthrough", "", "  Scenario: operator walks it", "    Given the thing"].join("\n"),
          "utf8"
        );
        const ctx = await ctxFor(repo);

        const result = await invoke("work:tasks", { ref: "08/00" }, ctx);
        assert.equal(result.ref, "08/00");
        assert.equal(result.tasks.length, 2, "one entry per .feature file");
        assert.deepEqual(result.tasks.map((t) => t.file), ["01_registry.feature", "02_walkthrough.feature"], "sorted by filename");

        const first = result.tasks[0];
        assert.equal(first.feature, "registry", "each entry carries its feature title");
        assert.equal(first.scenarios.length, 3, "each entry carries its scenarios");
        assert.deepEqual(first.counts, { executable: 2, manual: 1, uat: 0 }, "per-lane counts for executable/manual/uat");

        const second = result.tasks[1];
        assert.deepEqual(second.counts, { executable: 0, manual: 0, uat: 1 });
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    },
  },
  {
    name: "command-core/01 a missing tasks dir yields an empty tasks list, not an error",
    async run() {
      const { repo, workDir } = await makeRepo();
      try {
        await milestone(workDir, { number: "08", slug: "cli-command-core", status: "in-progress", title: "CLI command core" });
        // story 08/01 created WITHOUT a tasks/ dir
        await story(workDir, "08_milestone_cli-command-core", { number: "01", slug: "no-tasks", status: "in-progress", title: "No tasks", parent: "8", withTasksDir: false });
        const ctx = await ctxFor(repo);

        const result = await invoke("work:tasks", { ref: "08/01" }, ctx);
        assertFrozenShape(result, ["ref", "tasks"], "work:tasks");
        assert.equal(result.ref, "08/01");
        assert.deepEqual(result.tasks, [], "absent tasks/ → empty list, no error");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    },
  },
  {
    name: "command-core/01 work:tasks on a ref that resolves to no item raises ref-not-found",
    async run() {
      const { repo, workDir } = await makeRepo();
      try {
        await milestone(workDir, { number: "08", slug: "cli-command-core", status: "in-progress", title: "CLI command core" });
        const ctx = await ctxFor(repo);

        await assertRejectsWithCode(() => invoke("work:tasks", { ref: "99" }, ctx), "ref-not-found");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    },
  },

  // ════════════════════════ 02_basis-neutral-paths.feature ══════════════════
  {
    name: "command-core/02 work:validate returns findings whose paths are raw absolutes",
    async run() {
      const { repo, workDir } = await makeRepo();
      try {
        await milestone(workDir, { number: "08", slug: "cli-command-core", status: "in-progress", title: "CLI command core" });
        // a story whose folder slug disagrees with its frontmatter slug → a finding
        const storyDir = path.join(workDir, "08_milestone_cli-command-core", "stories", "00_story_folder-slug");
        await mkdir(path.join(storyDir, "tasks"), { recursive: true });
        await writeFile(
          path.join(storyDir, "STORY.md"),
          frontmatter({ type: "story", number: "00", slug: "frontmatter-slug", status: "in-progress", title: '"Mismatched"', parent: "8", created: "2026-06-19", updated: "2026-06-19" }),
          "utf8"
        );
        const ctx = await ctxFor(repo);

        const result = await invoke("work:validate", {}, ctx);
        assert.ok(Array.isArray(result.findings), "the result is a findings envelope");
        assert.ok(result.findings.length >= 1, "at least one finding");
        for (const finding of result.findings) {
          assert.ok("path" in finding && "problem" in finding, "each finding has a path and a problem");
        }
        const slugFinding = result.findings.find((f) => /slug/.test(f.problem));
        assert.ok(slugFinding, "a finding names the slug problem");
        // RAW ABSOLUTE, OS-native — the command did NO projection.
        const expected = path.join(storyDir, "STORY.md");
        assert.equal(slugFinding.path, expected, "the finding path is the real on-disk path, unprojected");
        assert.ok(path.isAbsolute(slugFinding.path), "the finding path is absolute");
        // not project-root-relative
        assert.ok(slugFinding.path.startsWith(ctx.workspace.projectRoot), "the path is NOT projectRoot-relative (it contains the root)");
        // not forward-slashed on Windows (it equals path.join, which uses OS sep)
        if (path.sep === "\\") {
          assert.ok(slugFinding.path.includes("\\"), "on Windows the raw path contains backslashes (not forward-slashed)");
        }
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    },
  },
  {
    name: "command-core/02 a clean stream returns an empty findings envelope",
    async run() {
      const { repo, workDir } = await makeRepo();
      try {
        await milestone(workDir, { number: "08", slug: "cli-command-core", status: "in-progress", title: "CLI command core" });
        await story(workDir, "08_milestone_cli-command-core", { number: "00", slug: "command-core", status: "in-progress", title: "The command core", parent: "8" });
        const ctx = await ctxFor(repo);

        const result = await invoke("work:validate", {}, ctx);
        assert.deepEqual(result, { findings: [] }, "a clean stream is an empty findings envelope");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    },
  },
  {
    name: "command-core/02 an unresolved scope yields an empty findings envelope, not an error",
    async run() {
      const { repo, workDir } = await makeRepo();
      try {
        // well-formed under every milestone
        await milestone(workDir, { number: "08", slug: "cli-command-core", status: "in-progress", title: "CLI command core" });
        await story(workDir, "08_milestone_cli-command-core", { number: "00", slug: "command-core", status: "in-progress", title: "The command core", parent: "8" });
        const ctx = await ctxFor(repo);

        // Scope "99" matches nothing. This leg asserted an EMPTY envelope — the filter semantics,
        // stated as "no match is not a failure". TECH_DEBT item 11 (`c1c5e4bd`) measured what that
        // actually shipped as: `aof work validate 999` printed "PASS — 999 is well-formed" and
        // exited 0 for a ref that does not exist, which is the worst answer of the three. A
        // `scope-not-found` finding now lands on the additive leaf instead, so the filter semantics
        // survive for a scope that DOES match and only the empty match's rendering changed.
        //
        // The leg is amended to the shipped contract rather than the other way round: nothing was
        // validated, so reporting a pass would be the defect. (The command still resolves and still
        // returns an envelope — it is a finding, not a throw.)
        const result = await invoke("work:validate", { scope: "99" }, ctx);
        assert.equal(result.findings.length, 1, "an unresolved scope yields a finding, not a silent pass");
        assert.match(result.findings[0].problem, /^scope-not-found: "99" resolves to no work item/u, "…naming the scope and saying that nothing was validated");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    },
  },
  {
    name: "command-core/02 work:validate narrows to a supplied scope",
    async run() {
      const { repo, workDir } = await makeRepo();
      try {
        // a malformed item under milestone 03 and one under milestone 04
        await milestone(workDir, { number: "03", slug: "m-three", status: "in-progress", title: "Three" });
        await milestone(workDir, { number: "04", slug: "m-four", status: "in-progress", title: "Four" });
        const badThree = path.join(workDir, "03_milestone_m-three", "stories", "00_story_bad-three");
        const badFour = path.join(workDir, "04_milestone_m-four", "stories", "00_story_bad-four");
        for (const [dir, slug, parent] of [[badThree, "wrong-three", "3"], [badFour, "wrong-four", "4"]]) {
          await mkdir(path.join(dir, "tasks"), { recursive: true });
          await writeFile(
            path.join(dir, "STORY.md"),
            frontmatter({ type: "story", number: "00", slug, status: "in-progress", title: '"Bad"', parent, created: "2026-06-19", updated: "2026-06-19" }),
            "utf8"
          );
        }
        const ctx = await ctxFor(repo);

        const result = await invoke("work:validate", { scope: "03" }, ctx);
        assert.ok(result.findings.length >= 1, "in-scope findings reported");
        assert.ok(result.findings.every((f) => f.path.includes("m-three")), "only findings under milestone 03 are reported");
        assert.ok(!result.findings.some((f) => f.path.includes("m-four")), "findings under milestone 04 are not reported");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    },
  },
  {
    name: "command-core/02 work:next returns a NextResult whose path is a raw absolute",
    async run() {
      const { repo, workDir } = await makeRepo();
      try {
        await milestone(workDir, { number: "08", slug: "cli-command-core", status: "in-progress", title: "CLI command core" });
        const storyDir = await story(workDir, "08_milestone_cli-command-core", { number: "00", slug: "command-core", status: "in-progress", title: "The command core", parent: "8" });
        const ctx = await ctxFor(repo);

        const result = await invoke("work:next", {}, ctx);
        // the next item's ref, type, status, slug, and state
        for (const key of ["ref", "type", "status", "slug", "state"]) {
          assert.ok(key in result, `the result carries ${key}`);
        }
        // path is the raw absolute item directory, unprojected
        assert.equal(result.path, storyDir, "the next path is the real on-disk directory, unprojected");
        assert.ok(path.isAbsolute(result.path), "the next path is absolute");
        assert.ok(result.path.startsWith(ctx.workspace.projectRoot), "the path is NOT projectRoot-relative");
        if (path.sep === "\\") {
          assert.ok(result.path.includes("\\"), "on Windows the raw path is not forward-slashed");
        }
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    },
  },
  {
    name: "command-core/02 work:list returns the whole stream with dir exactly as listStream emits it",
    async run() {
      const { repo, workDir } = await makeRepo();
      try {
        await milestone(workDir, { number: "08", slug: "cli-command-core", status: "in-progress", title: "CLI command core" });
        await story(workDir, "08_milestone_cli-command-core", { number: "00", slug: "command-core", status: "in-progress", title: "The command core", parent: "8" });
        const ctx = await ctxFor(repo);

        const result = await invoke("work:list", {}, ctx);
        const direct = await listStream(workDir);
        // The full work-stream array, `dir` exactly as listStream produces — unwrapped and
        // unprojected. m43 / story 06 (ADR-005) moved this command onto the cache-first seam,
        // so the rows are no longer listStream's OBJECT; the guarantee this assertion holds is
        // that for a stream the cache says nothing about they are listStream's VALUES, plus the
        // answering-side stamp and nothing else. Strip the stamp and the two documents are
        // identical, which is a sharper statement than the deep-equal it replaces.
        for (const row of result) assertAnswersFrom(row, "disk", `${row.ref} (nothing is cached here)`);
        const stripped = result.map(({ answeredFrom, reportedBy, syncedAt, ...row }) => row); // eslint-disable-line no-unused-vars
        assert.deepEqual(stripped, direct, "the result is the full listStream array, unwrapped + unprojected");
        for (const row of result) {
          // forward-slashed absolute, neither cwd- nor projectRoot-relative
          assert.ok(!row.dir.includes("\\"), "each dir is forward-slashed (as listStream emits)");
          assert.ok(row.dir.includes(workDir.replaceAll("\\", "/")), "each dir is the full absolute, not relativised");
        }
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    },
  },

  // ════════════════════════ 03_feedback-write-command.feature ═══════════════
  {
    name: "command-core/03 work:feedback appends one attributed bullet and returns it",
    async run() {
      const { repo, workDir } = await makeRepo();
      try {
        await milestone(workDir, { number: "08", slug: "cli-command-core", status: "in-progress", title: "CLI command core" });
        const storyDir = await story(workDir, "08_milestone_cli-command-core", { number: "00", slug: "command-core", status: "in-progress", title: "The command core", parent: "8" });
        await writeFile(path.join(storyDir, "STATE.md"), "# 00 · State\n\n## Feedback (for retro)\n\n", "utf8");
        const ctx = await ctxFor(repo);

        const result = await invoke("work:feedback", { ref: "08/00", note: "spec was ambiguous on the empty state", actor: "qa" }, ctx);
        assert.equal(result.ok, true, "the result is { ok: true }");
        assert.equal(result.bullet, "- spec was ambiguous on the empty state — Raised by: qa", "result carries the rendered bullet");

        const bullets = bulletsUnderHeading(await readFile(path.join(storyDir, "STATE.md"), "utf8"));
        assert.equal(bullets.length, 1, "exactly one bullet appended under the heading");
        assert.equal(bullets[0], "- spec was ambiguous on the empty state — Raised by: qa");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    },
  },
  {
    name: "command-core/03 a supplied refs pointer is recorded verbatim on the bullet",
    async run() {
      const { repo, workDir } = await makeRepo();
      try {
        await milestone(workDir, { number: "08", slug: "cli-command-core", status: "in-progress", title: "CLI command core" });
        const storyDir = await story(workDir, "08_milestone_cli-command-core", { number: "00", slug: "command-core", status: "in-progress", title: "The command core", parent: "8" });
        await writeFile(path.join(storyDir, "STATE.md"), "## Feedback (for retro)\n\n", "utf8");
        const ctx = await ctxFor(repo);

        const result = await invoke("work:feedback", { ref: "08/00", note: "revisit the chip ramp", actor: "qa", refs: "ADR-002" }, ctx);
        const bullets = bulletsUnderHeading(await readFile(path.join(storyDir, "STATE.md"), "utf8"));
        assert.equal(bullets.length, 1);
        assert.ok(bullets[0].endsWith("Refs: ADR-002"), "the appended bullet ends with the verbatim Refs pointer");
        // three spaces before Refs, em-dash — the canonical template form
        assert.equal(bullets[0], "- revisit the chip ramp — Raised by: qa   Refs: ADR-002");
        assert.equal(result.bullet, bullets[0]);
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    },
  },
  {
    name: "command-core/03 the append creates the verbatim heading when it is absent",
    async run() {
      const { repo, workDir } = await makeRepo();
      try {
        await milestone(workDir, { number: "08", slug: "cli-command-core", status: "in-progress", title: "CLI command core" });
        const storyDir = await story(workDir, "08_milestone_cli-command-core", { number: "00", slug: "command-core", status: "in-progress", title: "The command core", parent: "8" });
        // STATE.md with NO feedback heading
        await writeFile(path.join(storyDir, "STATE.md"), "# 00 · State\n\n## Progress\n\n- [ ] something\n", "utf8");
        const ctx = await ctxFor(repo);

        await invoke("work:feedback", { ref: "08/00", note: "the loading copy reads oddly", actor: "qa" }, ctx);
        const stateText = await readFile(path.join(storyDir, "STATE.md"), "utf8");
        assert.ok(stateText.includes("## Feedback (for retro)"), "the verbatim heading is created");
        assert.ok(stateText.includes("## Progress"), "the existing body is preserved");
        const bullets = bulletsUnderHeading(stateText);
        assert.equal(bullets.length, 1, "exactly one bullet appended under it");
        assert.equal(bullets[0], "- the loading copy reads oddly — Raised by: qa");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    },
  },
  {
    name: "command-core/03 a non-exact ref fails rather than writing to a slug-matched item",
    async run() {
      const { repo, workDir } = await makeRepo();
      try {
        // a milestone whose slug "cli-command-core" a READ would slug-match on free text
        const mDir = await milestone(workDir, { number: "08", slug: "cli-command-core", status: "in-progress", title: "CLI command core" });
        await writeFile(path.join(mDir, "STATE.md"), "## Feedback (for retro)\n\n", "utf8");
        const ctx = await ctxFor(repo);

        const before = await snapshotDir(workDir);
        // a partial/typo'd ref the exact resolver must reject (no slug fallback)
        await assertRejectsWithCode(() => invoke("work:feedback", { ref: "cli-command", note: "should not land", actor: "qa" }, ctx), "ref-not-found");
        const after = await snapshotDir(workDir);
        assert.deepEqual(diffSnapshots(before, after), [], "no bullet is appended to any item");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    },
  },
  {
    name: "command-core/03 feedback targets a milestone or story, and rejects other kinds",
    async run() {
      const { repo, workDir } = await makeRepo();
      try {
        const mDir = await milestone(workDir, { number: "08", slug: "cli-command-core", status: "in-progress", title: "CLI command core" });
        const storyDir = await story(workDir, "08_milestone_cli-command-core", { number: "00", slug: "command-core", status: "in-progress", title: "The command core", parent: "8" });
        const uatDir = await uat(workDir, { number: "09", slug: "acceptance", status: "in-progress", title: "Acceptance" });
        await writeFile(path.join(mDir, "STATE.md"), "## Feedback (for retro)\n\n", "utf8");
        await writeFile(path.join(storyDir, "STATE.md"), "## Feedback (for retro)\n\n", "utf8");
        const ctx = await ctxFor(repo);

        // Examples: 08 → appends to that milestone STATE.md
        await invoke("work:feedback", { ref: "08", note: "a note", actor: "qa" }, ctx);
        assert.equal(bulletsUnderHeading(await readFile(path.join(mDir, "STATE.md"), "utf8")).length, 1, "08 appends one bullet to the milestone STATE.md");

        // 08/00 → appends to that story STATE.md
        await invoke("work:feedback", { ref: "08/00", note: "a note", actor: "qa" }, ctx);
        assert.equal(bulletsUnderHeading(await readFile(path.join(storyDir, "STATE.md"), "utf8")).length, 1, "08/00 appends one bullet to the story STATE.md");

        // 09 (uat) → rejected as unsupported-target, appending nothing
        const before = await snapshotDir(uatDir);
        await assertRejectsWithCode(() => invoke("work:feedback", { ref: "09", note: "a note", actor: "qa" }, ctx), "unsupported-target");
        assert.deepEqual(diffSnapshots(before, await snapshotDir(uatDir)), [], "the uat session is unchanged (nothing appended)");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    },
  },
  {
    name: "command-core/03 a missing required field is rejected before any write",
    async run() {
      const { repo, workDir } = await makeRepo();
      try {
        await milestone(workDir, { number: "08", slug: "cli-command-core", status: "in-progress", title: "CLI command core" });
        const storyDir = await story(workDir, "08_milestone_cli-command-core", { number: "00", slug: "command-core", status: "in-progress", title: "The command core", parent: "8" });
        await writeFile(path.join(storyDir, "STATE.md"), "## Feedback (for retro)\n\n", "utf8");
        const ctx = await ctxFor(repo);

        const before = await snapshotDir(workDir);
        // Examples: ref "08/00" and no note → missing-note ; note "a note" and no ref → missing-ref
        await assertRejectsWithCode(() => invoke("work:feedback", { ref: "08/00" }, ctx), "missing-note");
        await assertRejectsWithCode(() => invoke("work:feedback", { note: "a note" }, ctx), "missing-ref");
        const after = await snapshotDir(workDir);
        assert.deepEqual(diffSnapshots(before, after), [], "no bullet is appended to any item");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    },
  },
  {
    name: "command-core/03 capture writes only the raw ledger and target STATE projection",
    async run() {
      const { repo, workDir } = await makeRepo();
      try {
        await milestone(workDir, { number: "08", slug: "cli-command-core", status: "in-progress", title: "CLI command core" });
        const storyDir = await story(workDir, "08_milestone_cli-command-core", { number: "00", slug: "command-core", status: "in-progress", title: "The command core", parent: "8" });
        await writeFile(path.join(storyDir, "STATE.md"), "## Feedback (for retro)\n\n", "utf8");
        const ctx = await ctxFor(repo);

        const before = await snapshotDir(workDir);
        await invoke("work:feedback", { ref: "08/00", note: "only-write check", actor: "qa" }, ctx);
        const after = await snapshotDir(workDir);

        assert.deepEqual(
          diffSnapshots(before, after).sort(),
          [path.join(storyDir, "FEEDBACK.ndjson"), path.join(storyDir, "STATE.md")].sort(),
          "only the immutable raw ledger and story STATE projection change",
        );
        // record-doc frontmatter + status unchanged
        const storyBefore = before.get(path.join(storyDir, "STORY.md"));
        const storyAfter = after.get(path.join(storyDir, "STORY.md"));
        assert.equal(storyBefore, storyAfter, "the item's record-doc frontmatter and status are unchanged");
      } finally {
        await rm(repo, { recursive: true, force: true });
      }
    },
  },
];
