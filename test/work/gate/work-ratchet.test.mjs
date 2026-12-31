import { defaultApplication as _aofApplication } from "aof/default-application";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import os from "node:os";
import { promisify } from "node:util";
import path from "node:path";
import { createContractSnapshot, snapshotRefName } from "@aof/work/contract-snapshot";
import { createTestRecord } from "@aof/work/testing/record";
import { runBounded } from "@aof/execution/bounded-process";
import { featureText, git, gitOk, ratchetRepo } from "../../support/work/ratchet-fixture.mjs";

import {
  RATCHET_CODES,
  classifyAssertion,
  countExecutableContract,
  evaluateRatchet,
} from "@aof/work/ratchet";
const observeRatchet = _aofApplication.work.commandTools.ratchet.observeRatchet;
const ratchetCommand = _aofApplication.getCommand("work:ratchet");
const resolveRatchetBase = _aofApplication.work.commandTools.ratchet.resolveRatchetBase;

const feature = ({ lane = "executable", name = "criterion", rows = [] } = {}) => `@${lane}
Feature: governed contract

  Scenario Outline: ${name}
    Given <value>

    Examples: cases
      | value |
${rows.map((row) => `      | ${row} |`).join("\n")}
`;

const observation = (overrides = {}) => ({
  baseCommit: "a".repeat(40),
  baseSource: "resolved",
  base: { featureTexts: {}, files: {} },
  head: { featureTexts: {}, files: {} },
  baseArchitectureText: "",
  citationsByPath: {},
  owningItemRef: "57",
  ...overrides,
});

const leg = (result, id) => result.legs.find((candidate) => candidate.id === id);

// ── 228/00 task 00 — THE CONTRACT BASE IS CAPTURED WHEN THE BUILD STARTS (228/ADR-001 §1, §2) ──────────
// Real git, the real work store and the application's own commands. Milestone 228 holds story 228/00,
// as the contract's Background does; the committed story record reads `not-started` unless a case says
// otherwise, so the history walk has nothing to find and only a snapshot can answer.
const STORY = "228/00";
const SNAPSHOT = "refs/aof/ratchet/228-00";
const tasks = (count) => Object.fromEntries(Array.from({ length: count }, (_, index) => [`tasks/0${index}_t${index}.feature`, featureText({ scenarios: 2, name: `t${index}` })]));
const storyRepo = (options = {}) => ratchetRepo({ milestone: "228", stories: { "00": { status: "not-started", features: tasks(options.features ?? 3), ...options.story } } });
const withRepo = async (options, body) => {
  const fx = await storyRepo(options);
  try {
    return await body(fx);
  } finally {
    await fx.cleanup();
  }
};
const settleRun = (fx) => fx.invoke("work:run-complete", { ref: STORY, outcome: "done" });
const featureFiles = (fx, commit) => git(fx.root, "ls-tree", "-r", "--name-only", commit).split("\n").filter((file) => file.endsWith(".feature"));

// The tree's one producer (FF-19004), as core's composition supplies it.
const { treeKey } = createTestRecord({ runBounded });

// A git port that fails the way a real one does: an Error carrying git's stderr (or an errno code).
const failingGit = (failure) => createContractSnapshot({ treeKey, execFileAsync: async () => { throw Object.assign(new Error(failure.message ?? "git failed"), failure); } });

export const workRatchetTests = [
  {
    name: "228/00 fix · only git's own 'not a git repository' answers that a project is no checkout; every other git failure refuses with its own code",
    run: async () => {
      assert.equal(await failingGit({ stderr: "fatal: not a git repository (or any of the parent directories): .git\n" }).inCheckout("/p"), false);
      for (const failure of [
        { message: "spawn git ENOENT", code: "ENOENT" },
        { message: "Command failed: git rev-parse", stderr: "fatal: detected dubious ownership in repository at '/p'\n", code: 128 },
        { message: "Command failed: git rev-parse", killed: true, signal: "SIGTERM" },
      ]) {
        const snapshot = failingGit(failure);
        // Nor does it read as "nothing is pinned", which would let a --base through with no owner (257).
        await assert.rejects(snapshot.read("/p", STORY), { code: "ratchet-git-unavailable" });
        await assert.rejects(snapshot.inCheckout("/p"), (error) => error.code === "ratchet-git-unavailable" && error.message.includes(failure.stderr?.trim() ?? failure.message));
        // …and the reactor's `take` does not read that failure as "skip": it surfaces, so the run's effect fails loudly.
        const itemDir = await mkdtemp(path.join(os.tmpdir(), "aof-snapshot-story-"));
        try {
          await mkdir(path.join(itemDir, "tasks"));
          await writeFile(path.join(itemDir, "tasks", "00_x.feature"), featureText());
          await assert.rejects(snapshot.take({ projectRoot: "/p", ref: STORY, itemDir }), { code: "ratchet-git-unavailable" });
        } finally {
          await rm(itemDir, { recursive: true, force: true });
        }
      }
    },
  },
  {
    name: "228/00 amended 2 · the reactor's take on an unborn HEAD skips with its own reason, and any other HEAD failure surfaces",
    run: () => withRepo({ story: { status: "in-progress" } }, async (fx) => {
      const unborn = await ratchetRepo({ milestone: "228", commit: false, stories: { "00": { status: "in-progress", features: tasks(1) } } });
      try {
        const real = createContractSnapshot({ execFileAsync: promisify(execFile), treeKey, env: process.env });
        assert.deepEqual(await real.take({ projectRoot: unborn.root, ref: STORY, itemDir: unborn.dirs["00"] }), { skipped: true, reason: "no-head-commit" });
        assert.equal(unborn.snapshot("228-00"), null);
      } finally {
        await unborn.cleanup();
      }
      // A HEAD that fails for any other reason (exit 128, dubious ownership) is not "no commit yet".
      const broken = createContractSnapshot({ treeKey, execFileAsync: async (_program, args) => {
        if (args.includes("--is-inside-work-tree")) return { stdout: "true\n" };
        if (args.includes("HEAD^{commit}")) throw Object.assign(new Error("failed"), { code: 128, stderr: "fatal: detected dubious ownership\n" });
        return { stdout: "" };
      } });
      await assert.rejects(broken.take({ projectRoot: fx.root, ref: STORY, itemDir: fx.dirs["00"] }), { code: "ratchet-git-unavailable" });
    }),
  },
  {
    name: "228/00 reindex · a story's snapshot moves with its ref when the story is renumbered, and the old ref is gone",
    run: () => withRepo({}, async (fx) => {
      await fx.invoke("work:run-start", { ref: STORY });
      const pinned = fx.snapshot("228-00");
      assert.ok(pinned, "Given the story has a snapshot");
      await settleRun(fx);
      const moved = await fx.invoke("work:renumber", { ref: STORY, to: "05" });
      assert.equal(moved.moved, true);
      assert.equal(fx.snapshot("228-05"), pinned, "the new ref resolves to the same commit");
      assert.equal(fx.snapshot("228-00"), null, "the old ref is gone");
      // A later story that takes the old number starts clean: it is not answered `already-pinned` against the other story.
      assert.equal((await fx.invoke("work:ratchet", { ref: "228/05" })).base.commit, pinned, "the renumbered story keeps its first base");
    }),
  },
  {
    name: "228/00 reindex · rekey moves chained snapshots, leaves both refs when the target is held, and never creates one",
    run: () => withRepo({}, async (fx) => {
      const real = createContractSnapshot({ execFileAsync: promisify(execFile), treeKey, env: process.env });
      const head = git(fx.root, "rev-parse", "HEAD");
      const other = git(fx.root, "commit-tree", "-p", head, "-m", "other", `${head}^{tree}`);
      const set = (slug, commit) => git(fx.root, "update-ref", `refs/aof/ratchet/${slug}`, commit);
      set("228-00", head);
      set("228-01", other);
      // 00→01 and 01→02 together: 01 vacates first, then 00 moves into it.
      const chained = await real.rekey(fx.root, [{ from: "228/00", to: "228/01" }, { from: "228/01", to: "228/02" }]);
      assert.deepEqual(chained.conflicts, []);
      assert.equal(fx.snapshot("228-02"), other);
      assert.equal(fx.snapshot("228-01"), head);
      assert.equal(fx.snapshot("228-00"), null);
      // A held target stays: both refs remain and the conflict is reported.
      const held = await real.rekey(fx.root, [{ from: "228/01", to: "228/02" }]);
      assert.deepEqual(held.conflicts, [{ from: "228/01", to: "228/02" }]);
      assert.equal(fx.snapshot("228-01"), head);
      assert.equal(fx.snapshot("228-02"), other);
      // A ref with no snapshot creates none.
      const none = await real.rekey(fx.root, [{ from: "228/07", to: "228/08" }]);
      assert.deepEqual([none.moved, none.conflicts], [[], []]);
      assert.equal(fx.snapshot("228-08"), null);
    }),
  },
  {
    name: "228/00 fix · a snapshot ref name never carries a dot, so `..` and `.lock` cannot form",
    run: () => {
      assert.equal(snapshotRefName("228/00"), "refs/aof/ratchet/228-00");
      assert.equal(snapshotRefName("a..b/c.lock"), "refs/aof/ratchet/a-b-c-lock");
    },
  },
  {
    name: "228/00 task 00 E1 · the first run pins the contract as it stands, an uncommitted feature included",
    run: () => withRepo({ features: 2 }, async (fx) => {
      assert.equal(fx.snapshot("228-00"), null, "Background: no ref under refs/aof/ratchet/");
      await fx.write(`${fx.dirs["00"].slice(fx.root.length + 1)}/tasks/02_t2.feature`, featureText({ scenarios: 2, name: "t2" }));
      assert.match(gitOk(fx.root, "status", "--porcelain"), /02_t2\.feature/u, "the third feature is not committed");
      await fx.invoke("work:run-start", { ref: STORY });
      const commit = gitOk(fx.root, "rev-parse", "--verify", `${SNAPSHOT}^{commit}`);
      assert.match(commit, /^[0-9a-f]{40}$/u, `${SNAPSHOT} names a commit`);
      assert.equal(git(fx.root, "rev-parse", `${commit}^`), git(fx.root, "rev-parse", "HEAD"), "its parent is HEAD");
      assert.equal(featureFiles(fx, commit).length, 3, "its tree holds all three task features");
      assert.equal(git(fx.root, "rev-parse", "--abbrev-ref", "HEAD"), "main", "the operator's branch is untouched");
      assert.equal(git(fx.root, "diff", "--cached", "--name-only"), "", "the operator's index is untouched");
    }),
  },
  {
    name: "228/00 task 00 E2 · a later run keeps the first base",
    run: () => withRepo({}, async (fx) => {
      await fx.invoke("work:run-start", { ref: STORY });
      const first = fx.snapshot("228-00");
      assert.ok(first, "the snapshot was taken on the first run");
      await settleRun(fx);
      const feature = `${fx.dirs["00"].slice(fx.root.length + 1)}/tasks/00_t0.feature`;
      await fx.write(feature, (await fx.read(feature)).replace("t0 case 1", "t0 case one, edited"));
      await fx.invoke("work:run-start", { ref: STORY });
      assert.equal(fx.snapshot("228-00"), first, "the ref still names the first snapshot");
      await settleRun(fx);
    }),
  },
  ...[
    ["E3", 0, false],
    ["", 1, true],
    ["E4", 3, true],
  ].map(([example, features, written]) => ({
    name: `228/00 task 00 ${example === "" ? "(row 2)" : example} · a story holding ${features} task feature(s) writes ${written ? "a" : "no"} snapshot, and an ignored file is never in it`,
    run: () => withRepo({ features }, async (fx) => {
      await fx.write("node_modules/x.js", "module.exports = 1;\n");
      assert.equal(gitOk(fx.root, "status", "--porcelain", "--", "node_modules"), "", "the file is ignored");
      await fx.invoke("work:run-start", { ref: STORY });
      const commit = fx.snapshot("228-00");
      assert.equal(commit != null, written, `the snapshot ref is ${written ? "written" : "absent"}`);
      if (commit != null) assert.ok(!git(fx.root, "ls-tree", "-r", "--name-only", commit).split("\n").includes("node_modules/x.js"), "the snapshot holds no node_modules/x.js");
      if (!written) {
        // E3's second half: the first start after a feature lands writes it.
        await settleRun(fx);
        await fx.write(`${fx.dirs["00"].slice(fx.root.length + 1)}/tasks/00_late.feature`, featureText({ name: "late" }));
        await fx.invoke("work:run-start", { ref: STORY });
        assert.ok(fx.snapshot("228-00"), "the first start after a feature lands writes the snapshot");
      }
    }),
  })),
  {
    name: "228/00 task 00 E19 · accepting the story drops its snapshot",
    run: () => withRepo({ story: { status: "in-progress" } }, async (fx) => {
      await fx.invoke("work:run-start", { ref: STORY });
      assert.ok(fx.snapshot("228-00"), "Given the story has a snapshot");
      await settleRun(fx);
      await fx.invoke("work:status", { ref: STORY, status: "in-review" });
      assert.equal(await fx.storyStatus("00"), "in-review", "Given the story is in-review");
      assert.ok(fx.snapshot("228-00"), "the move to review keeps the snapshot");
      const done = await fx.invoke("work:status", { ref: STORY, status: "done" });
      assert.equal(done.status, "done");
      assert.equal(fx.snapshot("228-00"), null, `no ref ${SNAPSHOT} exists`);
    }),
  },
  {
    name: "228/00 task 00 E5 · the snapshot resolves a base the history walk cannot",
    run: () => withRepo({}, async (fx) => {
      const unresolved = await fx.invoke("work:ratchet", { ref: STORY });
      assert.equal(unresolved.code, "ratchet-base-unresolved", "Given no commit at which the record reads in-progress, the walk answers nothing");
      await fx.invoke("work:run-start", { ref: STORY });
      assert.equal(await fx.storyStatus("00"), "in-progress");
      const answer = await fx.invoke("work:ratchet", { ref: STORY });
      assert.equal(answer.ok, true);
      assert.equal(answer.base.commit, fx.snapshot("228-00"), "its base commit is the commit the ref names");
    }),
  },
  ...[
    { example: "E6", snapshot: true, history: false, flag: "--base HEAD~3", expect: (fx) => ({ commit: git(fx.root, "rev-parse", "HEAD~3"), source: "supplied" }) },
    { example: "", snapshot: true, history: true, flag: "", expect: (fx) => ({ commit: fx.snapshot("228-00"), source: "resolved" }) },
    { example: "", snapshot: false, history: true, flag: "", expect: (fx) => ({ commit: git(fx.root, "rev-list", "--first-parent", "--reverse", "HEAD", "--", `${fx.dirs["00"].slice(fx.root.length + 1)}/STORY.md`).split("\n")[0], source: "resolved" }) },
    { example: "E7", snapshot: false, history: false, flag: "", expect: () => null },
  ].map((row) => ({
    name: `228/00 task 00 base precedence ${row.example || "(row)"} · story ${row.snapshot ? "has a snapshot" : "has no snapshot"} and ${row.history ? "has an" : "has no"} in-progress commit${row.flag === "" ? "" : `, ${row.flag}`}`,
    run: () => withRepo({ story: { status: row.history ? "in-progress" : "not-started" } }, async (fx) => {
      for (const filler of [1, 2, 3]) {
        await fx.write(`filler-${filler}.txt`, `${filler}\n`);
        git(fx.root, "add", "-A");
        git(fx.root, "commit", "-q", "-m", `filler ${filler}`);
      }
      if (row.snapshot) {
        await fx.invoke("work:run-start", { ref: STORY });
        assert.ok(fx.snapshot("228-00"));
      }
      const answer = await fx.invoke("work:ratchet", { ref: STORY, ...(row.flag === "" ? {} : { base: "HEAD~3" }) });
      const expected = row.expect(fx);
      if (expected == null) {
        assert.equal(answer.code, "ratchet-base-unresolved", "the answer is the unresolved code");
        assert.deepEqual(answer.legs, [], "and no leg is computed");
        return;
      }
      assert.deepEqual(answer.base, expected);
    }),
  })),

  {
    name: "57/03 task 00: base resolution uses the earliest first-parent in-progress record and never guesses",
    run: async () => {
      const calls = [];
      const records = {
        c1: "---\nstatus: not-started\n---\n",
        c2: "---\nstatus: in-progress\n---\n",
        c3: "---\nstatus: blocked\n---\n",
        c4: "---\nstatus: in-progress\n---\n",
      };
      const gitOutput = async (_root, args) => {
        calls.push(args);
        if (args[0] === "rev-parse" && args[1] === "--is-shallow-repository") return "false\n";
        if (args[0] === "rev-list") return "c1\nc2\nc3\nc4\n";
        if (args[0] === "show") return records[args[1].split(":")[0]];
        throw new Error(`unexpected git call ${args.join(" ")}`);
      };
      assert.deepEqual(
        await resolveRatchetBase({ projectRoot: "repo", recordPath: "item/STORY.md" }, { gitOutput }),
        { commit: "c2", source: "resolved" },
      );
      assert.deepEqual(calls[1], ["rev-list", "--first-parent", "--reverse", "HEAD", "--", "item/STORY.md"]);
      assert.equal(calls.some((args) => args.includes("HEAD~1")), false);

      const shallow = await resolveRatchetBase(
        { projectRoot: "repo", recordPath: "item/STORY.md" },
        { gitOutput: async () => "true\n" },
      );
      assert.equal(shallow, null);

      const never = await resolveRatchetBase(
        { projectRoot: "repo", recordPath: "item/STORY.md" },
        { gitOutput: async (_root, args) => args[0] === "rev-parse" ? "false\n" : "c1\n" },
      );
      assert.equal(never, null);

      const supplied = await resolveRatchetBase(
        { projectRoot: "repo", recordPath: "item/STORY.md", suppliedBase: "named-base" },
        { gitOutput: async (_root, args) => {
          assert.deepEqual(args, ["rev-parse", "--verify", "named-base^{commit}"]);
          return `${"b".repeat(40)}\n`;
        } },
      );
      assert.deepEqual(supplied, { commit: "b".repeat(40), source: "supplied" });

      assert.deepEqual(evaluateRatchet(), {
        ok: false,
        code: RATCHET_CODES.BASE_UNRESOLVED,
        base: null,
        legs: [],
      });
    },
  },
  {
    name: "57/03 task 01: executable scenarios and Examples rows form one item-wide non-shrinking contract",
    run: () => {
      const twoRows = feature({ rows: ["one", "two"] });
      assert.deepEqual(countExecutableContract({ "tasks/00.feature": twoRows }), {
        scenarios: 1,
        examplesRows: 2,
        total: 3,
      });

      const shrunk = evaluateRatchet(observation({
        base: { featureTexts: { "tasks/00.feature": twoRows }, files: {} },
        head: { featureTexts: { "tasks/00.feature": feature({ rows: ["one"] }) }, files: {} },
      }));
      assert.equal(leg(shrunk, "contract").disposition, "fired");
      assert.deepEqual([leg(shrunk, "contract").before.total, leg(shrunk, "contract").after.total], [3, 2]);

      const moved = evaluateRatchet(observation({
        base: { featureTexts: { "tasks/00.feature": twoRows }, files: {} },
        head: { featureTexts: { "tasks/01.feature": twoRows }, files: {} },
      }));
      assert.equal(leg(moved, "contract").disposition, "clear");

      const added = evaluateRatchet(observation({
        base: { featureTexts: { "tasks/00.feature": twoRows }, files: {} },
        head: { featureTexts: { "tasks/00.feature": twoRows, "tasks/01.feature": feature({ name: "new", rows: [] }) }, files: {} },
      }));
      assert.equal(leg(added, "contract").disposition, "clear");

      const retagged = evaluateRatchet(observation({
        base: { featureTexts: { "tasks/00.feature": twoRows }, files: {} },
        head: { featureTexts: { "tasks/00.feature": feature({ lane: "manual", rows: ["one", "two"] }) }, files: {} },
      }));
      assert.equal(leg(retagged, "contract").disposition, "fired");
    },
  },
  {
    name: "57/03 task 02: only closed-to-open fires, same-file compensation clears, and unknown stays unclassified",
    run: () => {
      const closed = "assert.deepEqual(actual, [\"a\", \"b\"]);";
      const open = "assert.ok(actual.includes(\"a\"));";
      assert.equal(classifyAssertion(closed), "closed");
      assert.equal(classifyAssertion("assert.equal(actual.length, 2);"), "closed");
      assert.equal(classifyAssertion("assert.equal(actual.size, 2);"), "closed");
      assert.equal(classifyAssertion("assert.deepEqual(actual, new Set([\"a\", \"b\"]));"), "closed");
      assert.equal(classifyAssertion("assert.ok([\"a\", \"b\"].every((value) => actual.includes(value)));"), "closed");
      assert.equal(classifyAssertion("assert.ok(actual.length > 0);"), "open");
      assert.equal(classifyAssertion("assert.ok(actual.length);"), "open");
      assert.equal(classifyAssertion("assert.ok(actual.some(Boolean));"), "open");
      assert.equal(classifyAssertion(open), "open");

      const fired = evaluateRatchet(observation({
        base: { featureTexts: {}, files: { "test/a.test.mjs": closed } },
        head: { featureTexts: {}, files: { "test/a.test.mjs": open } },
      }));
      assert.equal(leg(fired, "closed-set").disposition, "fired");
      assert.equal(leg(fired, "closed-set").findings[0].path, "test/a.test.mjs");

      const compensated = evaluateRatchet(observation({
        base: { featureTexts: {}, files: { "test/a.test.mjs": closed } },
        head: { featureTexts: {}, files: { "test/a.test.mjs": `${open}\nassert.deepEqual(kinds, [\"a\", \"b\"]);` } },
      }));
      assert.equal(leg(compensated, "closed-set").disposition, "clear");
      assert.equal(leg(compensated, "compensating-assertion").applied, true);

      const differentFile = evaluateRatchet(observation({
        base: { featureTexts: {}, files: { "test/a.test.mjs": closed, "test/b.test.mjs": "assert.ok(true);" } },
        head: { featureTexts: {}, files: {
          "test/a.test.mjs": open,
          "test/b.test.mjs": "assert.ok(true);\nassert.deepEqual(kinds, [\"a\"]);",
        } },
      }));
      assert.equal(leg(differentFile, "closed-set").disposition, "fired");

      const unknown = evaluateRatchet(observation({
        base: { featureTexts: {}, files: { "test/a.test.mjs": closed } },
        head: { featureTexts: {}, files: { "test/a.test.mjs": "assert.matchesContract(actual);" } },
      }));
      assert.equal(leg(unknown, "closed-set").disposition, "unclassified");

      const newFile = evaluateRatchet(observation({
        base: { featureTexts: {}, files: {} },
        head: { featureTexts: {}, files: { "test/new.test.mjs": open } },
      }));
      assert.equal(leg(newFile, "closed-set").findings.length, 0);
    },
  },
  {
    name: "57/03 task 03: skip, only and todo additions fire only on tests that existed at base",
    run: () => {
      for (const marker of ["skip", "only", "todo"]) {
        const result = evaluateRatchet(observation({
          base: { featureTexts: {}, files: { "test/a.test.mjs": "test(\"kept\", () => {});" } },
          head: { featureTexts: {}, files: { "test/a.test.mjs": `test.${marker}(\"kept\", () => {});\ntest.todo(\"new plan\");\n// test.skip(\"comment\", () => {});\n/*\ntest.skip(\"block comment\", () => {});\n*/` } },
        }));
        const markerLeg = leg(result, "marker");
        assert.equal(markerLeg.disposition, "fired", marker);
        assert.deepEqual(markerLeg.findings.map((finding) => [finding.test, finding.marker]), [["kept", marker]]);
      }

      const removed = evaluateRatchet(observation({
        base: { featureTexts: {}, files: { "test/a.test.mjs": "test.skip(\"kept\", () => {});" } },
        head: { featureTexts: {}, files: { "test/a.test.mjs": "test(\"kept\", () => {});" } },
      }));
      assert.equal(leg(removed, "marker").disposition, "clear");
    },
  },
  {
    name: "57/03 task 04: discharge resolves only a cited owning-register ADR from the base observation",
    run: () => {
      const before = "assert.deepEqual(actual, [\"a\"]);";
      const after = "assert.ok(actual.includes(\"a\"));";
      const base = { featureTexts: {}, files: { "test/a.test.mjs": before } };
      const head = { featureTexts: {}, files: { "test/a.test.mjs": after } };
      const discharged = evaluateRatchet(observation({
        base,
        head,
        baseArchitectureText: "## ADR-007: pre-existing authority\n",
        citationsByPath: { "test/a.test.mjs": ["57/ADR-007"] },
      }));
      assert.equal(leg(discharged, "closed-set").disposition, "discharged");
      assert.equal(leg(discharged, "closed-set").findings[0].authority, "ADR-007");

      for (const row of [
        { architecture: "", citations: ["ADR-007"] },
        { architecture: "## ADR-007: authority\n", citations: [] },
        { architecture: "A comment mentions ADR-007 but this is not a register heading.\n", citations: ["ADR-007"] },
      ]) {
        const result = evaluateRatchet(observation({
          base,
          head,
          baseArchitectureText: row.architecture,
          citationsByPath: { "test/a.test.mjs": row.citations },
        }));
        assert.equal(leg(result, "closed-set").disposition, "fired");
      }

      const rendered = ratchetCommand.cli.render(discharged);
      assert.doesNotMatch(rendered, /precision|detection rate|89%/iu);
    },
  },
  {
    name: "57/03 task 05: the citation is read at the base commit and must name the owning item",
    run: async () => {
      const before = "assert.deepEqual(actual, [\"a\"]);";
      const after = "assert.ok(actual.includes(\"a\"));";
      const architecture = "## ADR-007: pre-existing authority\n";
      const fire = (citations, owningItemRef = "57") => evaluateRatchet(observation({
        base: { featureTexts: {}, files: { "test/a.test.mjs": before } },
        head: { featureTexts: {}, files: { "test/a.test.mjs": after } },
        baseArchitectureText: architecture,
        citationsByPath: { "test/a.test.mjs": citations },
        owningItemRef,
      }));

      for (const [citation, outcome] of [
        ["57/ADR-007", "discharged"],
        ["m57/ADR-007", "discharged"],
        ["ADR-007", "fired"],
        ["35/ADR-007", "fired"],
        ["57/ADR-999", "fired"],
      ]) {
        assert.equal(leg(fire([citation]), "closed-set").disposition, outcome, citation);
      }
      assert.equal(leg(fire(["57/ADR-007"]), "closed-set").findings[0].authority, "ADR-007");
      assert.equal(leg(fire(["57/ADR-007"], null), "closed-set").disposition, "fired");

      // The boundary is the half that decides WHICH text the citations come from,
      // so the base-commit rule is asserted over the real observation builder: the
      // citation lives only in a comment added with the weakening, and at base the
      // file cites the owning item's ADR.
      const baseText = "// milestone 57 (57/ADR-007)\nassert.deepEqual(actual, [\"a\"]);";
      const headText = "// milestone 57 (57/ADR-007)\n// relaxed under 57/ADR-004\nassert.ok(actual.includes(\"a\"));";
      const tree = { "test/a.test.mjs": { base: baseText, head: headText } };
      const gitOutput = async (_root, args) => {
        if (args[0] === "ls-tree") return "";
        if (args[0] === "diff") return "test/a.test.mjs\0";
        if (args[0] === "ls-files") return "";
        if (args[0] === "show") {
          const file = args[1].split(":").slice(1).join(":").replace(/^\.\//u, "");
          // Only the MILESTONE carries a register, as in the real tree — the walk
          // climbs past the story folder, and the ref it yields is that milestone's.
          if (file.endsWith("ARCHITECTURE.md")) {
            if (!/57_milestone_paired-loops\/ARCHITECTURE\.md$/u.test(file)) throw new Error("no register here");
            return "## ADR-007: pre-existing\n## ADR-004: also pre-existing\n";
          }
          return tree[file]?.base ?? "";
        }
        throw new Error(`unexpected git call ${args.join(" ")}`);
      };
      const workspace = { projectRoot: process.cwd(), workDir: `${process.cwd()}/wiki/work` };
      const item = { dir: `${process.cwd()}/wiki/work/57_milestone_paired-loops/stories/03_story_x` };
      const observed = await observeRatchet(workspace, item, { commit: "c1", source: "resolved" }, { gitOutput });
      assert.equal(observed.owningItemRef, "57");
      assert.deepEqual(observed.citationsByPath["test/a.test.mjs"], ["57/ADR-007"]);
    },
  },
];
