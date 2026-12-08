import { defaultWorkspace as _aofWorkspace } from "aof/workspace-services";
import { defaultApplication as _aofApplication } from "aof/default-application";
// The ITEM STATUS LIFECYCLE (2026-08-16) — the forward half the stream never had.
//
// THE DEFECT. Nothing in the codebase could write a status forward: `rollbackItemStatus`
// wrote BACK on failure, `migrate` inferred one at import, and every other transition was
// prose in the command bundles ("set `STORY.md` frontmatter `status`: in-progress when
// build starts") filed under bookkeeping AFTER the process steps. So an item read
// `not-started` for the entire time it was being built — a lie the board, the fleet and
// `aof work next` all consumed — and the failure rollback was a permanent no-op, because it
// refuses any from-state that is not `in-progress` and nothing ever put an item there.
//
// What is proved here, in four groups:
//   (a) THE WRITER (work.mjs:setItemStatus) — every declared edge succeeds and touches only
//       `status` + `updated`; an undeclared edge, the self-edge an at-least-once redelivery
//       asks for, a `done` (terminal) from-state, an `expectFrom` miss and an unknown word
//       are each refused CODED, writing nothing.
//   (b) THE RUN MINT (effects/table.mjs's run.started reactor) — minting a run moves the
//       item to in-progress with no prose and no caller cooperation, and a second mint's
//       redelivery is idempotent. This is the automatic start.
//   (c) THE DOOR (work:status) — the read face reports status + legal moves; the write face
//       moves one edge, refuses an illegal one, and refuses a typo'd ref rather than
//       writing to a plausible neighbour.
//   (d) THE PHASE DOOR (work:continue/refine) — opening a LOCAL act starts the item, and
//       `verify` does not (its move is the acceptance judgement at the END of its phase).
import assert from "node:assert/strict";
import { mkdtemp, rm, mkdir, writeFile, readFile, readdir, realpath } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { appendRegressionRow, regressionRecordPath } from "@aof/work/regression-record";
import { createItemStatusCommand } from "@aof/work/commands/item-status";
const setItemStatus = _aofWorkspace.work.setItemStatus;
const rollbackItemStatus = _aofWorkspace.work.rollbackItemStatus;
const loadWorkspace = _aofWorkspace.work.loadWorkspace;
// The lifecycle TABLE lives with the frozen five words it keys on (ADR-009/F); work.mjs is
// the writer that imports it.
import { itemStatusEdges, ITEM_STATUS_EDGES } from "@aof/work/lifecycle";
const transitionRunStart = _aofApplication.execution.transitions.transitionRunStart;
const invoke = _aofApplication.invoke;

// A multi-key record doc with `status` and `updated` as INTERIOR keys, so "only these two
// lines change" is exercised against neighbours on both sides.
function specDoc(status, { updated = "2026-08-01" } = {}) {
  return [
    "---",
    "type: milestone",
    "number: 70",
    "slug: lifecycle",
    'title: "Lifecycle"',
    `status: ${status}`,
    `updated: ${updated}`,
    "created: 2026-08-01",
    "depends: []",
    "---",
    "# 70 · Lifecycle",
    "",
    "Body line one — must stay byte-identical.",
    "Body line two.",
    "",
  ].join("\n");
}

function storyDoc(status) {
  return [
    "---",
    "type: story",
    "number: 00",
    "slug: lane",
    "parent: 70",
    'title: "Lane"',
    `status: ${status}`,
    "created: 2026-08-01",
    "updated: 2026-08-01",
    "---",
    "# 70/00 · Lane",
    "",
  ].join("\n");
}

// A hermetic fixture: its own AOF_GLOBAL_HOME (the withItemLockFixture discipline — the
// projection store AND the effects journal live under it, so no lane ever writes into the
// real `~/.aof`), a real workspace, and a milestone with one story.
async function buildFixture({ status = "not-started", storyStatus = "not-started" } = {}) {
  // realpath the root: macOS's os.tmpdir() is a symlink, and a path-derived workspaceId
  // must agree with every other derivation of it.
  const tmp = await realpath(await mkdtemp(path.join(os.tmpdir(), "aof-status-lifecycle-")));
  const home = path.join(tmp, "home");
  const root = path.join(tmp, "repo");
  const aofDir = path.join(root, ".aof");
  const workDir = path.join(root, "wiki", "work");
  const mDir = path.join(workDir, "70_milestone_lifecycle");
  const sDir = path.join(mDir, "stories", "00_story_lane");
  await mkdir(home, { recursive: true });
  await mkdir(aofDir, { recursive: true });
  await mkdir(sDir, { recursive: true });
  await writeFile(
    path.join(aofDir, "aof.config.json"),
    `${JSON.stringify({ name: "fixture", work: { dir: "./wiki/work" } }, null, 2)}\n`,
    "utf8",
  );
  await writeFile(path.join(mDir, "SPEC.md"), specDoc(status), "utf8");
  await writeFile(path.join(sDir, "STORY.md"), storyDoc(storyStatus), "utf8");
  const env = { AOF_GLOBAL_HOME: home };
  const workspace = await loadWorkspace(root, undefined, { env });
  return {
    root: tmp,
    env,
    workspace,
    // The command ctx every face gets from the registry, pinned at the fixture's home.
    ctx: { workspace, globalWorkStoreOptions: { env }, effectsJournalOptions: { env } },
    mDir,
    sDir,
    specPath: path.join(mDir, "SPEC.md"),
    storyPath: path.join(sDir, "STORY.md"),
    item: { ref: "70", dir: mDir, type: "milestone" },
    story: { ref: "70/00", dir: sDir, type: "story" },
  };
}

function frontmatterPairs(text) {
  const block = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!block) return [];
  return block[1].split(/\r?\n/).map((line) => {
    const kv = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    return kv ? [kv[1], kv[2]] : ["", line];
  });
}

function bodyOf(text) {
  const block = text.match(/^---\r?\n[\s\S]*?\r?\n---/);
  return block ? text.slice(block[0].length) : text;
}

async function assertRejectsWithCode(fn, code) {
  let caught = null;
  try {
    await fn();
  } catch (error) {
    caught = error;
  }
  assert.ok(caught, `expected a thrown error with code "${code}"`);
  assert.equal(caught.code, code, `the error carries code "${code}" (got "${caught?.code}": ${caught?.message})`);
}

export const workItemStatusLifecycleTests = [
  // ══════════════════════════════════════════════════════════ (a) THE WRITER ══
  {
    name: "item-status/writer: every declared lifecycle edge succeeds, changing ONLY the status and updated lines",
    async run() {
      for (const [from, targets] of Object.entries(ITEM_STATUS_EDGES)) {
        for (const to of targets) {
          const { root, item, specPath } = await buildFixture({ status: from });
          try {
            const before = await readFile(specPath, "utf8");
            const result = await setItemStatus(item, to, { now: "2026-08-16T10:00:00.000Z" });
            assert.deepEqual(result, { ref: "70", status: to, from }, `${from} → ${to} returns the move`);

            const after = await readFile(specPath, "utf8");
            const beforePairs = frontmatterPairs(before);
            const afterPairs = frontmatterPairs(after);
            assert.equal(afterPairs.length, beforePairs.length, "no key is added or removed");
            for (const [index, [key, value]] of afterPairs.entries()) {
              const [beforeKey, beforeValue] = beforePairs[index];
              assert.equal(key, beforeKey, "key order is preserved");
              if (key === "status") assert.equal(value, to, "the status line carries the target");
              else if (key === "updated") assert.equal(value, "2026-08-16", "updated is stamped with the move's DATE");
              else assert.equal(value, beforeValue, `${key} is byte-unchanged`);
            }
            assert.equal(bodyOf(after), bodyOf(before), "the body is byte-unchanged");
            // Atomic write: no temp artefact is left behind.
            const leftovers = (await readdir(path.dirname(specPath))).filter((name) => name.includes(".tmp-"));
            assert.deepEqual(leftovers, [], "the write leaves no .tmp- artefact");
          } finally {
            await rm(root, { recursive: true, force: true });
          }
        }
      }
    },
  },
  {
    name: "item-status/writer: an undeclared edge, the self-edge and a done from-state are each refused status-edge-not-applicable, writing nothing",
    async run() {
      // not-started → in-review skips the build; done is terminal; the self-edge is what an
      // at-least-once redelivery asks for and is how idempotence is expressed.
      for (const [from, to] of [
        ["not-started", "in-review"],
        // The guard that matters: an item nobody started, and a blocked one, cannot be
        // accepted by a single move. (in-progress → done IS legal — a milestone, uat, spike
        // or chore is accepted without ever being authored `in-review`.)
        ["not-started", "done"],
        ["blocked", "done"],
        ["blocked", "in-review"],
        ["done", "in-progress"],
        ["done", "not-started"],
        ["in-progress", "in-progress"],
        ["done", "done"],
      ]) {
        const { root, item, specPath } = await buildFixture({ status: from });
        try {
          const before = await readFile(specPath, "utf8");
          await assertRejectsWithCode(() => setItemStatus(item, to), "status-edge-not-applicable");
          assert.equal(await readFile(specPath, "utf8"), before, `${from} → ${to} wrote nothing`);
        } finally {
          await rm(root, { recursive: true, force: true });
        }
      }
    },
  },
  {
    name: "item-status/writer: a word outside the lifecycle vocabulary is refused invalid-status, and the refusal names the legal values",
    async run() {
      const { root, item, specPath } = await buildFixture({ status: "not-started" });
      try {
        const before = await readFile(specPath, "utf8");
        let caught = null;
        try {
          await setItemStatus(item, "started");
        } catch (error) {
          caught = error;
        }
        assert.equal(caught?.code, "invalid-status");
        for (const word of ["not-started", "in-progress", "blocked", "in-review", "done"]) {
          assert.ok(caught.message.includes(word), `the refusal names "${word}"`);
        }
        assert.equal(await readFile(specPath, "utf8"), before, "an invalid target wrote nothing");
      } finally {
        await rm(root, { recursive: true, force: true });
      }
    },
  },
  {
    name: "item-status/writer: expectFrom narrows the door — a caller's act cannot drag an item back from a state it does not cover",
    async run() {
      // The run.started reactor's own bound: in-progress only from not-started|blocked, so a
      // mint against an item already in-review must not reopen it.
      const { root, item, specPath } = await buildFixture({ status: "in-review" });
      try {
        const before = await readFile(specPath, "utf8");
        await assertRejectsWithCode(
          () => setItemStatus(item, "in-progress", { expectFrom: ["not-started", "blocked"] }),
          "status-edge-not-applicable",
        );
        assert.equal(await readFile(specPath, "utf8"), before, "the expectFrom miss wrote nothing");
        // …while the SAME move without the narrowing is a declared edge and succeeds.
        await setItemStatus(item, "in-progress");
        assert.match(await readFile(specPath, "utf8"), /^status: in-progress$/m);
      } finally {
        await rm(root, { recursive: true, force: true });
      }
    },
  },
  {
    name: "item-status/writer: the rollback face keeps its hard bound — it cannot write forward, and its result contract is unchanged",
    async run() {
      const { root, item, specPath } = await buildFixture({ status: "in-progress" });
      try {
        await assertRejectsWithCode(() => rollbackItemStatus(item, "in-review"), "forbidden-rollback");
        await assertRejectsWithCode(() => rollbackItemStatus(item, "done"), "forbidden-rollback");
        assert.match(await readFile(specPath, "utf8"), /^status: in-progress$/m, "a forbidden target wrote nothing");
        const before = await readFile(specPath, "utf8");
        assert.deepEqual(await rollbackItemStatus(item, "not-started"), { ref: "70", status: "not-started" });
        // The rollback does NOT stamp `updated` (its "only the status field changes" bound).
        const after = await readFile(specPath, "utf8");
        assert.equal(after, before.replace("status: in-progress", "status: not-started"), "only the status line moved");
      } finally {
        await rm(root, { recursive: true, force: true });
      }
    },
  },
  {
    name: "item-status/writer: itemStatusEdges answers the legal moves, and done is terminal",
    async run() {
      assert.deepEqual(itemStatusEdges("not-started"), ["in-progress", "blocked"]);
      assert.deepEqual(itemStatusEdges("done"), [], "done is terminal");
      assert.deepEqual(itemStatusEdges(undefined), [], "an item with no status has no legal move");
      assert.deepEqual(itemStatusEdges("nonsense"), [], "an unknown status has no legal move");
    },
  },

  // ═══════════════════════════════════════════════════════ (b) THE RUN MINT ══
  {
    name: "item-status/run-mint: minting a run moves its item not-started → in-progress through the ledger, with no caller cooperation",
    async run() {
      const { root, ctx, story, storyPath } = await buildFixture();
      try {
        assert.match(await readFile(storyPath, "utf8"), /^status: not-started$/m, "the fixture starts not-started");
        const { record, effects } = await transitionRunStart(
          story,
          { sessionId: "sess-lifecycle", brief: {}, now: "2026-08-16T11:00:00.000Z" },
          { workspace: ctx.workspace, journalOptions: ctx.effectsJournalOptions, publisherOptions: ctx },
        );
        assert.equal(record.state, "running", "the run is minted running");
        assert.match(await readFile(storyPath, "utf8"), /^status: in-progress$/m, "the item is in-progress the moment the run exists");
        const advance = effects.find((effect) => effect.key === "advance-status");
        assert.ok(advance, "the run.started cascade includes the advance-status step");
      } finally {
        await rm(root, { recursive: true, force: true });
      }
    },
  },
  {
    name: "item-status/run-mint: a mint against an item already in-progress is a no-op, not a second write (at-least-once idempotence)",
    async run() {
      const { root, ctx, story, storyPath } = await buildFixture({ storyStatus: "in-progress" });
      try {
        const before = await readFile(storyPath, "utf8");
        await transitionRunStart(
          story,
          { sessionId: "sess-again", brief: {}, now: "2026-08-16T11:05:00.000Z" },
          { workspace: ctx.workspace, journalOptions: ctx.effectsJournalOptions, publisherOptions: ctx },
        );
        assert.equal(await readFile(storyPath, "utf8"), before, "the record doc is byte-unchanged");
      } finally {
        await rm(root, { recursive: true, force: true });
      }
    },
  },

  // ══════════════════════════════════════════════════════════ (c) THE DOOR ══
  {
    name: "item-status/door: `work:status <ref>` reads the current status and the item's legal next moves",
    async run() {
      const { root, ctx } = await buildFixture({ status: "in-progress" });
      try {
        const result = await invoke("work:status", { ref: "70" }, ctx);
        assert.equal(result.status, "in-progress");
        assert.deepEqual(result.edges, ["in-review", "done", "blocked", "not-started"]);
        assert.ok(!result.moved, "the read face moves nothing");
      } finally {
        await rm(root, { recursive: true, force: true });
      }
    },
  },
  // 168/00 task 00, R2 (E4–E7) — a prototype answers and moves through ITS OWN four-word table at the
  // door, and the governed five never gain one of its words (168/ADR-003).
  {
    name: "item-status/door: 168/00 a prototype lists its own legal moves, reopens from done, and refuses a governed word coded",
    async run() {
      const { root, ctx, mDir, specPath } = await buildFixture({ status: "in-progress" });
      const pDir = path.join(path.dirname(mDir), "169_prototype_csv-importer");
      const pPath = path.join(pDir, "PROTOTYPE.md");
      try {
        await mkdir(pDir);
        await writeFile(pPath, "---\ntype: prototype\nnumber: 169\nslug: csv-importer\ntitle: \"CSV importer\"\nstatus: active\ncreated: 2026-10-22\nupdated: 2026-10-22\n---\n# 169 · CSV importer\n", "utf8");
        const read = await invoke("work:status", { ref: "169" }, ctx);
        assert.deepEqual([read.status, read.edges], ["active", ["paused", "done", "abandoned"]]);
        const done = await invoke("work:status", { ref: "169", status: "done", now: "2026-10-22T12:00:00.000Z" }, ctx);
        assert.deepEqual([done.moved, done.status, done.edges], [true, "done", ["active"]], "a prototype's done is not gated as an acceptance");
        const reopened = await invoke("work:status", { ref: "169", status: "active", now: "2026-10-23T09:00:00.000Z" }, ctx);
        assert.equal(reopened.status, "active");
        assert.match(await readFile(pPath, "utf8"), /^updated: 2026-10-23$/m, "the reopen stamps updated");
        const before = await readFile(pPath, "utf8");
        await assertRejectsWithCode(() => invoke("work:status", { ref: "169", status: "in-review" }, ctx), "status-edge-not-applicable");
        assert.equal(await readFile(pPath, "utf8"), before, "the refused move wrote nothing");
        const spec = await readFile(specPath, "utf8");
        await assertRejectsWithCode(() => invoke("work:status", { ref: "70", status: "paused" }, ctx), "status-edge-not-applicable");
        assert.equal(await readFile(specPath, "utf8"), spec, "a milestone never takes a prototype word");
      } finally {
        await rm(root, { recursive: true, force: true });
      }
    },
  },
  {
    name: "item-status/door: `work:status <ref> <status>` moves one legal edge and reports the from-state; an illegal move is refused coded",
    async run() {
      const { root, ctx, storyPath } = await buildFixture({ storyStatus: "in-progress" });
      try {
        const moved = await invoke("work:status", { ref: "70/00", status: "in-review", now: "2026-08-16T12:00:00.000Z" }, ctx);
        assert.equal(moved.moved, true);
        assert.equal(moved.from, "in-progress");
        assert.equal(moved.status, "in-review");
        assert.match(await readFile(storyPath, "utf8"), /^status: in-review$/m);
        assert.match(await readFile(storyPath, "utf8"), /^updated: 2026-08-16$/m, "the move stamps updated");

        // in-review → not-started is not a declared edge: refused, nothing written.
        const before = await readFile(storyPath, "utf8");
        await assertRejectsWithCode(() => invoke("work:status", { ref: "70/00", status: "not-started" }, ctx), "status-edge-not-applicable");
        assert.equal(await readFile(storyPath, "utf8"), before, "the refused move wrote nothing");
      } finally {
        await rm(root, { recursive: true, force: true });
      }
    },
  },
  {
    name: "item-status/door: the WRITE resolves by exact ref — a typo'd/partial ref is refused rather than moving a plausible neighbour",
    async run() {
      const { root, ctx, specPath, storyPath } = await buildFixture({ status: "in-progress", storyStatus: "in-progress" });
      try {
        const specBefore = await readFile(specPath, "utf8");
        const storyBefore = await readFile(storyPath, "utf8");
        // "lifecycle" is a slug the READ resolver would happily match.
        await assertRejectsWithCode(() => invoke("work:status", { ref: "lifecycle", status: "in-review" }, ctx), "ref-not-found");
        assert.equal(await readFile(specPath, "utf8"), specBefore, "the milestone is untouched");
        assert.equal(await readFile(storyPath, "utf8"), storyBefore, "the story is untouched");
        // …while the same free text IS resolvable by the read face.
        assert.equal((await invoke("work:status", { ref: "lifecycle" }, ctx)).ref, "70");
      } finally {
        await rm(root, { recursive: true, force: true });
      }
    },
  },

  // ═══════════════════════════════════════════════════ (d) THE PHASE DOOR ══
  {
    name: "item-status/phase-door: opening a LOCAL continue/refine starts the item; verify does not (its move is the acceptance judgement)",
    async run() {
      for (const { phase, expected } of [
        { phase: "continue", expected: "in-progress" },
        { phase: "refine", expected: "in-progress" },
        { phase: "verify", expected: "in-review" },
      ]) {
        const { root, ctx, storyPath } = await buildFixture({ storyStatus: phase === "verify" ? "in-review" : "not-started" });
        try {
          const result = await invoke(`work:${phase}`, { ref: "70/00" }, ctx);
          assert.equal(result.where, "local", "an item with no prior run continues here");
          assert.match(await readFile(storyPath, "utf8"), new RegExp(`^status: ${expected}$`, "m"), `${phase} left the item ${expected}`);
          if (phase !== "verify") assert.equal(result.statusMoved, true, `${phase} reports the move it made`);
          else assert.equal(result.statusMoved, undefined, "verify makes no status move at the door");
        } finally {
          await rm(root, { recursive: true, force: true });
        }
      }
    },
  },
  {
    name: "item-status/phase-door: a status that cannot move never fails the act — the door still answers WHERE",
    async run() {
      const { root, ctx, storyPath } = await buildFixture({ storyStatus: "in-review" });
      try {
        const result = await invoke("work:continue", { ref: "70/00" }, ctx);
        assert.equal(result.where, "local", "the act is still answered");
        assert.equal(result.statusMoved, false, "the refused move is reported as data, not thrown");
        assert.equal(result.statusCode, "status-edge-not-applicable");
        assert.match(await readFile(storyPath, "utf8"), /^status: in-review$/m, "an in-review item is not dragged back to the bench");
      } finally {
        await rm(root, { recursive: true, force: true });
      }
    },
  },
];

// ══════════════ 222/03 — THE CODE-REVIEW DOOR at a story's `done` (ADR-004) ══════════════
//
// Every row drives the REAL `work:status`
// command over a hermetic fixture with its own `AOF_GLOBAL_HOME`, with run records written through the
// application's own run store — the same records the loop and a hand-run `aof:review` write.
//
// Task 00 (R1) — a story owes a code review when settings carry `work.agents.codeReview`, or when the
// loop run that built its current change had code review on; without a clean pass for that change its
// `done` is refused `code-review-missing`. Task 01 (R2) — `--skip-code-review "<reason>"` is the
// operator's skip for one story, with a reason written into its record; refused without one, and on a
// milestone ref. The installed verify procedures pass the skip through and never take it themselves.
const git = promisify(execFile);
const runs = _aofApplication.execution.runs;
const itemStatus = _aofApplication.work.commandTools.itemStatus;
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

const LOOP = "c0de0000-0000-4000-8000-000000000222";
const COMMIT = "a1b2c3d4e5f60718293a4b5c6d7e8f9012345678";
const instant = (minute) => `2026-12-07T10:${String(minute).padStart(2, "0")}:00.000Z`;

const reviewSpecDoc = (status) => [
  "---", "type: milestone", "number: 22", "slug: review", 'title: "Review"',
  `status: ${status}`, "created: 2026-12-01", "updated: 2026-12-01", "depends: []", "---",
  "# 22 · Review", "",
].join("\n");
const reviewStoryDoc = (number, status) => [
  "---", "type: story", `number: ${number}`, `slug: s${number}`, "parent: 22", `title: "Story ${number}"`,
  `status: ${status}`, "created: 2026-12-01", "updated: 2026-12-01", "---",
  `# 22/${number} · Story ${number}`, "",
].join("\n");

async function withReviewFixture({ codeReview = false, status = "in-progress", stories = { "05": "in-review", "06": "in-review" } } = {}, body) {
  const tmp = await realpath(await mkdtemp(path.join(os.tmpdir(), "aof-code-review-door-")));
  const home = path.join(tmp, "home");
  const root = path.join(tmp, "repo");
  const mDir = path.join(root, "wiki", "work", "22_milestone_review");
  await mkdir(home, { recursive: true });
  await mkdir(path.join(root, ".aof"), { recursive: true });
  const work = { dir: "./wiki/work", ...(codeReview ? { agents: { codeReview: {} } } : {}) };
  await writeFile(path.join(root, ".aof", "aof.config.json"), `${JSON.stringify({ name: "fixture", work }, null, 2)}\n`, "utf8");
  await mkdir(mDir, { recursive: true });
  await writeFile(path.join(mDir, "SPEC.md"), reviewSpecDoc(status), "utf8");
  const items = {};
  for (const [number, storyStatus] of Object.entries(stories)) {
    const dir = path.join(mDir, "stories", `${number}_story_s${number}`);
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, "STORY.md"), reviewStoryDoc(number, storyStatus), "utf8");
    items[number] = { ref: `22/${number}`, type: "story", dir };
  }
  await git("git", ["init", "-q", "-b", "main"], { cwd: root });
  await git("git", ["-c", "user.email=fixture@aof.local", "-c", "user.name=fixture", "-c", "commit.gpgsign=false", "commit", "-q", "--allow-empty", "-m", "fixture"], { cwd: root });
  const env = { AOF_GLOBAL_HOME: home };
  const workspace = await loadWorkspace(root, undefined, { env });
  const ctx = { workspace, globalWorkStoreOptions: { env }, effectsJournalOptions: { env } };
  try {
    await body({ root, ctx, mDir, items });
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
}

// A loop continue build, settled done. `codeReview` is the loop declaration's own `{ on, source }`.
async function loopBuild(item, minute, codeReview = null) {
  const loop = { loopRunId: LOOP, scope: "22", phase: "continue", ...(codeReview == null ? {} : { codeReview }) };
  const run = await runs.startRun(item, { brief: { loop }, now: instant(minute) });
  await runs.completeRun(item, { runId: run.runId, outcome: "done", now: instant(minute) });
  return run.runId;
}
// An operator's own build (aof:manual / a hand-run continue): a run with no loop brief.
async function operatorBuild(item, minute) {
  const run = await runs.startRun(item, { brief: {}, now: instant(minute) });
  await runs.completeRun(item, { runId: run.runId, outcome: "done", now: instant(minute) });
  return run.runId;
}
// The loop's independent review of `buildRunId`, with its validated verdict.
async function loopReview(item, minute, buildRunId, verdict) {
  const run = await runs.startRun(item, { brief: { loop: { loopRunId: LOOP, scope: "22", phase: "review" }, codeReview: { buildRunId, pass: 1 } }, now: instant(minute) });
  const blockers = verdict === "blockers"
    ? [{ class: "production-defect", finding: "the door admits a stale pass", file: "src/door.mjs", line: 12, evidence: "ran the fixture" }]
    : [];
  const findings = verdict === "clean" ? [] : [{ severity: verdict === "blockers" ? "blocker" : "important", summary: "a finding" }];
  await runs.recordReviewResult(item, { runId: run.runId, review: { status: "complete", verdict, ref: item.ref, buildRunId, changeId: null, reviewRunId: run.runId, findings, blockers } });
  await runs.completeRun(item, { runId: run.runId, outcome: "done", now: instant(minute) });
  return run.runId;
}
// A hand-run `aof:review`: it mints its run, and a clean close records through the status verb's
// `--reviewed` on the move to in-review; a Blocker closes the run with nothing recorded.
async function handReview(ctx, item, minute, verdict) {
  const run = await runs.startRun(item, { brief: {}, now: instant(minute) });
  if (verdict !== "blockers") await invoke("work:status", { ref: item.ref, status: "in-review", reviewed: verdict, now: instant(minute) }, ctx);
  await runs.completeRun(item, { runId: run.runId, outcome: "done", now: instant(minute) });
  return run.runId;
}

async function refusalOf(fn) {
  try {
    await fn();
  } catch (error) {
    return error;
  }
  assert.fail("expected a refusal");
}
const statusOf = async (item) => (await readFile(path.join(item.dir, "STORY.md"), "utf8")).match(/^status: (.+)$/m)[1];
const moveDone = (ctx, item, extra = {}) => invoke("work:status", { ref: item.ref, status: "done", now: instant(59), ...extra }, ctx);

async function assertRefused(ctx, item, extra = {}) {
  const error = await refusalOf(() => moveDone(ctx, item, extra));
  assert.equal(error.code, itemStatus.CODE_REVIEW_MISSING, error.message);
  assert.equal(await statusOf(item), "in-review", "the story stays in-review");
  return error;
}

export const workCodeReviewDoorTests = [
  // ── task 00 · R1 ──────────────────────────────────────────────────────────────────────────────
  {
    name: "222/03 00 E1 · settings require code review: a green build with no review is refused code-review-missing, naming the story and the remedy",
    run: () => withReviewFixture({ codeReview: true }, async ({ ctx, items }) => {
      await loopBuild(items["05"], 1);
      const error = await assertRefused(ctx, items["05"]);
      assert.match(error.message, /22\/05/u);
      assert.match(error.message, /aof work drive review 22\/05/u, "names running code review as the remedy");
      assert.match(error.message, /--skip-code-review "<reason>"/u, "and the skip with a reason");
      assert.match(error.message, /work\.agents\.codeReview is set/u);
    }),
  },
  {
    name: "222/03 00 E2 · code review off in settings, but the building loop run had code review on: refused",
    run: () => withReviewFixture({ codeReview: false }, async ({ ctx, items }) => {
      const build = await loopBuild(items["05"], 1, { on: true, source: "flag" });
      const error = await assertRefused(ctx, items["05"]);
      assert.match(error.message, new RegExp(`loop run ${build} that built it had code review on`, "u"));
    }),
  },
  {
    name: "222/03 00 E3 · a clean code review for the current change admits the story",
    run: () => withReviewFixture({ codeReview: true }, async ({ ctx, items }) => {
      const build = await loopBuild(items["05"], 1, { on: true, source: "settings" });
      const pass = await loopReview(items["05"], 2, build, "clean");
      const moved = await moveDone(ctx, items["05"]);
      assert.equal(moved.moved, true);
      assert.equal(moved.status, "done");
      assert.equal(moved.codeReview.pass, pass, "the result names the pass that admitted it");
      assert.equal(moved.codeReview.owed, false);
    }),
  },
  {
    name: "222/03 00 E4 · a stale clean pass does not admit a changed story: a hand-run status move is refused",
    run: () => withReviewFixture({ codeReview: true }, async ({ ctx, items }) => {
      const first = await loopBuild(items["05"], 1, { on: true, source: "settings" });
      const pass = await loopReview(items["05"], 2, first, "clean");
      const later = await loopBuild(items["05"], 3, { on: true, source: "settings" });
      const error = await assertRefused(ctx, items["05"]);
      assert.match(error.message, new RegExp(`clean code review \\(run ${pass}\\) was for an earlier change`, "u"));
      assert.match(error.message, new RegExp(`build run ${later}`, "u"));
    }),
  },
  {
    name: "222/03 00 E9 · a run with --no-code-review does not exempt its stories from settings",
    run: () => withReviewFixture({ codeReview: true }, async ({ ctx, items }) => {
      await loopBuild(items["05"], 1, { on: false, source: "flag" });
      const error = await assertRefused(ctx, items["05"]);
      assert.match(error.message, /work\.agents\.codeReview is set/u, "settings still require it");
    }),
  },
  {
    name: "222/03 00 E10 · a clean aof:review of an operator-built story counts as its code review",
    run: () => withReviewFixture({ codeReview: true, stories: { "05": "in-progress" } }, async ({ ctx, items }) => {
      const build = await operatorBuild(items["05"], 1);
      const review = await handReview(ctx, items["05"], 2, "clean");
      const recorded = (await runs.readRuns(items["05"])).find((run) => run.runId === review);
      assert.equal(recorded.brief.reviewResult.verdict, "clean");
      assert.equal(recorded.brief.reviewResult.buildRunId, build, "bound to the story's current change");
      assert.equal(await statusOf(items["05"]), "in-review");
      const moved = await moveDone(ctx, items["05"]);
      assert.equal(moved.status, "done");
      assert.equal(moved.codeReview.pass, review);
    }),
  },
  {
    name: "222/03 00 outline · only a requirement makes a story owe a code review",
    run: async () => {
      const rows = [
        ["no codeReview block and a building run with code review off", { codeReview: false }, async ({ items }) => { await loopBuild(items["05"], 1, { on: false, source: "flag" }); }, "admits"],
        ["no codeReview block and an operator-built story", { codeReview: false }, async ({ items }) => { await operatorBuild(items["05"], 1); }, "admits"],
        ["a codeReview block and a story with only a Blocker-bearing code review", { codeReview: true }, async ({ items }) => {
          const build = await loopBuild(items["05"], 1, { on: true, source: "settings" });
          await loopReview(items["05"], 2, build, "blockers");
        }, "refuses"],
        ["a codeReview block and an operator-built story whose clean aof:review predates its latest change", { codeReview: true, stories: { "05": "in-progress" } }, async ({ ctx, items }) => {
          await operatorBuild(items["05"], 1);
          await handReview(ctx, items["05"], 2, "clean");
          await operatorBuild(items["05"], 3);
        }, "refuses"],
        ["a codeReview block and an operator-built story whose aof:review reported a Blocker", { codeReview: true }, async ({ ctx, items }) => {
          await operatorBuild(items["05"], 1);
          await handReview(ctx, items["05"], 2, "blockers");
        }, "refuses"],
      ];
      for (const [label, options, arrange, answer] of rows) {
        await withReviewFixture(options, async (fixture) => {
          await arrange(fixture);
          if (answer === "admits") {
            const moved = await moveDone(fixture.ctx, fixture.items["05"]);
            assert.equal(moved.status, "done", label);
            assert.equal(moved.codeReview, undefined, `${label}: no code-review answer where none was required`);
          } else {
            await assertRefused(fixture.ctx, fixture.items["05"]);
          }
        });
      }
      // The last row: a codeReview block on a milestone whose stories are all done admits it, with no
      // code-review check of its own (its regression gate is the existing one).
      await withReviewFixture({ codeReview: true, stories: { "05": "done", "06": "done" } }, async ({ ctx, mDir }) => {
        await writeFile(regressionRecordPath(mDir), appendRegressionRow(null, { commit: COMMIT, instant: "2026-12-07T10:00:00Z", scope: "all", result: "green", detail: null }), "utf8");
        const moved = await invoke("work:status", { ref: "22", status: "done" }, ctx);
        assert.equal(moved.status, "done");
        assert.equal(moved.codeReview, undefined, "a milestone adds no code-review check");
      });
    },
  },
  {
    name: "222/03 00 · a hand-run review records only a clean close, on the move to in-review, on its own running run",
    run: () => withReviewFixture({ codeReview: true, stories: { "05": "in-progress" } }, async ({ ctx, items }) => {
      const blocked = await refusalOf(() => invoke("work:status", { ref: "22/05", status: "in-review", reviewed: "blockers" }, ctx));
      assert.equal(blocked.code, "code-review-record-invalid", "a Blocker records nothing");
      const missing = await refusalOf(() => invoke("work:status", { ref: "22/05", status: "in-review", reviewed: "clean" }, ctx));
      assert.equal(missing.code, "code-review-run-missing", "there is no running review run to record on");
      assert.equal(await statusOf(items["05"]), "in-progress", "and nothing moved");
    }),
  },

  // ── task 01 · R2 ──────────────────────────────────────────────────────────────────────────────
  {
    name: "222/03 01 E5 · a skip with a reason accepts the story and writes the reason into its record",
    run: () => withReviewFixture({ codeReview: true }, async ({ ctx, items }) => {
      await loopBuild(items["05"], 1);
      const moved = await moveDone(ctx, items["05"], { skipCodeReview: "reviewed by hand in PR #41" });
      assert.equal(moved.status, "done");
      assert.equal(moved.codeReview.skipped.reason, "reviewed by hand in PR #41");
      const record = await readFile(path.join(items["05"].dir, "STORY.md"), "utf8");
      assert.match(record, /## Code review skipped\n\n- 2026-12-07 · reviewed by hand in PR #41\n/u);
    }),
  },
  {
    name: "222/03 01 E6 · a skip needs a reason: refused, and nothing is accepted",
    run: () => withReviewFixture({ codeReview: true }, async ({ ctx, items }) => {
      await loopBuild(items["05"], 1);
      const error = await refusalOf(() => moveDone(ctx, items["05"], { skipCodeReview: "" }));
      assert.equal(error.code, itemStatus.SKIP_REASON_REQUIRED);
      assert.equal(await statusOf(items["05"]), "in-review");
      assert.doesNotMatch(await readFile(path.join(items["05"].dir, "STORY.md"), "utf8"), /Code review skipped/u);
      // The CLI face passes the flag through verbatim, so a blank reason reaches the same refusal.
      const argv = createItemStatusCommand({}).itemStatusCommand.cli.argv(["22/05", "done"], { skipCodeReview: "   " });
      assert.equal(argv.skipCodeReview, "   ");
      assert.equal(createItemStatusCommand({}).itemStatusCommand.cli.spec.flags.skipCodeReview.type, "string", "no bare switch spelling of a skip");
    }),
  },
  {
    name: "222/03 01 E7 · a milestone ref cannot skip code review: refused naming the stories that owe one, accepting nothing",
    run: () => withReviewFixture({ codeReview: true }, async ({ ctx, items, mDir }) => {
      await loopBuild(items["05"], 1);
      const build = await loopBuild(items["06"], 2);
      await loopReview(items["06"], 3, build, "clean");
      const error = await refusalOf(() => invoke("work:status", { ref: "22", status: "done", skipCodeReview: "<reason>" }, ctx));
      assert.equal(error.code, itemStatus.SKIP_SCOPE);
      assert.deepEqual(error.detail.owing, ["22/05"], "names the story that owes a review, and not the reviewed one");
      assert.match(error.message, /22\/05/u);
      assert.match(await readFile(path.join(mDir, "SPEC.md"), "utf8"), /^status: in-progress$/m, "nothing accepted");
      assert.equal(await statusOf(items["05"]), "in-review");
    }),
  },
  {
    name: "222/03 01 E8 · every installed verify procedure passes the skip through and never takes it under --autonomous",
    run: async () => {
      const sources = [
        "packages/acd/assets/commands/verify.md",
        ".claude/commands/aof/verify.md",
        ".opencode/commands/aof/verify.md",
        ".agents/skills/aof-verify/procedure.md",
      ];
      for (const file of sources) {
        const body = (await readFile(path.join(repoRoot, file), "utf8")).replace(/\s+/gu, " ");
        assert.ok(body.includes('aof work status <story> done --skip-code-review "<reason>"'), `${file}: passes the skip through`);
        assert.ok(body.includes("Never pass `--skip-code-review` yourself"), `${file}: never skips itself`);
        assert.match(body, /`[$]?aof[:-]verify <story> --skip-code-review "<reason>"`/u, `${file}: reports the exact skip command`);
        assert.ok(body.includes("`code-review-skip-scope`"), `${file}: a milestone ref is refused`);
      }
    },
  },
  {
    name: "222/03 01 outline · a skip carries a real reason or is refused",
    run: async () => {
      for (const [reason, accepted] of [["reviewed by hand in PR #41", true], ["   ", false], ["", false]]) {
        await withReviewFixture({ codeReview: true }, async ({ ctx, items }) => {
          await loopBuild(items["05"], 1);
          if (accepted) {
            const moved = await moveDone(ctx, items["05"], { skipCodeReview: reason });
            assert.equal(moved.status, "done");
            assert.match(await readFile(path.join(items["05"].dir, "STORY.md"), "utf8"), new RegExp(`· ${reason}`, "u"));
          } else {
            const error = await refusalOf(() => moveDone(ctx, items["05"], { skipCodeReview: reason }));
            assert.equal(error.code, itemStatus.SKIP_REASON_REQUIRED, `reason ${JSON.stringify(reason)}`);
            assert.equal(await statusOf(items["05"]), "in-review");
          }
        });
      }
    },
  },
];
