// `aof work rescope` (story 257) — the owner's approval that tasks left a story after its build had started.
//
// Real git, the real work store and the application's own commands, on the ratchet's own fixture. The owner is a
// scripted terminal: it records what it was shown and types what the case says. The session keys are blanked in
// the case's environment, because this suite is itself often run by an agent, which the verb refuses.
import { defaultApplication as aof } from "aof/default-application";
import assert from "node:assert/strict";
import { rename, rm } from "node:fs/promises";
import path from "node:path";
import { PassThrough } from "node:stream";
import { createTerminalIo } from "../../../packages/work/src/commands/board-init.mjs";
import { tasksGone } from "@aof/work/commands/rescope";
import { featureText, git, NOBODY, owner as scriptedOwner, ratchetRepo, refusal, SESSION_KEYS } from "../../support/work/ratchet-fixture.mjs";

const STORY = "9/07";
const SLUG = "9-07";
const TEST = "test/app.test.mjs";

const task = (name) => featureText({ scenarios: 2, name });
const owner = (typed = STORY) => scriptedOwner(typed);

// An owner who types the ref after something else has happened in the story's folder.
const ownerAfter = (happens) => { const terminal = owner(); const ask = terminal.ask; return { ...terminal, ask: async (question) => { await happens(); return ask(question); } }; };

async function withStory(body, { status = "not-started", start = true, inside = false } = {}) {
  const fx = await ratchetRepo({
    inside,
    stories: {
      "07": {
        status,
        features: { "tasks/00_import.feature": task("import"), "tasks/01_export.feature": task("export"), "tasks/02_audit.feature": task("audit") },
        files: { [TEST]: 'test("kept", () => {\n  assert.deepEqual(names, ["a", "b"]);\n});\n' },
      },
      "09": { status: "not-started" },
    },
  });
  const ctx = { ...fx.ctx, globalWorkStoreOptions: { env: { ...fx.env, ...NOBODY } } };
  const dir = (story) => path.relative(fx.root, fx.dirs[story]).split(path.sep).join("/");
  const story = {
    ...fx,
    ctx,
    dir: dir("07"),
    file: (name) => path.join(fx.dirs["07"], "tasks", name),
    moveOut: (name) => rename(path.join(fx.dirs["07"], "tasks", name), path.join(fx.dirs["09"], "tasks", name)),
    pin: () => fx.snapshot(SLUG),
    record: () => fx.read(`${dir("07")}/STORY.md`),
    move: (to) => aof.invoke("work:status", { ref: STORY, status: to }, ctx),
    rescope: (terminal, input = {}, extra = {}) => aof.invoke("work:rescope", { ref: STORY, to: "9/09", reason: "The owner split export out", now: "2026-12-31T10:00:00.000Z", ...input }, { ...ctx, ownerTerminal: terminal, ...extra }),
  };
  try {
    if (start) {
      await aof.invoke("work:run-start", { ref: STORY }, ctx);
      await aof.invoke("work:run-complete", { ref: STORY, outcome: "done" }, ctx);
    }
    return await body(story);
  } finally {
    await fx.cleanup();
  }
}

// A refused re-scope leaves the pin and the story's record exactly as they were.
async function refusesAndWritesNothing(story, code, act) {
  const before = [story.pin(), await story.record()];
  const error = await refusal(act());
  assert.equal(error.code, code, error.message);
  assert.deepEqual([story.pin(), await story.record()], before, `${code}: nothing was written`);
  return error;
}

export const workRescopeTests = [
  {
    name: "257 · the owner approves the moved task once, and both later moves pass with no --base",
    run: () => withStory(async (story) => {
      const first = story.pin();
      await story.moveOut("01_export.feature");
      const refused = await refusal(story.move("in-review"));
      assert.equal(refused.code, "ratchet-contract-shrank");
      assert.match(refused.message, /aof work rescope 9\/07 --to <where> --reason/u, "the refusal names the way through");

      const terminal = owner();
      const result = await story.rescope(terminal);
      assert.deepEqual(result.tasks, [{ file: "tasks/01_export.feature", count: 2 }]);
      assert.equal(result.remaining, 4);
      assert.deepEqual(result.refused, []);
      const shown = terminal.shown.join("\n");
      for (const seen of ["tasks/01_export.feature: 2", "9/09 Story 09", "The owner split export out", "What stays: 4", "Type 9/07"]) assert.ok(shown.includes(seen), `the owner saw: ${seen}`);

      assert.notEqual(story.pin(), first);
      assert.equal(story.pin(), result.base);
      assert.equal(git(story.root, "rev-parse", `${story.pin()}^`), first, "the base it replaced stays reachable");
      assert.match(git(story.root, "log", "-1", "--format=%B", story.pin()), /Left: tasks\/01_export\.feature \(2\)\nTo: 9\/09 Story 09\nWhy: The owner split export out/u);
      assert.match(await story.record(), new RegExp(`## Re-scoped\\n\\n- 2026-12-31 · tasks/01_export\\.feature \\(2\\) went to 9/09 Story 09 · The owner split export out · approved by the owner at a terminal · base ${first} → ${result.base}`, "u"));

      assert.equal((await story.move("in-review")).ratchet.base.commit, result.base);
      assert.equal((await story.move("in-progress")).status, "in-progress");
      assert.equal((await story.move("done")).status, "done", "the edge that skips review is measured against it too");
    }),
  },
  {
    name: "257 · the new base is the old one less the approved task, so nothing else the build changed is forgiven",
    run: () => withStory(async (story) => {
      const first = story.pin();
      await story.moveOut("01_export.feature");
      await story.write(TEST, 'test("kept", () => {\n  assert.ok(names.includes("a"));\n});\n');
      const result = await story.rescope(owner());
      assert.equal(git(story.root, "diff", "--name-status", first, result.base), `D\t${story.dir}/tasks/01_export.feature`, "one file left the base and no other changed");
      assert.deepEqual(result.refused, [{ code: "ratchet-closed-set-opened", paths: [TEST] }], "the owner is told what is still refused");
      assert.equal((await refusal(story.move("in-review"))).code, "ratchet-closed-set-opened");
      assert.equal(git(story.root, "diff", "--cached", "--name-only"), "", "the operator's index is untouched");
    }),
  },
  {
    name: "257 · --task approves the named task only, and another missing one still refuses the move",
    run: () => withStory(async (story) => {
      await story.moveOut("01_export.feature");
      await rm(story.file("02_audit.feature"));
      const unknown = await refusesAndWritesNothing(story, "rescope-task-unknown", () => story.rescope(owner(), { task: ["0"] }));
      assert.match(unknown.message, /tasks\/01_export\.feature, tasks\/02_audit\.feature/u, "it lists the tasks that did leave");
      const result = await story.rescope(owner(), { task: "1" });
      assert.deepEqual(result.tasks.map((entry) => entry.file), ["tasks/01_export.feature"]);
      assert.deepEqual(result.refused, [{ code: "ratchet-contract-shrank", paths: ["tasks/02_audit.feature"] }]);
      assert.equal((await refusal(story.move("in-review"))).code, "ratchet-contract-shrank");
      // A second approval narrows the narrowed base.
      assert.deepEqual((await story.rescope(owner(), { to: "dropped" })).refused, []);
      assert.equal((await story.move("in-review")).status, "in-review");
    }),
  },
  {
    name: "257 · an agent's or a loop's session is refused before the question, and so is a shell with no terminal",
    run: () => withStory(async (story) => {
      await story.moveOut("01_export.feature");
      const env = story.ctx.globalWorkStoreOptions.env;
      const sessions = [{ loopDrive: true }, ...SESSION_KEYS.map((key) => ({ globalWorkStoreOptions: { env: { ...env, [key]: "1" } } }))];
      for (const session of sessions) {
        const terminal = owner();
        await refusesAndWritesNothing(story, "rescope-owner", () => story.rescope(terminal, {}, session));
        assert.deepEqual(terminal.shown, [], "nothing was asked");
      }
      await refusesAndWritesNothing(story, "rescope-owner", () => story.rescope({ ...owner(), interactive: false }));
    }),
  },
  {
    name: "257 · anything but the story's ref cancels, and a missing reason or destination is refused",
    run: () => withStory(async (story) => {
      await story.moveOut("01_export.feature");
      for (const typed of ["", "y", "yes", "9/09"]) await refusesAndWritesNothing(story, "rescope-cancelled", () => story.rescope(owner(typed)));
      for (const missing of [{ to: " " }, { reason: "" }]) await refusesAndWritesNothing(story, "rescope-reason-required", () => story.rescope(owner(), missing));
    }),
  },
  {
    name: "257 · a task that is still here, only renamed, or only cut shorter has not left the story",
    run: () => withStory(async (story) => {
      await refusesAndWritesNothing(story, "rescope-nothing-moved", () => story.rescope(owner()));
      await rename(story.file("02_audit.feature"), story.file("01_audit.feature"));
      await story.write(`${story.dir}/tasks/00_import.feature`, featureText({ scenarios: 1, name: "import" }));
      await refusesAndWritesNothing(story, "rescope-nothing-moved", () => story.rescope(owner()));
      assert.deepEqual(tasksGone({ "tasks/00_a.feature": "A", "tasks/01_b.feature": "B", "tasks/02_c.feature": "C" }, { "tasks/00_b.feature": "B2", "tasks/01_z.feature": "C" }), ["tasks/00_a.feature"]);
    }),
  },
  {
    name: "257 · a story measured from its history is pinned by the approval, and one with no base needs none",
    run: async () => {
      await withStory(async (story) => {
        assert.equal(story.pin(), null);
        await story.moveOut("01_export.feature");
        const result = await story.rescope(owner());
        assert.equal(result.replaced, git(story.root, "rev-parse", "HEAD"));
        assert.equal(story.pin(), result.base);
        assert.equal((await story.move("in-review")).status, "in-review");
      }, { status: "in-progress", start: false });
      await withStory(async (story) => {
        await story.moveOut("01_export.feature");
        await refusesAndWritesNothing(story, "rescope-nothing-pinned", () => story.rescope(owner()));
      }, { start: false });
    },
  },
  {
    name: "257 · a missing task that is not where the owner says they went has to be named, and is shown as not found",
    run: () => withStory(async (story) => {
      await story.moveOut("01_export.feature");
      await rm(story.file("02_audit.feature"));
      const terminal = owner();
      const error = await refusesAndWritesNothing(story, "rescope-task-not-there", () => story.rescope(terminal));
      assert.match(error.message, /Not found in 9\/09 Story 09: tasks\/02_audit\.feature\./u);
      assert.deepEqual(terminal.shown, [], "nothing was asked");
      await story.rescope(terminal, { task: ["1", "2"] });
      assert.match(terminal.shown.join("\n"), /tasks\/01_export\.feature: 2 executable scenarios and example rows\n {2}tasks\/02_audit\.feature: 2 executable scenarios and example rows, not found in 9\/09/u);
      assert.match(await story.record(), /tasks\/01_export\.feature \(2\), tasks\/02_audit\.feature \(2, not found in 9\/09\) went to/u);
    }),
  },
  {
    name: "257 · what changed while the owner was reading is not approved",
    run: () => withStory(async (story) => {
      const outside = path.join(story.dirs["09"], "tasks", "01_export.feature");
      await story.moveOut("01_export.feature");
      await refusesAndWritesNothing(story, "rescope-changed", () => story.rescope(ownerAfter(() => rename(outside, story.file("01_export.feature")))));
      // A second approval that landed first is not overwritten.
      await story.moveOut("01_export.feature");
      await story.moveOut("02_audit.feature");
      let first;
      const error = await refusal(story.rescope(ownerAfter(async () => { first = await story.rescope(owner(), { task: "2" }); }), { task: "1" }));
      assert.equal(error.code, "rescope-changed");
      assert.equal(story.pin(), first.base);
      assert.equal((await story.record()).split("approved by the owner").length - 1, 1, "only the approval that landed is recorded");
    }),
  },
  {
    name: "257 · a renumbered story is still measured against its own contract, and its owner can still re-scope it",
    run: () => withStory(async (story) => {
      const pinned = story.pin();
      await aof.invoke("work:renumber", { ref: STORY, to: "11" }, story.ctx);
      const dir = path.join(path.dirname(story.dirs["07"]), "11_story_s07", "tasks");
      assert.equal(story.snapshot("9-11"), pinned);
      await rename(path.join(dir, "01_export.feature"), path.join(story.dirs["09"], "tasks", "01_export.feature"));
      const move = () => aof.invoke("work:status", { ref: "9/11", status: "in-review" }, story.ctx);
      assert.equal((await refusal(move())).code, "ratchet-contract-shrank");
      const result = await story.rescope(owner("9/11"), { ref: "9/11" });
      assert.deepEqual([result.tasks.map((entry) => entry.file), result.remaining, result.refused], [["tasks/01_export.feature"], 4, []]);
      assert.equal((await move()).status, "in-review");
    }),
  },
  {
    name: "257 · a project that is a folder inside its repository is measured and re-scoped the same",
    run: () => withStory(async (story) => {
      await story.moveOut("01_export.feature");
      assert.equal((await refusal(story.move("in-review"))).code, "ratchet-contract-shrank");
      const result = await story.rescope(owner());
      assert.deepEqual([result.remaining, result.refused], [4, []]);
      await story.write(TEST, 'test("kept", () => {\n  assert.ok(names.includes("a"));\n});\n');
      assert.equal((await refusal(story.move("in-review"))).code, "ratchet-closed-set-opened");
    }, { inside: true }),
  },
  {
    name: "257 · the real terminal module answers that piped input is no terminal, and both commands refuse it",
    run: () => withStory(async (story) => {
      await story.moveOut("01_export.feature");
      const piped = () => createTerminalIo({ input: new PassThrough(), output: new PassThrough() });
      await refusesAndWritesNothing(story, "rescope-owner", () => story.rescope(piped()));
      await refusesAndWritesNothing(story, "ratchet-base-owner", () => aof.invoke("work:status", { ref: STORY, status: "in-review", base: "HEAD", baseReason: "why" }, { ...story.ctx, ownerTerminal: piped() }));
    }),
  },
];
