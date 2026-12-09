import { defaultApplication as _aofApplication } from "aof/default-application";
// Executable wiring for milestone 70 / story 04, task 01 (ADR-008).
import assert from "node:assert/strict";
const continueDriverCommand = _aofApplication.getCommand("work:drive-continue");
const refineDriverCommand = _aofApplication.getCommand("work:drive-refine");
const resolvePhaseResumeTarget = _aofApplication.loop.commandTools.drive.resolvePhaseResumeTarget;
const verifyDriverCommand = _aofApplication.getCommand("work:drive-verify");
import { createFakePtySpawn, createFakeWhich } from "../support/mesh-worker-terminal-fixture.mjs";
import { loopFixture } from "./loop-command-probe.test.mjs";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { nativePhaseFixture, installV2Review } from "../../packages/work-loop/test/runtime/phases.suite.mjs";
import { codexFixture } from "../../packages/execution/test/codex-app-server.suite.mjs";
import { resolveExecution } from "../../packages/execution/src/runtime-selection.mjs";
import { executionForPhase } from "../../packages/contracts/src/loop-bounds.mjs";
import { composeReviewInput, REVIEW_DIFF_CHARS, reviewResultPath, settleReviewResult, validateReviewResult } from "../../packages/work-loop/src/review-result.mjs";
import { CODEX_PROFILE } from "../../packages/execution/src/codex-protocol-profile.mjs";

const BUILD = { runId: "build-run", sessionId: "build-session", node: "node-a" };

async function reviewLaunch(command = verifyDriverCommand, { withFixContext = true } = {}) {
  const fx = await loopFixture();
  fx.workspace.config.work.agents = {
    session: { models: { verify: "claude-review" }, effort: { verify: "high" } },
  };
  const typed = [];
  const fake = createFakePtySpawn({ onWrite: ({ chunk, emitExit }) => {
    typed.push(chunk.replace(/[\r\n]+$/u, ""));
    emitExit(0);
  } });
  await command.run(
    { ref: "03/01" },
    {
      workspace: fx.workspace,
      agentSessionDriverOptions: {
        ptySpawn: fake.spawn,
        which: createFakeWhich(["claude"]),
        watchTranscriptSessionId: async () => "review-session",
        resumeSessionAvailable: async () => true,
        commandDelayMs: 0,
        resumeSessionId: "caller-supplied-build-session",
      },
      ...(withFixContext ? {
        loopDrive: {
          fix: {
            buildRun: BUILD,
            resumeBuildRun: BUILD,
            findings: [{ problem: "review finding" }],
            changeUnderReview: "diff --git a/a b/a",
          },
        },
      } : {}),
    },
  );
  return { fx, fake, typed };
}

export const reviewStaysColdTests = [
  {
    name: "70/04 task01 a review phase resolves no resume target and starts a fresh session despite a resumable build",
    async run() {
      const target = await resolvePhaseResumeTarget({ phase: "review", buildRun: BUILD, currentNode: "node-a", isResumable: async () => true });
      assert.equal(target, null);
      const { fx, fake } = await reviewLaunch();
      try {
        assert.equal(fake.spawnCalls[0].args.includes("--resume"), false);
      } finally {
        await fx.cleanup();
      }
    },
  },
  {
    name: "70/04 task01 a cold reviewer still receives the stable prefix, chosen model and effort, and compiled brief",
    async run() {
      const { fx, fake, typed } = await reviewLaunch();
      try {
        const args = fake.spawnCalls[0].args;
        assert.ok(args.includes("--exclude-dynamic-system-prompt-sections"));
        assert.deepEqual(args.slice(args.indexOf("--model"), args.indexOf("--model") + 2), ["--model", "claude-review"]);
        assert.deepEqual(args.slice(args.indexOf("--effort"), args.indexOf("--effort") + 2), ["--effort", "high"]);
        assert.match(typed[0], /## TASK CONTRACTS/u);
      } finally {
        await fx.cleanup();
      }
    },
  },
  {
    name: "70/04 task01 rich build and fix history cannot send any prior session id into a review launch",
    async run() {
      const history = [BUILD, { runId: "fix-1", sessionId: "fix-session", node: "node-a" }];
      const target = await resolvePhaseResumeTarget({
        phase: "structural review",
        buildRun: history[0],
        priorRuns: history,
        currentNode: "node-a",
        isResumable: async () => true,
      });
      assert.equal(target, null);
    },
  },
  {
    name: "70/04 task01 caller-supplied resume and fix context are both ignored by the review phase launch",
    async run() {
      const { fx, fake } = await reviewLaunch();
      try {
        assert.equal(fake.spawnCalls[0].args.includes("caller-supplied-build-session"), false);
        assert.equal(fake.spawnCalls[0].args.includes("build-session"), false);
        assert.equal(fake.spawnCalls[0].args.includes("--resume"), false);
      } finally {
        await fx.cleanup();
      }
    },
  },
  {
    name: "70/04 task01 outline production command paths resume only continue/fix; review, verify, and refine stay cold",
    async run() {
      const rows = [
        ["fix", continueDriverCommand, true],
        ["structural review", verifyDriverCommand, false],
        ["behavioural review", verifyDriverCommand, false],
        ["verify", verifyDriverCommand, false],
        ["refine", refineDriverCommand, false],
      ];
      for (const [phase, command, expectedWarm] of rows) {
        const { fx, fake } = await reviewLaunch(command);
        try {
          assert.equal(fake.spawnCalls[0].args.includes("--resume"), expectedWarm, phase);
          assert.equal(fake.spawnCalls[0].args.includes("build-session"), expectedWarm, phase);
        } finally {
          await fx.cleanup();
        }
      }
    },
  },
];

// ── 222/01 · the independent review drive (ADR-001, ADR-002) ──────────────────────────────────────

const reviewDriverCommand = _aofApplication.getCommand("work:drive-review");
const { runs: runStore, transitions } = _aofApplication.execution;
const STORY = { ref: "03/01", type: "story" };
const gitEnv = { ...process.env, GIT_AUTHOR_NAME: "fixture", GIT_AUTHOR_EMAIL: "fixture@example.invalid", GIT_COMMITTER_NAME: "fixture", GIT_COMMITTER_EMAIL: "fixture@example.invalid" };
const git = (cwd, ...args) => execFileSync("git", args, { cwd, env: gitEnv, encoding: "utf8" }).trim();

// A committed repository with two source files, so a build and an unrelated change can both be told apart.
function initRepo(root) {
  git(root, "init", "-q");
  git(root, "config", "core.autocrlf", "false");
  mkdirSync(path.join(root, "src"), { recursive: true });
  writeFileSync(path.join(root, "src", "app.mjs"), "export const app = 1;\n");
  writeFileSync(path.join(root, "src", "other.mjs"), "export const other = 1;\n");
  git(root, "add", "-A");
  git(root, "commit", "-qm", "base");
}

// The test's own snapshot of the visible worktree — the pre-build baseline a loop records.
function snapshot(root) {
  const dir = mkdtempSync(path.join(tmpdir(), "aof-review-snapshot-"));
  try {
    const env = { ...gitEnv, GIT_INDEX_FILE: path.join(dir, "index") };
    execFileSync("git", ["read-tree", "HEAD"], { cwd: root, env });
    execFileSync("git", ["add", "-A"], { cwd: root, env });
    return execFileSync("git", ["write-tree"], { cwd: root, env, encoding: "utf8" }).trim();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// The pass the launch hands the reviewer, read back out of the typed text.
function passOf(text) {
  const read = (label) => { const value = new RegExp(`^${label}: (\\S+)`, "mu").exec(text)?.[1] ?? null; return value === "none" ? null : value; };
  return { file: /^Report file: (.+?) \(also in/mu.exec(text)?.[1] ?? null, ref: read("Story"), buildRunId: read("Build run"), changeId: read("Change"), reviewRunId: read("Review run") };
}

const report = (pass, findings = []) => ({ schema: 1, ref: pass.ref, buildRunId: pass.buildRunId, changeId: pass.changeId, reviewRunId: pass.reviewRunId, status: "complete", findings });
const BLOCKER = { severity: "blocker", lens: "qa", class: "locked-contract-violation", summary: "E4 requires the run id in the result", file: "src/new.mjs", line: 1, evidence: "read src/new.mjs:1 — the result carries no run id" };

// A scripted Claude review session: it types nothing back, writes the report `answer(pass)` returns
// (none when it returns null), optionally edits the tree, and exits.
function reviewSession({ answer = () => null, edit = null } = {}) {
  const typed = [];
  const fake = createFakePtySpawn({ onWrite: ({ chunk, emitExit }) => {
    const text = chunk.replace(/[\r\n]+$/u, "");
    typed.push(text);
    const pass = passOf(text);
    const body = pass.file == null ? null : answer(pass);
    if (body != null) {
      mkdirSync(path.dirname(pass.file), { recursive: true });
      writeFileSync(pass.file, typeof body === "string" ? body : JSON.stringify(body));
    }
    edit?.();
    emitExit(0);
  } });
  const options = { ptySpawn: fake.spawn, which: createFakeWhich(["claude"]), watchTranscriptSessionId: async () => "review-session", resumeSessionAvailable: async () => true, commandDelayMs: 0 };
  return { fake, typed, options };
}

async function reviewFixture(agents = {}) {
  const fx = await loopFixture();
  fx.workspace.config.work.agents = { session: { models: { continue: "claude-opus-5-5" }, effort: { continue: "high" } }, ...agents };
  initRepo(fx.projectRoot);
  return { ...fx, item: { ...STORY, dir: fx.storyDir } };
}

const storyStatus = (fx) => /^status: (.*)$/mu.exec(readFileSync(path.join(fx.storyDir, "STORY.md"), "utf8"))[1];
const argOf = (args, flag) => args.includes(flag) ? args[args.indexOf(flag) + 1] : null;

const EXPECTED = { ref: "03/01", buildRunId: "build-run", changeId: "base..after", reviewRunId: "review-run" };

export const independentReviewDriveTests = [
  {
    name: "222/01 task00 E1 · a distinct Claude session starts the installed review command with the story change and the selected review model and effort",
    async run() {
      const fx = await reviewFixture({ codeReview: { model: "claude-sonnet-5-5", effort: "medium" } });
      try {
        const baseline = snapshot(fx.projectRoot);
        writeFileSync(path.join(fx.projectRoot, "src", "new.mjs"), "export const built = 1;\n");
        const session = reviewSession({ answer: (pass) => report(pass) });
        const result = await reviewDriverCommand.run({ ref: "03/01" }, { workspace: fx.workspace, agentSessionDriverOptions: session.options, loopDrive: { review: { buildRun: { runId: "build-run", sessionId: "maker-session" }, changeBaseline: baseline } } });
        const args = session.fake.spawnCalls[0].args;
        assert.equal(args.includes("--resume"), false, "a review never resumes");
        assert.equal(args.join(" ").includes("maker-session"), false, "the maker's session is not the reviewer's");
        assert.equal(argOf(args, "--model"), "claude-sonnet-5-5");
        assert.equal(argOf(args, "--effort"), "medium");
        assert.match(session.typed[0], /^\/aof:review 03\/01\b/u, "the installed review command is typed");
        assert.match(session.typed[0], /## CHANGE UNDER REVIEW[\s\S]*src\/new\.mjs/u, "the story change reaches the reviewer");
        assert.equal(result.review.status, "complete", JSON.stringify(result.review));
        assert.equal(result.review.verdict, "clean");
        const [run] = await runStore.readRuns(fx.item);
        assert.equal(run.sessionId, "review-session");
        assert.equal(run.execution.phases.review.model, "claude-sonnet-5-5");
      } finally {
        await fx.cleanup();
      }
    },
  },
  {
    name: "222/01 task00 E3 · the review sees the build's new untracked file and its delta, never a change that existed before the build",
    async run() {
      const fx = await reviewFixture();
      try {
        writeFileSync(path.join(fx.projectRoot, "src", "other.mjs"), "export const other = 2; // the operator's own unrelated edit\n");
        writeFileSync(path.join(fx.projectRoot, "notes.txt"), "pre-existing untracked notes\n");
        const baseline = snapshot(fx.projectRoot);
        writeFileSync(path.join(fx.projectRoot, "src", "new.mjs"), "export const built = 1;\n");
        writeFileSync(path.join(fx.projectRoot, "src", "app.mjs"), "export const app = 2;\n");
        const session = reviewSession({ answer: (pass) => report(pass) });
        await reviewDriverCommand.run({ ref: "03/01" }, { workspace: fx.workspace, agentSessionDriverOptions: session.options, loopDrive: { review: { buildRun: { runId: "build-run" }, changeBaseline: baseline } } });
        const typed = session.typed[0];
        assert.match(typed, /A\tsrc\/new\.mjs/u, "the new untracked file is in the change");
        assert.match(typed, /M\tsrc\/app\.mjs/u, "the story delta is in the change");
        assert.doesNotMatch(typed, /other\.mjs|notes\.txt/u, "the pre-existing change is not attributed to the builder");
      } finally {
        await fx.cleanup();
      }
    },
  },
  {
    name: "222/01 task00 outline · Codex build followed by Claude review uses the selected Claude review model on the review's own runtime",
    async run() {
      const fx = await reviewFixture();
      try {
        const models = codexFixture().fixture.models;
        const config = { work: { loop: { runtime: "codex" }, agents: { codeReview: { model: "claude-sonnet-5-5", effort: "low" } } } };
        const plan = resolveExecution(config, { capabilities: { codex: { models } }, review: true });
        assert.equal(plan.phases.continue.runtime, "codex");
        assert.equal(plan.phases.review.runtime, "claude");
        const { record } = await transitions.transitionRunStart(fx.item, { execution: executionForPhase(plan, "review") }); // as the loop mints a phase run
        const session = reviewSession({ answer: (pass) => report(pass) });
        const result = await reviewDriverCommand.run({ ref: "03/01" }, { workspace: fx.workspace, agentSessionDriverOptions: session.options, loopDrive: { runId: record.runId } });
        assert.equal(session.fake.spawnCalls.length, 1, "the review launches on Claude");
        assert.equal(argOf(session.fake.spawnCalls[0].args, "--model"), "claude-sonnet-5-5");
        assert.equal(argOf(session.fake.spawnCalls[0].args, "--effort"), "low");
        assert.equal(result.review.reviewRunId, record.runId);
      } finally {
        await fx.cleanup();
      }
    },
  },
  {
    name: "222/01 task00 outline · a review in an autonomous loop is cold, carries no --autonomous and attaches no advisor",
    async run() {
      const fx = await reviewFixture({ session: { models: { continue: "claude-opus-4-8" } }, advisor: { runtime: "claude", model: "claude-sonnet-5-5" } });
      try {
        const session = reviewSession({ answer: (pass) => report(pass) });
        const result = await reviewDriverCommand.run({ ref: "03/01", autonomous: true }, { workspace: fx.workspace, agentSessionDriverOptions: { ...session.options, resumeSessionId: "caller-supplied" }, loopDrive: { review: { buildRun: { runId: "build-run", sessionId: "maker-session" } } } });
        const args = session.fake.spawnCalls[0].args;
        assert.equal(args.includes("--advisor"), false, "no advisor attaches to a review");
        assert.equal(args.includes("--resume"), false, "the review is cold");
        assert.doesNotMatch(session.typed[0].split("\n")[0], /--autonomous/u);
        assert.equal(result.review.status, "complete");
      } finally {
        await fx.cleanup();
      }
    },
  },
  {
    name: "222/01 task01 E4 · a reproduced Blocker comes back bound to the story, build, change and review run, and the code is left untouched",
    async run() {
      const fx = await reviewFixture();
      try {
        const baseline = snapshot(fx.projectRoot);
        writeFileSync(path.join(fx.projectRoot, "src", "new.mjs"), "export const built = 1;\n");
        const before = { app: readFileSync(path.join(fx.projectRoot, "src", "app.mjs"), "utf8"), built: readFileSync(path.join(fx.projectRoot, "src", "new.mjs"), "utf8") };
        const session = reviewSession({ answer: (pass) => report(pass, [BLOCKER, { severity: "nit", summary: "a nit" }]) });
        const result = await reviewDriverCommand.run({ ref: "03/01" }, { workspace: fx.workspace, agentSessionDriverOptions: session.options, loopDrive: { review: { buildRun: { runId: "build-run" }, changeBaseline: baseline } } });
        const [run] = await runStore.readRuns(fx.item);
        const review = run.brief.reviewResult;
        assert.equal(review.status, "complete");
        assert.equal(review.verdict, "blockers");
        assert.deepEqual([review.ref, review.buildRunId, review.reviewRunId], ["03/01", "build-run", run.runId]);
        assert.match(review.changeId, /^[0-9a-f]{40}\.\.[0-9a-f]{40}$/u);
        assert.deepEqual(review.blockers, [{ class: "locked-contract-violation", finding: BLOCKER.summary, file: "src/new.mjs", line: 1, evidence: BLOCKER.evidence, lens: "qa" }]);
        assert.equal(review.findings.length, 2);
        assert.deepEqual(result.review, review, "the drive answers the verdict it recorded");
        assert.equal(readFileSync(path.join(fx.projectRoot, "src", "app.mjs"), "utf8"), before.app);
        assert.equal(readFileSync(path.join(fx.projectRoot, "src", "new.mjs"), "utf8"), before.built);
        assert.equal(storyStatus(fx), "in-progress", "a review moves no status");
        assert.equal(existsSync(passOf(session.typed[0]).file), false, "the handoff is consumed");
      } finally {
        await fx.cleanup();
      }
    },
  },
  {
    name: "222/01 task01 E4 · a reviewer that edits implementation has not reviewed: the pass is incomplete",
    async run() {
      const fx = await reviewFixture();
      try {
        const session = reviewSession({ answer: (pass) => report(pass), edit: () => writeFileSync(path.join(fx.projectRoot, "src", "app.mjs"), "export const app = 'fixed by the reviewer';\n") });
        const result = await reviewDriverCommand.run({ ref: "03/01" }, { workspace: fx.workspace, agentSessionDriverOptions: session.options });
        assert.equal(result.review.status, "incomplete");
        assert.equal(result.review.reason, "review-modified-tree");
        assert.match(result.review.detail, /src\/app\.mjs/u);
      } finally {
        await fx.cleanup();
      }
    },
  },
  {
    name: "222/01 task01 E5 · a session that exits successfully without its durable result is an incomplete review, with no clean verdict and no promotion",
    async run() {
      const fx = await reviewFixture();
      try {
        const session = reviewSession();
        const result = await reviewDriverCommand.run({ ref: "03/01" }, { workspace: fx.workspace, agentSessionDriverOptions: session.options, loopDrive: { review: { buildRun: { runId: "build-run" } } } });
        assert.equal(result.outcome, "done", "the session itself finished");
        assert.deepEqual({ status: result.review.status, reason: result.review.reason }, { status: "incomplete", reason: "result-missing" });
        const [run] = await runStore.readRuns(fx.item);
        assert.equal(run.brief.reviewResult.status, "incomplete");
        assert.equal(run.brief.reviewResult.verdict, undefined, "no verdict is recorded");
        assert.equal(storyStatus(fx), "in-progress", "no promotion");
      } finally {
        await fx.cleanup();
      }
    },
  },
  {
    name: "222/01 task01 outline · a milestone ref given to the code-review drive is refused before any run is minted",
    async run() {
      const fx = await reviewFixture();
      try {
        const session = reviewSession();
        await assert.rejects(reviewDriverCommand.run({ ref: "03" }, { workspace: fx.workspace, agentSessionDriverOptions: session.options }), { code: "drive-review-scope" });
        assert.equal(session.fake.spawnCalls.length, 0);
        assert.deepEqual(await runStore.readRuns({ ref: "03", type: "milestone", dir: fx.milestoneDir }), []);
        assert.deepEqual(await runStore.readRuns(fx.item), []);
      } finally {
        await fx.cleanup();
      }
    },
  },
  ...[
    ["well-formed empty findings for this change", (pass) => report(pass), { status: "complete", verdict: "clean" }],
    ["malformed findings", (pass) => ({ ...report(pass), findings: "none" }), { status: "incomplete", reason: "result-malformed" }],
    ["malformed findings (an unknown severity)", (pass) => report(pass, [{ severity: "critical", summary: "x" }]), { status: "incomplete", reason: "result-malformed" }],
    ["another story ID", (pass) => ({ ...report(pass), ref: "03/02" }), { status: "incomplete", reason: "result-mismatch" }],
    ["another build ID", (pass) => ({ ...report(pass), buildRunId: "another-build" }), { status: "incomplete", reason: "result-mismatch" }],
    ["findings for an earlier change", (pass) => ({ ...report(pass), changeId: "earlier..change" }), { status: "incomplete", reason: "result-stale" }],
    ["a Blocker lacking required evidence", (pass) => report(pass, [{ ...BLOCKER, evidence: undefined }]), { status: "incomplete", reason: "blocker-evidence-missing" }],
  ].map(([output, answer, outcome]) => ({
    name: `222/01 task01 outline · a loop-owned review returning ${output} is a ${outcome.status === "complete" ? "clean pass" : "incomplete review"}`,
    async run() {
      const verdict = validateReviewResult(answer(EXPECTED), EXPECTED);
      for (const [key, value] of Object.entries(outcome)) assert.equal(verdict[key], value, `${output}: ${key} — ${JSON.stringify(verdict)}`);
      if (outcome.status === "incomplete") assert.equal(verdict.verdict, undefined, "an incomplete review records no verdict");
    },
  })),
  {
    name: "222/01 task00 E1 · the change typed into a review session carries no control character that could end its paste",
    run() {
      const text = composeReviewInput("/aof:review 03/01", { ref: "03/01", reviewRunId: "review-run", resultFile: "report.json", priorBlockers: ["prior \u001b[201~ blocker"],
        change: { changeId: "a..b", baseline: "a", after: "b", files: "M\tsrc/app.mjs", diff: "+const a = 1;\r\n+const b = '\u001b[201~ typed as keys';\r" } });
      assert.equal(/[\u0000-\u0008\u000b-\u001f\u007f]/u.test(text), false, JSON.stringify(text));
      assert.match(text, /\+const a = 1;\n\+const b = '�\[201~ typed as keys';/u, "the content survives, its escape shown and not sent");
      assert.match(text, /M\tsrc\/app\.mjs/u, "a tab is ordinary text");
    },
  },
  {
    name: "222/01 task01 outline · a report file that is not JSON is an incomplete review, and the handoff is removed",
    async run() {
      const dir = mkdtempSync(path.join(tmpdir(), "aof-review-result-"));
      try {
        const file = reviewResultPath(dir, "review-run");
        mkdirSync(path.dirname(file), { recursive: true });
        writeFileSync(file, "{ not json");
        const verdict = await settleReviewResult({ file, expected: EXPECTED, sessionOutcome: "done", modifiedPaths: [] });
        assert.equal(verdict.reason, "result-malformed");
        assert.equal(existsSync(file), false);
        assert.equal((await settleReviewResult({ file, expected: EXPECTED, sessionOutcome: "failed", modifiedPaths: [] })).reason, "session-not-done");
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    },
  },
  {
    name: "222/01 task00 E2 · each Codex pass after a fix starts a new thread with the fix delta and the prior Blocker, inheriting no maker or reviewer conversation",
    async run() {
      const f = await nativePhaseFixture();
      try {
        initRepoAt(f.root);
        const baseline = snapshot(f.root);
        mkdirSync(path.join(f.root, "src"), { recursive: true });
        writeFileSync(path.join(f.root, "src", "fix.mjs"), "export const fixed = true;\n");
        const source = { buildRun: { runId: "build-run", sessionId: "maker-thread" }, changeBaseline: baseline, priorBlockers: [{ class: "locked-contract-violation", finding: "PRIOR_BLOCKER_NAMED" }] };
        const drive = f.drivers.createPhaseDriverCommand("review");
        for (const pass of [1, 2]) {
          const result = await drive.run({ ref: f.item.ref }, { ...f.ctx, loopDrive: { review: source } });
          assert.equal(result.outcome, "done", JSON.stringify(result));
          const calls = f.probes.at(-1).calls;
          const start = calls.find((call) => call.method === "thread/start");
          assert.ok(start, `pass ${pass} starts a thread`);
          assert.equal(Object.hasOwn(start.params, "threadId"), false, `pass ${pass} names no prior thread`);
          assert.equal(calls.some((call) => call.method === "thread/resume"), false, `pass ${pass} resumes nothing`);
          const text = calls.find((call) => call.method === "turn/start").params.input[0].text;
          assert.match(text, /## PRIOR BLOCKERS[\s\S]*PRIOR_BLOCKER_NAMED/u);
          assert.match(text, /## FIX DELTA[\s\S]*src\/fix\.mjs/u);
          assert.equal(text.includes("maker-thread"), false, "the maker's thread is not handed over");
          assert.match(text, /^\$aof-review 154\/06/mu);
        }
      } finally {
        await f.cleanup();
      }
    },
  },
  {
    // 222/02 F-03: the turn text carried the launch command twice (once in its metadata line), so a
    // review with a typed diff and the installed QA role overran the native input and never started.
    name: "222/02 task04 E14 · A Codex review whose change fills the typed diff and carries the installed QA role starts its turn with the pass sent once",
    async run() {
      const f = await nativePhaseFixture();
      try {
        const installedRole = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", ".codex", "agents", "aof-qa.toml"), "utf8");
        writeFileSync(path.join(f.root, ".codex", "agents", "aof-qa.toml"), installedRole);
        initRepoAt(f.root);
        const baseline = snapshot(f.root);
        mkdirSync(path.join(f.root, "src"), { recursive: true });
        const line = "export const value = 1; // a line of the change that fills the typed diff\n";
        writeFileSync(path.join(f.root, "src", "large.mjs"), line.repeat(Math.floor((REVIEW_DIFF_CHARS - 2400) / (line.length + 1))));
        const source = { buildRun: { runId: "build-run", sessionId: "maker-thread" }, changeBaseline: baseline };
        const result = await f.drivers.createPhaseDriverCommand("review").run({ ref: f.item.ref }, { ...f.ctx, loopDrive: { review: source } });
        assert.equal(result.outcome, "done", JSON.stringify(result));
        const text = f.probes.at(-1).calls.find((call) => call.method === "turn/start").params.input[0].text;
        assert.ok(text.includes("a line of the change that fills the typed diff"), `the diff itself is typed, not only named: ${/The diff is \d+ characters/u.exec(text)?.[0] ?? "no diff"}`);
        assert.ok(text.includes("developer_instructions"), "the installed role instructions are carried");
        assert.equal(text.split("## REVIEW PASS").length - 1, 1, "the review pass is sent once");
        assert.ok(Buffer.byteLength(text) <= CODEX_PROFILE.resultBytes, `${Buffer.byteLength(text)} bytes fit the native input`);
      } finally {
        await f.cleanup();
      }
    },
  },
  {
    // 222/02 F-04: a live Claude reviewer reported the change as its after tree alone, and its
    // complete review was recorded stale. The pass now names the whole value it must copy.
    name: "222/02 task05 E15 · The review pass names the whole change id the report must echo, both trees and the separator",
    async run() {
      const text = composeReviewInput("$aof-review 01/00", { ref: "01/00", buildRun: { runId: "build-run" }, change: { changeId: "faa2f8c9..c9a93ed8", baseline: "faa2f8c9", after: "c9a93ed8" }, reviewRunId: "review-run", resultFile: "report.json" });
      assert.match(text, /^Change: faa2f8c9\.\.c9a93ed8$/mu, "the identity line carries the whole id");
      assert.match(text, /copied exactly and whole \(the change is "faa2f8c9\.\.c9a93ed8": both trees and the "\.\." between them, never one tree of it\)/u);
      assert.equal(validateReviewResult({ schema: 1, status: "complete", ref: "01/00", buildRunId: "build-run", changeId: "c9a93ed8", reviewRunId: "review-run", findings: [] }, { ref: "01/00", buildRunId: "build-run", changeId: "faa2f8c9..c9a93ed8", reviewRunId: "review-run" }).reason, "result-stale", "one tree of it is still not the change");
      assert.doesNotMatch(composeReviewInput("$aof-review 01/00", { ref: "01/00", reviewRunId: "review-run", resultFile: "report.json" }), /the change is/u, "a pass with no change names none");
    },
  },
  {
    name: "222/01 task00 outline · Claude build followed by Codex review uses the selected Codex review model and effort",
    async run() {
      const f = await nativePhaseFixture();
      try {
        const models = codexFixture().fixture.models.map((model) => ({ ...model, supportedReasoningEfforts: [...model.supportedReasoningEfforts, { reasoningEffort: "xhigh", description: "fixture" }] }));
        f.workspace.config.work.loop.runtime = "claude";
        f.workspace.config.work.agents.codeReview = { model: "native-fixture", effort: "xhigh" };
        const plan = resolveExecution(f.workspace.config, { capabilities: { codex: { models } }, review: true });
        assert.equal(plan.phases.continue.runtime, "claude");
        assert.equal(plan.phases.review.runtime, "codex");
        const { record } = await transitions.transitionRunStart(f.item, { execution: executionForPhase(plan, "review") }); // as the loop mints a phase run
        const result = await f.drivers.createPhaseDriverCommand("review").run({ ref: f.item.ref }, { ...f.ctx, loopDrive: { runId: record.runId } });
        assert.equal(result.outcome, "done", JSON.stringify(result));
        const start = f.probes.at(-1).calls.find((call) => call.method === "turn/start");
        assert.deepEqual([start.params.model, start.params.effort], ["native-fixture", "xhigh"]);
      } finally {
        await f.cleanup();
      }
    },
  },
  {
    name: "222/01 task00 outline · an unsupported review model fails visibly before a paid review: no thread, no run",
    async run() {
      const f = await nativePhaseFixture();
      try {
        await assert.rejects(f.drivers.createPhaseDriverCommand("review").run({ ref: f.item.ref, model: "not-an-advertised-model" }, f.ctx), (error) => error.code === "unsupported-model" && /not-an-advertised-model|--model/u.test(error.message));
        assert.ok(f.probes.every((probe) => probe.calls.every((call) => !["thread/start", "turn/start"].includes(call.method))));
        assert.deepEqual(await runStore.readRuns(f.item), []);
      } finally {
        await f.cleanup();
      }
    },
  },
  ...[
    ["matching", null], ["stale", "result-stale"], ["edited", "review-modified-tree"],
    ["missing", "result-missing"], ["wrong story", "result-mismatch"], ["wrong build", "result-mismatch"],
  ].map(([answer, reason]) => ({
    name: `227/02 a native v2 review settles the captured change with a ${answer} report`,
    async run() {
      const f = await nativePhaseFixture();
      try {
        await installV2Review(f);
        rmSync(path.join(f.root, ".codex/agents/aof-qa.toml"));
        initRepoAt(f.root);
        const baseline = snapshot(f.root);
        const source = path.join(f.root, "app.mjs");
        writeFileSync(source, "export const built = true;\n");
        const ctx = { ...f.ctx, loopDrive: { review: { buildRun: { runId: "builder", sessionId: "build-thread" }, changeBaseline: baseline } },
          agentSessionDriverOptions: { onTurnStarted: async () => {
            const turn = f.probes.at(-1).calls.find(call => call.method === "turn/start");
            const pass = passOf(turn.params.input[0].text);
            assert.equal(pass.buildRunId, "builder");
            assert.match(pass.changeId, /^[0-9a-f]{40}\.\.[0-9a-f]{40}$/u);
            if (answer === "missing") return;
            const body = report(pass);
            if (answer === "stale") body.changeId = "old..change";
            if (answer === "wrong story") body.ref = "99/00";
            if (answer === "wrong build") body.buildRunId = "earlier-build";
            if (answer === "edited") writeFileSync(source, "export const changed = true;\n");
            mkdirSync(path.dirname(pass.file), { recursive: true });
            writeFileSync(pass.file, JSON.stringify(body));
          } } };
        const result = await f.drivers.createPhaseDriverCommand("review").run({ ref: f.item.ref }, ctx);
        assert.equal(result.review.status, reason === null ? "complete" : "incomplete", JSON.stringify(result));
        if (reason === null) assert.equal(result.review.verdict, "clean");
        else assert.equal(result.review.reason, reason);
        const [run] = await runStore.readRuns(f.item);
        assert.deepEqual(run.brief.reviewResult, result.review);
      } finally { await f.cleanup(); }
    },
  })),
  {
    name: "222/01 task00 · a Codex review's written report validates against its own pass and is recorded on the review run",
    async run() {
      const f = await nativePhaseFixture();
      try {
        initRepoAt(f.root);
        const ctx = { ...f.ctx, agentSessionDriverOptions: { onTurnStarted: async () => {
          const [run] = await runStore.readRuns(f.item);
          const file = reviewResultPath(f.root, run.runId);
          mkdirSync(path.dirname(file), { recursive: true });
          writeFileSync(file, JSON.stringify({ schema: 1, ref: f.item.ref, buildRunId: null, changeId: null, reviewRunId: run.runId, status: "complete", findings: [] }));
        } } };
        const result = await f.drivers.createPhaseDriverCommand("review").run({ ref: f.item.ref }, ctx);
        assert.equal(result.review.verdict, "clean", JSON.stringify(result.review));
        const [run] = await runStore.readRuns(f.item);
        assert.equal(run.brief.reviewResult.verdict, "clean");
        assert.equal(run.state, "done");
      } finally {
        await f.cleanup();
      }
    },
  },
];

// The native fixture's root, made a committed repository so its review can be scoped.
function initRepoAt(root) {
  git(root, "init", "-q");
  git(root, "config", "core.autocrlf", "false");
  git(root, "add", "-A");
  git(root, "commit", "-qm", "base");
}
