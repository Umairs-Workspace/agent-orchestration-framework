import { defaultApplication as _aofApplication } from "aof/default-application";
// Executable wiring for milestone 70 / story 04, task 01 (ADR-008).
import assert from "node:assert/strict";
const buildDriverCommand = _aofApplication.getCommand("work:drive-build");
const refineDriverCommand = _aofApplication.getCommand("work:drive-refine");
const resolvePhaseResumeTarget = _aofApplication.loop.commandTools.drive.resolvePhaseResumeTarget;
const verifyDriverCommand = _aofApplication.getCommand("work:drive-verify");
import { createFakePtySpawn, createFakeWhich } from "../support/mesh-worker-terminal-fixture.mjs";
import { loopFixture, runCollected, fakeStopSource, replaceStatus } from "./loop-command-probe.test.mjs";
import { execFileSync } from "node:child_process";
import { appendFileSync, chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { nativePhaseFixture, installV2Review } from "../../packages/work-loop/test/runtime/phases.suite.mjs";
import { codexFixture } from "../../packages/agent-gateway/test/codex-app-server.suite.mjs";
import { resolveExecution } from "../../packages/execution/src/runtime-selection.mjs";
import { executionForPhase } from "../../packages/contracts/src/loop-bounds.mjs";
import { composeReviewInput, REVIEW_DIFF_CHARS, reviewResultPath, settleReviewResult, validateReviewResult } from "../../packages/work-loop/src/review-result.mjs";
import { CODEX_PROFILE } from "../../packages/agent-gateway/src/codex-protocol-profile.mjs";
import { loadBundle, renderBundleOutputsWithConfig } from "../../packages/core/src/work/bundle.mjs";
import { readDecisionRevision } from "../../packages/work/src/decision-review.mjs";
import { decisionSubject } from "../../packages/work/src/plan-store.mjs";
import { checkReport, REPORT_BYTES } from "../../packages/work-loop/src/decision-review/report.mjs";
import { finishFrames } from "../../packages/agent-gateway/test/codex-app-server.suite.mjs";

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
        ["fix", buildDriverCommand, true],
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
// Operator cases must not inherit a loop identity when the suite runs inside a loop session.
const OPERATOR_ENV = { AOF_RUN_ID: undefined, AOF_LOOP_RUN_ID: undefined, AOF_LOOP_RESULT_FILE: undefined };
const asOperator = ctx => ({ ...ctx, globalWorkStoreOptions: { ...ctx.globalWorkStoreOptions,
  env: { ...ctx.globalWorkStoreOptions?.env, ...OPERATOR_ENV } } });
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
  fx.workspace.config.work.agents = { session: { models: { build: "claude-opus-5-5" }, effort: { build: "high" } }, ...agents };
  initRepo(fx.projectRoot);
  return { ...fx, item: { ...STORY, dir: fx.storyDir } };
}

const storyStatus = (fx) => /^status: (.*)$/mu.exec(readFileSync(path.join(fx.storyDir, "STORY.md"), "utf8"))[1];
const argOf = (args, flag) => args.includes(flag) ? args[args.indexOf(flag) + 1] : null;

const EXPECTED = { ref: "03/01", buildRunId: "build-run", changeId: "base..after", reviewRunId: "review-run" };

const challenge = { decisionId: "D1", citation: "DECISIONS.md:1", affected: "Platform holds the client key",
  consequence: "A new client requires platform changes", question: "Who should own the key?" };

export async function decisionLaunch({ runtime = "claude", version = "1", lens = "original", output = value => value,
  edit, exit = 0, oversized = false, cancel = false, verify, recover, selection, catalog, claudeCommand, autoApprove, seedQueue, owner = "08", coordinated = true, publicDrive = false, references, localConfig } = {}) {
  const native = runtime === "codex";
  let typed, file, root, evidence;
  const abort = new AbortController();
  function respond(text) {
    typed = text;
    file = path.join(root, /report to (\S+) /u.exec(text)[1]);
    const input = path.join(path.dirname(file), "input.json");
    evidence = readFileSync(input, "utf8");
    assert.ok(text.includes(path.relative(root, input).replaceAll("\\", "/")));
    const value = output(JSON.parse(/Clean shape: (.+)/u.exec(text)[1]));
    if (value != null) writeFileSync(file, typeof value === "string" ? value : JSON.stringify(value));
    edit?.({ root, item, file, input });
    if (cancel) abort.abort();
  }
  const fx = native ? await nativePhaseFixture({ catalog, onStart({ emit, calls }) {
    respond(calls.find(c => c.method === "turn/start").params.input[0].text);
    emit(...finishFrames());
  } }) : await loopFixture({ tasks: false });
  root = native ? fx.root : fx.projectRoot;
  const item = native ? Object.assign(fx.item, { ref: "154", dir: path.resolve(fx.dir, "../.."), type: "milestone" })
    : { ref: owner, dir: path.join(fx.workspace.workDir, owner + "_story_platform"), type: "story" };
  try {
    mkdirSync(item.dir, { recursive: true });
    if (native) rmSync(path.join(item.dir, "stories"), { recursive: true });
    writeFileSync(path.join(item.dir, native ? "SPEC.md" : "STORY.md"),
      "---\ntype: " + item.type + "\nnumber: " + item.ref + "\nslug: platform\ntitle: Platform\nstatus: in-progress\n---\n# Platform\n## "
      + (native ? "Objective\nIndependent clients" : "User story\nStandalone registration") + "\u001b[31m\n## Notes\nUNRELATED_MARKER\n");
    const register = path.join(item.dir, "DECISIONS.md");
    const entry = "## D1 · Registration\n- **Settles:** Q1\n- **Decision:** Hold key. Resume prior session.\n- **Evidence:** https://private.invalid/CHAT_MARKER\n- **Why:** Compatibility\n- **Taken:** session SECRET_ID\n";
    if (native) writeFileSync(path.join(item.dir, "ARCHITECTURE.md"), "## ADR-003 · Client design\nUse a shared platform.\n");
    else writeFileSync(register, entry);
    fx.workspace.config.version = version;
    if (autoApprove) fx.workspace.config.work.loop.autoApprove = autoApprove;
    const asset = renderBundleOutputsWithConfig(loadBundle({ config: fx.workspace.config }), fx.workspace.config, { runtimes: [runtime] })
      .find(o => o.path.endsWith("decision-review.md"));
    const installed = path.join(root, asset.path);
    mkdirSync(path.dirname(installed), { recursive: true });
    if (lens !== "missing") writeFileSync(installed, lens === "original" ? asset.content : "old");
    mkdirSync(path.join(root, ".aof"), { recursive: true });
    writeFileSync(path.join(root, ".aof/aof.config.json"), "{}");
    // Approved history is an earlier register in the work stream.
    const earlier = path.join(native ? path.dirname(item.dir) : fx.workspace.workDir, "06_milestone_earlier", "DECISIONS.md");
    mkdirSync(path.dirname(earlier), { recursive: true });
    writeFileSync(path.join(root, "request.md"), "Original request REQUEST_MARKER\n");
    if (localConfig != null) writeFileSync(path.join(root, ".aof/aof.config.local.json"), "{}", { mode: localConfig });
    writeFileSync(earlier, "Earlier integration https://private.invalid/OLD_CHAT\n" + entry.replace("SECRET_ID", "HISTORY_SECRET"));
    writeFileSync(path.join(root, ".gitignore"), "wiki/work/07_story_peer/runs/\n.aof/aof.config.local.json\n");
    if (!native) {
      mkdirSync(path.join(item.dir, "tasks"));
      writeFileSync(path.join(item.dir, "tasks/01_existing.feature"), "Feature: Existing");
      mkdirSync(path.join(root, "stories/01_story_ready/runs"), { recursive: true });
      writeFileSync(path.join(root, "stories/01_story_ready/runs/peer.json"), "{}");
    }
    if (oversized) {
      writeFileSync(register, entry.replace("Hold key", "x".repeat(22000) + " End of decision") + entry.replace("D1", "D2"));
      writeFileSync(earlier, "h".repeat(4000) + " End of history https://private.invalid/OLD_CHAT");
    }
    if (seedQueue) {
      mkdirSync(path.join(item.dir, "runs"), { recursive: true });
      writeFileSync(path.join(item.dir, "runs/.heartbeats.ndjson"), seedQueue);
    }
    initRepo(root);
    const subject = await readDecisionRevision(item);
    const decisionReview = { ...subject, owed: true, runtime, model: native ? "native-fixture" : "sonnet", effort: "high" };
    if (selection) {
      const choice = { ...decisionReview, ...selection, attempts: 3 };
      const { record } = await transitions.transitionRunStart(item, { brief: { phase: "decision-checkpoint",
        decisionReview: choice, decisionCheckpoint: { scope: item.ref, choice } } });
      await transitions.transitionRunComplete(item, { runId: record.runId, outcome: "done" });
      const result = await fx.drivers.decisionReviewCommand.run({ ref: item.ref }, fx.ctx);
      const attempts = (await runStore.readRuns(item)).filter(r => r.brief?.phase === "decision-review");
      assert.equal(attempts.length, 1);
      const current = await decisionSubject(item, { readRuns: runStore.readRuns });
      assert.equal(current.revision, subject.revision);
      return { result, current, calls: fx.probes.flatMap(p => p.calls), saved: attempts[0].brief.decisionReviewResult };
    }
    if (recover) {
      fx.workspace.config.work.agents = { decisionReview: { model: "sonnet", effort: "high" } };
      fx.workspace.config.work.loop.maxAttempts = 2;
      writeFileSync(fx.workspace.configPath, JSON.stringify(fx.workspace.config));
      const fake = createFakePtySpawn({ onWrite({ chunk, emitExit }) { respond(chunk); emitExit(0); } });
      const ctx = { ...fx.ctx, globalWorkStoreOptions: { env: { ...OPERATOR_ENV, AOF_GLOBAL_HOME: root + "-home" } },
        agentSessionDriverOptions: { trustWorktree: async () => {}, ptySpawn: fake.spawn, which: createFakeWhich(["claude"]),
          watchTranscriptSessionId: async () => "fresh-id", commandDelayMs: 0 } };
      const invoke = (id, args, context = ctx) => _aofApplication.getCommand("work:" + id).run(args, context);
      const drive = (args = {}, context = ctx) => invoke("drive-decision-review", { ref: item.ref, ...args }, context);
      const answer = async text => (await invoke("answer", { ref: item.ref, text })).decision;
      try {
        const cli = (...args) => JSON.parse(execFileSync(process.execPath, [fileURLToPath(new URL("../../packages/core/bin/aof.mjs", import.meta.url)),
          "work", ...args, "--json"], { cwd: root, encoding: "utf8", env: { ...process.env, ...ctx.globalWorkStoreOptions.env } }));
        await recover({ ctx, drive, answer, invoke, cli, item, register, entry, calls: fake.spawnCalls,
          history: () => runStore.readRuns(item), resume: () => invoke("resume", { ref: item.ref }) });
      } finally { rmSync(root + "-home", { force: true, recursive: true }); }
      return;
    }
    const { record } = await transitions.transitionRunStart(item, { brief: { phase: "decision-review", coordinated, decisionReview,
      decisionReviewInput: references ?? { sources: ["src/app.mjs"], history: [path.relative(root, earlier).replaceAll("\\", "/")] }, request: "REQUEST_MARKER", transcript: "TRANSCRIPT_MARKER" } });
    const fake = createFakePtySpawn({ onWrite({ chunk, emitExit }) { respond(chunk); emitExit(exit); } });
    const command = publicDrive === "verify" ? (native ? fx.drivers.createPhaseDriverCommand("verify") : verifyDriverCommand)
      : native ? fx.drivers.reviewDriverCommand : claudeCommand?.(item) ?? reviewDriverCommand;
    const drive = (via = command, coordinator = !publicDrive) => via.run({ ref: item.ref, run: record.runId }, { ...fx.ctx, workspace: fx.workspace,
      ...(coordinator ? { decisionReviewRunId: record.runId } : {}),
      agentSessionDriverOptions: { ...(claudeCommand ? {} : { trustWorktree: async () => {} }),
        ptySpawn: fake.spawn, which: createFakeWhich(["claude"]), signal: abort.signal,
        watchTranscriptSessionId: async () => "fresh-id", commandDelayMs: 0, resumeSessionId: "SECRET_ID", advisor: { model: "opus" } },
      loopDrive: { fix: { problem: "BRIEF_MARKER" } } });
    if (publicDrive) {
      await assert.rejects(drive, /coordinator/u);
      assert.equal(fake.spawnCalls.length + (fx.probes?.length ?? 0), 0);
      const active = (await runStore.readRuns(item)).find(r => r.runId === record.runId);
      assert.equal(active.state, "running");
      assert.equal(active.brief.decisionReviewResult, undefined);
      // The refusal leaves the reserved run usable by its coordinator, exactly once.
      const own = await drive(native ? fx.drivers.reviewDriverCommand : reviewDriverCommand, true);
      assert.equal(own.review?.verdict, "clean", JSON.stringify(own));
      assert.equal(own.review.reviewRunId, record.runId);
      const turns = native ? fx.probes.flatMap(p => p.calls).filter(c => c.method === "turn/start").length : fake.spawnCalls.length;
      assert.equal(turns, 1);
      return;
    }
    if (lens !== "original" || !coordinated) {
      await assert.rejects(drive, !coordinated ? /active owner run/u : /decision-review\.md.*aof work update/u);
      assert.equal(fake.spawnCalls.length + (fx.probes?.length ?? 0), 0);
      return;
    }
    const result = await drive();
    assert.ok(typed, JSON.stringify(result));
    assert.equal(existsSync(file), false);
    assert.equal(existsSync(path.join(path.dirname(file), "input.json")), false);
    const saved = (await runStore.readRuns(item)).find(r => r.runId === record.runId).brief.decisionReviewResult;
    assert.deepEqual(saved, result.review);
    await verify?.({ item, record, saved, register, entry });
    const env = (native ? fx.probes.at(-1).children.at(-1) : fake.spawnCalls[0]).options.env;
    assert.equal(env.AOF_RUN_ID, record.runId);
    assert.equal(env.AOF_RUN_ITEM_DIR, item.dir);
    const identity = { AOF_RUN_ID: env.AOF_RUN_ID, AOF_RUN_ITEM_DIR: env.AOF_RUN_ITEM_DIR };
    return { typed, evidence, identity, calls: fx.probes?.at(-1)?.calls, args: fake.spawnCalls[0]?.args, saved, subject };
  } finally { await fx.cleanup(); }
}

const challenged = pass => ({ ...pass, verdict: "findings", findings: [challenge, { ...challenge, question: "When?" }] });

// 237. A milestone loop whose decide turn writes D3 and ADR-002, whose reviewer answers `reviews` in
// turn (an array of findings, or "clean"), whose revising turn edits both, and whose formulate turn
// restores a refined story so the next act is that story's build. The build stops the loop.
const D3 = "## D3 · Registration\n- **Settles:** Q3\n- **Decision:** Hold the client key.\n- **Evidence:** SPEC.md\n- **Why:** Compatibility\n- **Taken:** session S\n";
const ADR = "## ADR-002 · Interface\nShared platform.\n";
const onD3 = { decisionId: "D3", citation: "DECISIONS.md:3", affected: "Platform holds the client key", consequence: "A new client needs platform changes", question: "Who should own the key?" };
const onAdr = { decisionId: "ADR-002", citation: "ARCHITECTURE.md:1", affected: "Every client", consequence: "One outage stops every client", question: "Should clients share one platform?" };
async function autonomousLoop({ reviews, autonomous = true, ceiling = 3, stepBudget = null, decided = false, revises = true, keepStory = false, decideDuringBuild = false, extra = {} }) {
  const fx = await loopFixture({ tasks: true, cap: ceiling });
  const root = fx.projectRoot;
  const owner = { ref: "03", dir: fx.milestoneDir, type: "milestone" };
  const story = Object.fromEntries(["STORY.md", "tasks/00_ready.feature"].map(file => [file, readFileSync(path.join(fx.storyDir, file), "utf8")]));
  if (!keepStory) rmSync(path.join(owner.dir, "stories"), { recursive: true });
  fx.workspace.config.work.agents = { decisionReview: { model: "sonnet", effort: "high" } };
  const asset = renderBundleOutputsWithConfig(loadBundle({ config: fx.workspace.config }), fx.workspace.config, { runtimes: ["claude"] })
    .find(o => o.path.endsWith("decision-review.md"));
  mkdirSync(path.dirname(path.join(root, asset.path)), { recursive: true });
  writeFileSync(path.join(root, asset.path), asset.content);
  const home = mkdtempSync(path.join(tmpdir(), "aof-237-home-"));
  const writeConfig = () => {
    mkdirSync(path.dirname(fx.workspace.configPath), { recursive: true });
    writeFileSync(fx.workspace.configPath, JSON.stringify(fx.workspace.config));
  };
  const decide = () => {
    writeFileSync(path.join(owner.dir, "ARCHITECTURE.md"), ADR);
    writeFileSync(path.join(owner.dir, "DECISIONS.md"), D3);
  };
  writeConfig();
  initRepo(root);
  const source = fakeStopSource();
  const trace = [], revised = [];
  const restoreStory = () => {
    for (const [file, text] of Object.entries(story)) {
      mkdirSync(path.dirname(path.join(fx.storyDir, file)), { recursive: true });
      writeFileSync(path.join(fx.storyDir, file), text);
    }
  };
  let reviewed = 0;
  const fake = createFakePtySpawn({ onWrite({ chunk, emitExit }) {
    if (chunk.includes("--decide-only")) {
      trace.push("decide");
      decide();
    } else if (chunk.includes("Clean shape:")) {
      trace.push("review");
      const pass = JSON.parse(/Clean shape: (.+)/u.exec(chunk)[1]);
      const verdict = reviews[reviewed++] ?? "clean";
      if (verdict !== "none") writeFileSync(path.join(root, /report to (\S+) /u.exec(chunk)[1]),
        JSON.stringify(verdict === "clean" ? pass : { ...pass, verdict: "findings", findings: verdict }));
    } else if (chunk.includes("--revise-decisions")) {
      trace.push("revise");
      revised.push(chunk.split("\n\n")[0]);
      const n = revised.length;
      if (revises) writeFileSync(path.join(owner.dir, "ARCHITECTURE.md"), ADR.replace("Shared platform.", "Shared platform, revision " + n + "."));
      if (revises) writeFileSync(path.join(owner.dir, "DECISIONS.md"), D3.replace("Hold the client key.", "Hold the client key, revision " + n + "."));
    } else if (chunk.includes("--after-decide")) {
      trace.push("formulate");
      restoreStory();
    } else if (decideDuringBuild && /aof[:-]build 03\/01/u.test(chunk)) {
      trace.push("build");
      decide();
      replaceStatus(path.join(fx.storyDir, "STORY.md"), "in-review");
    } else if (decideDuringBuild && /aof[:-]verify 03\/01/u.test(chunk)) {
      trace.push("verify");
      source.raise(1, "SIGINT");
    } else {
      trace.push(/aof[:-]build 03\/01/u.test(chunk) ? "build" : chunk.slice(0, 80));
      source.raise(1, "SIGINT");
    }
    emitExit(0);
  } });
  const ctx = { ...fx.ctx, stopSource: source, globalWorkStoreOptions: { env: { ...OPERATOR_ENV, AOF_GLOBAL_HOME: home } },
    agentSessionDriverOptions: { trustWorktree: async () => {}, ptySpawn: fake.spawn, which: createFakeWhich(["claude"]),
      watchTranscriptSessionId: async () => "phase-" + trace.length, commandDelayMs: 0 } };
  if (decided) decide();
  if (stepBudget != null) {
    decide();
    fx.workspace.config.work.loop.maxAttempts = stepBudget;
    writeConfig();
    await _aofApplication.getCommand("work:assess").run({ ref: owner.ref, decisionReviewRequested: true }, ctx);
    fx.workspace.config.work.loop.maxAttempts = ceiling;
    writeConfig();
  }
  const invoke = (id, args, context = ctx) => _aofApplication.getCommand("work:" + id).run(args, context);
  const run = (input = {}) => runCollected({ scope: owner.ref, refine: "whole-item", ...(autonomous ? { autonomous: true } : {}), ...extra, ...input }, ctx);
  const resume = async () => {
    const lines = [];
    const state = await invoke("resume", { ref: owner.ref }, { ...ctx, report: line => lines.push(line) });
    return { state, lines };
  };
  const cleanup = async () => { await fx.cleanup(); rmSync(home, { recursive: true, force: true }); };
  return { fx, owner, ctx, trace, revised, run, resume, invoke, cleanup, restoreStory, history: () => runStore.readRuns(owner),
    reviews: async () => (await runStore.readRuns(owner)).filter(r => r.brief.phase === "decision-review"),
    resolutions: async () => (await runStore.readRuns(owner)).filter(r => r.brief.phase === "decision-resolution") };
}

export const autonomousDecisionTests = [
  { name: "406 a clean decision review lets a ready wave dispatch without another refine", async run() {
    const loop = await autonomousLoop({ reviews: ["clean"], decided: true });
    try {
      loop.restoreStory();
      loop.fx.workspace.config.work.loop.concurrency = "refine_first";
      loop.ctx.runDispatchLane = async ({ ref }) => {
        loop.trace.push("dispatch " + ref);
        throw new Error("fixture stops at admission");
      };
      const { state, lines } = await loop.run();
      assert.deepEqual(loop.trace, ["review", "dispatch 03/01"], JSON.stringify([state.act, lines]));
      assert.equal(state.act.stop, "lane-open-failed");
    } finally { await loop.cleanup(); }
  } },
  { name: "406 a ready parallel story returns the owner's findings to refine before any lane opens", async run() {
    const loop = await autonomousLoop({ reviews: [[onD3], "none"], decided: true });
    try {
      loop.restoreStory();
      loop.fx.workspace.config.work.loop.concurrency = "refine_first";
      const { state } = await loop.run();
      assert.deepEqual(loop.trace, ["review", "revise", "review"]);
      assert.equal(state.act.stop, "decision-review-missing");
      assert.equal(state.act.ref, "03");
      assert.equal((await loop.history()).some(run => run.brief?.wave), false);
    } finally { await loop.cleanup(); }
  } },
  { name: "237 task00 E1 · two findings are returned, revised and re-reviewed without the operator", async run() {
    const loop = await autonomousLoop({ reviews: [[onD3, onAdr], "clean"] });
    try {
      const { state } = await loop.run();
      assert.deepEqual(loop.trace, ["decide", "review", "revise", "review", "formulate", "build"], JSON.stringify(state.act));
      const [returned] = await loop.resolutions();
      assert.equal(returned.brief.decisionProgress.state, "returned");
      assert.deepEqual(returned.brief.decisionProgress.answers.map(a => [a.id, a.decisionId, a.action, a.by, a.runId]),
        [["F1", "D3", "return", "run", state.loopRunId], ["F2", "ADR-002", "return", "run", state.loopRunId]]);
      assert.deepEqual([...returned.brief.decisionProgress.returned].sort(), ["ADR-002", "D3"]);
      assert.deepEqual(returned.asks, [], "no question was parked");
      assert.deepEqual(await loop.invoke("questions", {}), []);
      const [revise] = loop.revised;
      assert.match(revise, /--revise-decisions (ADR-002,D3|D3,ADR-002)\b/u);
      assert.match(revise, /F1 on D3 \(DECISIONS\.md:3\): Who should own the key\?/u);
      assert.match(revise, /F2 on ADR-002 \(ARCHITECTURE\.md:1\): Should clients share one platform\?/u);
      assert.equal((await loop.reviews()).length, 2);
      // A stop or resume reads the loop as live while its decision runs are open.
      for (const run of [...await loop.reviews(), ...await loop.resolutions()]) assert.equal(run.brief.loopRunId, state.loopRunId, run.runId);
    } finally { await loop.cleanup(); }
  } },
  { name: "237 task00 E4 · a loop session cannot keep or skip a finding", async run() {
    const rows = [["AOF_LOOP_RUN_ID", "keep", "decision-answer-operator"], ["AOF_RUN_ID", "keep", "decision-answer-operator"],
      ["AOF_LOOP_RESULT_FILE", "skip", "decision-review-invalid"], ["AOF_RUN_ID", "skip", "decision-review-invalid"]];
    const loop = await autonomousLoop({ reviews: [[onD3]], autonomous: false });
    try {
      const { state } = await loop.run();
      assert.equal(state.act.stop, "decision-review-missing");
      const [open] = await loop.invoke("questions", {});
      const token = /"(\S+) return"/u.exec(open.question)[1];
      for (const [variable, command, code] of rows) {
        const env = { ...loop.ctx.globalWorkStoreOptions.env, [variable]: "loop-session" };
        const session = { ...loop.ctx, globalWorkStoreOptions: { env } };
        const attempt = command === "keep"
          ? loop.invoke("answer", { ref: "03", text: token + " keep migration in May" }, session)
          : loop.invoke("drive-decision-review", { ref: "03", skipDecisionReview: "agreed" }, session);
        await assert.rejects(attempt, { code }, variable + " " + command);
        assert.equal((await loop.invoke("questions", {})).length, 1, "F1 stays parked");
        const [resolution] = await loop.resolutions();
        assert.equal(resolution.brief.decisionProgress.state, "waiting");
        assert.deepEqual(resolution.brief.decisionProgress.answers, []);
      }
    } finally { await loop.cleanup(); }
  } },
  { name: "237 D9 · a finding parked by an earlier run is taken over when an autonomous loop starts", async run() {
    const loop = await autonomousLoop({ reviews: [[onD3], "clean"], autonomous: false });
    try {
      const { state: parked } = await loop.run();
      assert.equal(parked.act.stop, "decision-review-missing");
      assert.equal((await loop.invoke("questions", {})).length, 1);
      const { state } = await loop.run({ autonomous: true });
      assert.deepEqual(loop.trace, ["decide", "review", "revise", "review", "formulate", "build"], JSON.stringify(state.act));
      const [taken] = await loop.resolutions();
      assert.deepEqual(taken.brief.decisionProgress.answers.map(a => [a.action, a.by]), [["return", "run"]]);
      assert.deepEqual(await loop.invoke("questions", {}), []);
    } finally { await loop.cleanup(); }
  } },
  { name: "237 D9 · aof work resume of an autonomous loop takes over a finding parked while it was halted", async run() {
    const loop = await autonomousLoop({ reviews: ["none", [onD3], "clean"], decided: true });
    try {
      const { state: halted } = await loop.run();
      assert.equal(halted.act.stop, "decision-review-missing");
      const parked = await loop.invoke("drive-decision-review", { ref: "03" });
      assert.equal(parked.state, "waiting");
      const { state } = await loop.resume();
      assert.equal(state.loopRunId, halted.loopRunId);
      assert.deepEqual(loop.trace, ["review", "review", "revise", "review", "formulate", "build"], JSON.stringify(state.act));
      assert.deepEqual(await loop.invoke("questions", {}), []);
    } finally { await loop.cleanup(); }
  } },
  { name: "237 task00 E7 · a loop without the flag parks the finding and halts", async run() {
    const loop = await autonomousLoop({ reviews: [[onD3]], autonomous: false });
    try {
      const { state } = await loop.run();
      assert.equal(state.act.stop, "decision-review-missing");
      assert.deepEqual(loop.trace, ["decide", "review"]);
      const [resolution] = await loop.resolutions();
      assert.equal(resolution.brief.decisionProgress.state, "waiting");
      assert.deepEqual(resolution.brief.decisionProgress.answers, []);
      assert.equal((await loop.invoke("questions", {})).length, 1);
    } finally { await loop.cleanup(); }
  } },
  { name: "237 task00 E8 · an interactive autonomous refine still stops at an outstanding review", async run() {
    const loop = await autonomousLoop({ reviews: [[onD3]], autonomous: false });
    try {
      await loop.run();
      const answer = await loop.invoke("drive-decision-review", { ref: "03", checkpoint: "03", autonomous: true });
      assert.equal(answer.state, "waiting");
      assert.match(answer.message, /Keep: aof work answer 03 ".+ keep <reason>"\nReturn: aof work answer 03 ".+ return"/u);
      const [resolution] = await loop.resolutions();
      assert.deepEqual(resolution.brief.decisionProgress.answers, []);
      assert.equal((await loop.reviews()).length, 1);
    } finally { await loop.cleanup(); }
  } },
  { name: "237 task01 E2 · a clean third review admits build and no fourth review starts", async run() {
    const loop = await autonomousLoop({ reviews: [[onD3], [onAdr], "clean"], ceiling: 3 });
    try {
      const { state } = await loop.run();
      assert.deepEqual(loop.trace, ["decide", "review", "revise", "review", "revise", "review", "formulate", "build"], JSON.stringify(state.act));
      assert.equal((await loop.reviews()).length, 3);
    } finally { await loop.cleanup(); }
  } },
  { name: "237 task01 E3 · D9 · the review that spends the last attempt keeps its finding, named, and the loop goes on to build", async run() {
    const f4 = { ...onD3, question: "Who owns D4's key?" };
    const loop = await autonomousLoop({ reviews: [[onD3], [f4]], ceiling: 2 });
    try {
      const { state } = await loop.run();
      assert.deepEqual(loop.trace, ["decide", "review", "revise", "review", "formulate", "build"], JSON.stringify(state.act));
      const resolutions = await loop.resolutions();
      assert.equal(resolutions.length, 2);
      const progress = resolutions[1].brief.decisionProgress;
      assert.equal(progress.state, "retained");
      assert.deepEqual(progress.answers.map(a => [a.action, a.by, a.runId]), [["keep", "run", state.loopRunId]]);
      assert.match(progress.answers[0].reason, /autonomous run: 2 of 2 decision-review attempts spent; review it later/u);
      assert.deepEqual(await loop.invoke("questions", {}), []);
    } finally { await loop.cleanup(); }
  } },
  { name: "237 task01 E6 · a revision the operator returned starts its own count", async run() {
    const f4 = { ...onD3, question: "Who owns D4's key?" };
    const loop = await autonomousLoop({ reviews: [[f4], "clean"], ceiling: 2, autonomous: false });
    try {
      await loop.run();
      const [open] = await loop.invoke("questions", {});
      const token = /"(\S+) return"/u.exec(open.question)[1];
      await loop.invoke("answer", { ref: "03", text: token + " return" });
      // Refine supersedes D4's decision as revision C, by the operator's answer.
      writeFileSync(path.join(loop.owner.dir, "DECISIONS.md"), D3.replace("Hold the client key.", "Delegate the client key."));
      const subject = await decisionSubject(loop.owner, { readRuns: runStore.readRuns });
      assert.equal(subject.used, 0, "revision C has spent no attempt");
      await loop.resume();
      const after = await decisionSubject(loop.owner, { readRuns: runStore.readRuns });
      assert.equal((await loop.reviews()).length, 2);
      assert.equal(after.used, 1, "revision C's review counts 1 of 2");
    } finally { await loop.cleanup(); }
  } },
  ...[["the decision-review step's budget", { ceiling: 3, stepBudget: 2 }, 2], ["the configured ceiling with no step", { ceiling: 3 }, 3]].map(([source, options, attempts]) => ({
    name: "237 task01 outline · the budget is " + source,
    async run() {
      const loop = await autonomousLoop({ reviews: Array.from({ length: 5 }, (_, i) => [{ ...onD3, question: "Round " + (i + 1) + "?" }]), decided: true, ...options });
      try {
        const { state } = await loop.run();
        assert.equal(loop.trace.at(-1), "build", JSON.stringify(state.act));
        assert.equal((await loop.reviews()).length, attempts);
        const last = (await loop.resolutions()).at(-1).brief.decisionProgress;
        assert.match(last.answers.at(-1).reason, new RegExp(attempts + " of " + attempts + " decision-review attempts spent"));
      } finally { await loop.cleanup(); }
    },
  })),
  { name: "237 D6 · an autonomous revise that leaves the decisions unchanged halts instead of driving refine again", async run() {
    const loop = await autonomousLoop({ reviews: [[onD3]], revises: false });
    try {
      const { state } = await loop.run();
      assert.equal(state.act.stop, "decision-review-missing", JSON.stringify(state.act));
      assert.deepEqual(loop.trace, ["decide", "review", "revise"]);
      assert.equal((await loop.reviews()).length, 1);
    } finally { await loop.cleanup(); }
  } },
  { name: "237 task02 E9 · a halt at the decision gate before refine resumes with the original flags", async run() {
    const loop = await autonomousLoop({ reviews: ["none", "clean"], decided: true, extra: { level: "L2" } });
    try {
      const { state: halted } = await loop.run();
      assert.equal(halted.act.stop, "decision-review-missing", JSON.stringify(halted.act));
      assert.deepEqual(loop.trace, ["review"], "no refine ran before the halt");
      const { state } = await loop.resume();
      assert.equal(state.loopRunId, halted.loopRunId, "the same loop run id");
      assert.equal(state.level, "L2");
      assert.equal(state.autonomous, true);
      assert.deepEqual(loop.trace, ["review", "review", "formulate", "build"]);
      const refine = (await loop.history()).find(r => r.brief.loop?.phase === "refine");
      assert.equal(refine.brief.loop.loopRunId, halted.loopRunId);
      assert.equal(refine.brief.loop.autonomous, true);
    } finally { await loop.cleanup(); }
  } },
  { name: "237 task00 D1 · an autonomous loop resumed after an incomplete review returns the new review's findings", async run() {
    const loop = await autonomousLoop({ reviews: ["none", [onD3], "clean"], decided: true });
    try {
      const { state: halted } = await loop.run();
      assert.equal(halted.act.stop, "decision-review-missing");
      const { state } = await loop.resume();
      assert.deepEqual(loop.trace, ["review", "review", "revise", "review", "formulate", "build"], JSON.stringify(state.act));
      const [returned] = await loop.resolutions();
      assert.deepEqual(returned.brief.decisionProgress.answers.map(a => [a.action, a.by, a.runId]), [["return", "run", halted.loopRunId]]);
      assert.deepEqual(await loop.invoke("questions", {}), []);
    } finally { await loop.cleanup(); }
  } },
  { name: "237 task02 E10 · the resume line printed by a decision answer continues the loop", async run() {
    const loop = await autonomousLoop({ reviews: [[onD3]], decided: true, autonomous: false });
    try {
      const { state: halted } = await loop.run();
      assert.equal(halted.act.stop, "decision-review-missing");
      const [open] = await loop.invoke("questions", {});
      const token = /"(\S+) return"/u.exec(open.question)[1];
      const answered = await loop.invoke("answer", { ref: "03", text: token + " keep migration in May" });
      assert.match(answered.decision.message, /aof work resume 03$/u);
      const { state } = await loop.resume();
      assert.equal(state.loopRunId, halted.loopRunId);
      assert.deepEqual(loop.trace, ["review", "formulate", "build"]);
    } finally { await loop.cleanup(); }
  } },
  { name: "237 task02 · a resume records no second start", async run() {
    const loop = await autonomousLoop({ reviews: [[onD3]], decided: true, autonomous: false });
    try {
      const { state: halted } = await loop.run();
      const [open] = await loop.invoke("questions", {});
      await loop.invoke("answer", { ref: "03", text: /"(\S+) return"/u.exec(open.question)[1] + " keep migration in May" });
      const { state } = await loop.resume();
      assert.equal(state.act.act, "halt", "the resumed loop halts again");
      const starts = (await loop.history()).filter(r => r.brief.phase === "loop-start");
      assert.deepEqual(starts.map(r => [r.brief.loop.loopRunId, r.state]), [[halted.loopRunId, "done"]]);
    } finally { await loop.cleanup(); }
  } },
  ...[
    ["--autonomous", { autonomous: true }, d => assert.equal(d.autonomous, true)],
    ["--refine whole_item", { refine: "whole_item" }, d => assert.equal(d.refine, "whole-item")],
    ["--supervised", { supervised: true }, d => assert.equal(d.supervised, true)],
    ["--thinking refine=high", { thinking: ["refine=high"] }, d => assert.match(JSON.stringify(d.sessions), /"refine":\{[^}]*"high"/u)],
    ["(none)", {}, d => { assert.equal(d.level, "L2"); assert.equal(d.cap, 3); }],
  ].map(([flags, input, restored]) => ({
    name: "237 task02 outline · the start record carries " + flags,
    async run() {
      const loop = await autonomousLoop({ reviews: ["none", "clean"], decided: true, autonomous: false, extra: input });
      try {
        const { state: halted } = await loop.run();
        assert.equal(halted.act.stop, "decision-review-missing");
        const [start] = (await loop.history()).filter(r => r.brief.phase === "loop-start");
        assert.equal(start.brief.loop.loopRunId, halted.loopRunId);
        restored(start.brief.loop);
        const { state } = await loop.resume();
        assert.equal(state.loopRunId, halted.loopRunId, JSON.stringify(state.act));
        const refine = (await loop.history()).find(r => r.brief.loop?.phase === "refine");
        assert.ok(refine, "the resumed loop drove refine");
        // The flags are the start's; the review's progress (`owed`, `state`) is read live, per drive.
        const flagsOf = ({ phase, cycle, id, parent, decisionReview, ...flags }) => ({ ...flags,
          reviewer: decisionReview && { model: decisionReview.model, effort: decisionReview.effort, attempts: decisionReview.attempts } });
        assert.deepEqual(flagsOf(refine.brief.loop), flagsOf(start.brief.loop));
        restored(refine.brief.loop);
      } finally { await loop.cleanup(); }
    },
  })),
  { name: "237 D10 · decisions left unreviewed before a story's build are reviewed, returned and revised, and the build follows", async run() {
    const loop = await autonomousLoop({ reviews: [[onD3], "clean"], decided: true, keepStory: true });
    try {
      const { state } = await loop.run();
      assert.deepEqual(loop.trace, ["review", "revise", "review", "build"], JSON.stringify(state.act));
      const [returned] = await loop.resolutions();
      assert.deepEqual(returned.brief.decisionProgress.answers.map(a => [a.action, a.by]), [["return", "run"]]);
    } finally { await loop.cleanup(); }
  } },
  { name: "237 D10 · a decision added during build is reviewed before the immediate verify drive", async run() {
    const loop = await autonomousLoop({ reviews: ["clean"], decideDuringBuild: true, keepStory: true });
    try {
      const { state, lines } = await loop.run();
      assert.deepEqual(loop.trace, ["build", "review", "verify"], JSON.stringify([state.act, lines]));
      assert.equal((await loop.reviews()).length, 1);
    } finally { await loop.cleanup(); }
  } },
  { name: "237 D10 · findings after build revise the owner and resume verify without rebuilding", async run() {
    const loop = await autonomousLoop({ reviews: [[onD3], "clean"], decideDuringBuild: true, keepStory: true });
    try {
      const { state } = await loop.run();
      assert.deepEqual(loop.trace, ["build", "review", "revise", "review", "verify"], JSON.stringify(state.act));
      assert.match(loop.revised[0], /refine 03 .*--revise-decisions D3/u);
    } finally { await loop.cleanup(); }
  } },
  { name: "237 D10 · an incomplete review after build halts once before verification", async run() {
    const loop = await autonomousLoop({ reviews: ["none"], decideDuringBuild: true, keepStory: true });
    try {
      const { state, lines } = await loop.run();
      assert.deepEqual(loop.trace, ["build", "review"]);
      assert.equal(state.act.stop, "decision-review-missing");
      assert.equal(state.act.ref, "03");
      assert.equal(lines.filter(line => line.includes("halted on decision-review-missing")).length, 1);
    } finally { await loop.cleanup(); }
  } },
  { name: "237 D10 · a settle refused on the decision gate reroutes to refine; any other refusal is rethrown", async run() {
    const { createDecisionGate } = await import("../../packages/work-loop/src/decision-review/boundary.mjs");
    const owed = { subject: { owner: "03", revision: "r1", owed: true }, returned: [], choice: null, checkpoint: null };
    const halted = [], coordinated = [];
    const make = (read, answer) => createDecisionGate({ autonomous: true, narrate: async () => {}, check: async () => read,
      coordinate: async gate => { coordinated.push(gate.subject.revision); return answer; }, halt: async (owner) => { halted.push(owner); return { halt: owner }; } });
    const refusal = Object.assign(new Error("Decision review required for 03"), { code: "decision-review-missing", detail: { owner: "03" } });
    assert.deepEqual(await make(owed, { state: "returned" }).refused(refusal, "03/01"), { reroute: { act: "drive", ref: "03", phase: "refine" } });
    const settled = make(owed, { state: "retained", message: "retained" });
    assert.deepEqual(await settled.refused(refusal, "03/01"), { proceed: true });
    assert.ok((await settled.refused(refusal, "03/01")).halt, "the same decisions refused twice halt");
    assert.deepEqual(coordinated, ["r1", "r1"], "a repeated refusal cannot spend another review");
    owed.subject.owed = false;
    assert.ok((await settled.refused(refusal, "03/01")).halt, "the record already shows clearance");
    assert.deepEqual(halted, ["03", "03"]);
    owed.subject = { ...owed.subject, owed: true, revision: "r2" };
    assert.deepEqual(await settled.gate("03/01"), { proceed: true });
    assert.deepEqual(coordinated, ["r1", "r1", "r2"]);
    await assert.rejects(make(owed, { state: "returned" }).refused(new Error("other"), "03/01"), /other/u);
    await assert.rejects(make(null, null).refused(refusal, "03/01"), /Decision review required/u);
  } },
  { name: "237 task03 E13 · the halt prints the finding once, labelled, with its answer commands", async run() {
    const loop = await autonomousLoop({ reviews: [[onD3]], autonomous: false });
    try {
      const { state, lines } = await loop.run();
      assert.equal(state.act.stop, "decision-review-missing");
      const output = lines.join("\n");
      assert.equal(output.split("Who should own the key?").length - 1, 1, output);
      const halt = lines.find(line => line.includes("halted on decision-review-missing"));
      assert.ok(halt, output);
      assert.match(halt, /Resume with: aof work resume 03/u);
      assert.doesNotMatch(halt, /Who should own the key|Finding:/u);
      const block = output.slice(output.indexOf("Finding: F1"));
      assert.match(block, /^Finding: F1\nDecision: D3\nCitation: DECISIONS\.md:3\nAffected: Platform holds the client key\nConsequence: A new client needs platform changes\nQuestion: Who should own the key\?\nKeep: aof work answer 03 "\S+ keep <reason>"\nReturn: aof work answer 03 "\S+ return"\naof work questions/u);
      const [open] = await loop.invoke("questions", {});
      const reader = await loop.invoke("drive-decision-review", { ref: "03" });
      for (const text of [open.question, reader.message]) {
        assert.ok(text.includes(block.split("\naof work questions")[0]), text);
      }
    } finally { await loop.cleanup(); }
  } },
];

export const independentReviewDriveTests = [
  { name: "230/06 driven E1 E3 E4 · the decision turn yields, suppression persists and the first writer follows clearance", async run() {
    for (const suppressed of [false, true]) {
      const fx = await loopFixture({ tasks: false });
      try {
        const root = fx.projectRoot;
        const owner = { ref: "03", dir: fx.milestoneDir, type: "milestone" };
        rmSync(path.join(owner.dir, "stories"), { recursive: true });
        fx.workspace.config.work.agents = { decisionReview: { model: "sonnet", effort: "high" } };
        const asset = renderBundleOutputsWithConfig(loadBundle({ config: fx.workspace.config }), fx.workspace.config, { runtimes: ["claude"] })
          .find(o => o.path.endsWith("decision-review.md"));
        mkdirSync(path.dirname(path.join(root, asset.path)), { recursive: true });
        writeFileSync(path.join(root, asset.path), asset.content);
        mkdirSync(path.dirname(fx.workspace.configPath), { recursive: true });
        writeFileSync(fx.workspace.configPath, JSON.stringify(fx.workspace.config));
        initRepo(root);
        const source = fakeStopSource();
        const trace = [];
        const fake = createFakePtySpawn({ onWrite({ chunk, emitExit }) {
          if (chunk.includes("--decide-only")) {
            trace.push("decide");
            writeFileSync(path.join(owner.dir, "ARCHITECTURE.md"), "## ADR-003 · Interface\nShared\n");
          } else if (chunk.includes("Clean shape:")) {
            trace.push("review");
            writeFileSync(path.join(root, /report to (\S+) /u.exec(chunk)[1]), /Clean shape: (.+)/u.exec(chunk)[1]);
          } else {
            trace.push(chunk.includes("--after-decide") ? "formulate" : chunk.slice(0, 80));
            source.raise(1, "SIGINT");
          }
          emitExit(0);
        } });
        const ctx = { ...fx.ctx, stopSource: source, agentSessionDriverOptions: { trustWorktree: async () => {}, ptySpawn: fake.spawn, which: createFakeWhich(["claude"]),
          watchTranscriptSessionId: async () => "phase-" + trace.length, commandDelayMs: 0 } };
        const { state } = await runCollected({ scope: owner.ref, refine: "whole-item", autonomous: true, noDecisionReview: suppressed }, ctx);
        assert.deepEqual(trace, suppressed ? ["decide"] : ["decide", "review", "formulate"], JSON.stringify(state.act));
        const records = await runStore.readRuns(owner);
        assert.equal(records.find(r => r.brief.decisionCheckpoint)?.brief.decisionCheckpoint.all, true);
        if (suppressed) {
          assert.equal(state.act.stop, "decision-review-missing");
          const resumed = await _aofApplication.getCommand("work:resume").run({ ref: owner.ref }, ctx);
          assert.match(resumed.message, /suppressed/u);
          assert.deepEqual(trace, ["decide"]);
        }
      } finally { await fx.cleanup(); }
    }
  } },
  { name: "230/06 E1–E5 E11 · a new decision pauses the whole scope before contracts and resumes once", async run() {
    await decisionLaunch({ async recover({ drive, history, item, calls, register, entry, invoke, cli }) {
      const checkpoint = { checkpoint: item.ref, all: true, autonomous: true };
      writeFileSync(register, "");
      assert.equal((await drive(checkpoint)).state, "deferred");
      assert.equal(calls.length, 0);
      writeFileSync(register, entry);
      const paused = await drive(checkpoint);
      assert.equal(paused.state, "outstanding");
      assert.match(paused.message, /sonnet.*work drive decision-review 08/u);
      const plan = JSON.parse(readFileSync(path.join(item.dir, "execution/plan.json"))).steps.map(s => s.step);
      assert.ok(plan.indexOf("refine") < plan.indexOf("decision-review") && plan.indexOf("decision-review") < plan.indexOf("build"));
      const saved = (await history()).at(-1);
      assert.equal(saved.state, "done");
      assert.equal(saved.brief.decisionCheckpoint.revision, paused.revision);
      assert.equal(saved.brief.decisionCheckpoint.autonomous, true);
      const existing = path.join(item.dir, "tasks/01_existing.feature");
      const before = readFileSync(existing);
      assert.match((await drive()).message, /--all --autonomous/u);
      assert.equal(cli("drive", "decision-review", item.ref, "--checkpoint", item.ref, "--all", "--autonomous").state, "covered");
      assert.equal(calls.length, 1);
      assert.deepEqual(readFileSync(existing), before);
      writeFileSync(register, entry + entry.replace("D1", "D2"));
      await assert.rejects(invoke("run-start", { ref: item.ref, brief: { phase: "build" } }), { code: "decision-review-missing" });
      assert.equal((await drive(checkpoint)).state, "outstanding");
      assert.equal(calls.length, 1);
    } });
  } },
  { name: "230/06 F-14 · cleared checkpoints restore whole scope and autonomy independently", async run() {
    for (const all of [false, true]) for (const autonomous of [false, true]) {
      await decisionLaunch({ async recover({ drive, history, item }) {
        const paused = await drive({ checkpoint: item.ref, all, autonomous });
        assert.equal(paused.state, "outstanding");
        const saved = (await history()).at(-1).brief.decisionCheckpoint;
        assert.equal(saved.all, all);
        assert.equal(saved.autonomous, autonomous);
        const cleared = await drive();
        assert.equal(cleared.state, "covered");
        const flags = cleared.message.split("$aof-refine " + item.ref)[1];
        assert.ok(flags != null, cleared.message);
        assert.equal(flags.includes("--all"), all);
        assert.equal(flags.includes("--autonomous"), autonomous);
      } });
    }
  } },
  { name: "230/06 E6–E9 · child builds and lane requests read current parent clearance", async run() {
    const fx = await loopFixture();
    try {
      const ref = "03/01";
      const adr = path.join(fx.milestoneDir, "ARCHITECTURE.md");
      writeFileSync(adr, "## ADR-003 · Interface\nShared\n");
      const invoke = (id, args) => _aofApplication.getCommand("work:" + id).run({ ref, ...args }, asOperator(fx.ctx));
      assert.ok((await invoke("drive-build", { dryRun: true })).command);
      fx.workspace.config.work.agents = { decisionReview: { model: "sonnet" } };
      const child = { ref, type: "story", dir: fx.storyDir };
      const missing = error => error.code === "decision-review-missing" && error.message.includes("aof work drive decision-review 03");
      for (const [id, args] of [["drive-build", {}], ["build", {}], ["run-start", { brief: { phase: "build" } }], ["dispatch", {}]]) {
        await assert.rejects(invoke(id, args), missing, id);
      }
      assert.deepEqual(await runStore.readRuns(child), []);
      await invoke("drive-decision-review", { ref: "03", skipDecisionReview: "approved migration" });
      const run = await invoke("run-start", { brief: { phase: "build" } });
      assert.equal(run.brief.phase, "build");
      writeFileSync(adr, "## ADR-003 · Interface\nEdited\n");
      await assert.rejects(invoke("drive-build", { run: run.runId }), missing);
    } finally { await fx.cleanup(); }
  } },
  { name: "230/06 E9 · a parked finding precedes a build and an ordinary run remains administrative", async run() {
    await decisionLaunch({ output: challenged, async recover({ drive, invoke, calls, item, ctx }) {
      const ref = item.ref;
      const admin = await invoke("run-start", { ref });
      assert.equal(admin.brief.capture, undefined);
      await transitions.transitionRunComplete(item, { runId: admin.runId, outcome: "done" });
      const waiting = await drive();
      assert.equal(waiting.state, "waiting");
      await assert.rejects(invoke("answer", { ref, text: waiting.decisionToken + " keep automatic" }, { ...ctx, loopDrive: {} }),
        { code: "decision-answer-operator" });
      await assert.rejects(invoke("drive-build", { ref }), /questions.*F1.*work answer 08/su);
      assert.equal(calls.length, 1);
    } });
  } },
  { name: "230/05 E1–E3 · recovery uses the recorded budget and never starts a build", async run() {
    for (const success of [true, false]) {
      let n = 0;
      await decisionLaunch({ output: pass => ++n === 2 && success ? pass : null, async recover({ drive, calls, resume, history, cli }) {
        assert.equal((await drive()).spent, 1);
        const second = await drive();
        assert.equal(second.state, success ? "covered" : "incomplete");
        if (!success) assert.match((await resume()).message, /2 of 2.*--skip-decision-review/u);
        assert.equal(cli("drive", "decision-review", "08").state, second.state);
        assert.equal(calls.length, 2);
        assert.deepEqual((await history()).map(r => r.brief.phase), ["decision-review", "decision-review"]);
      } });
    }
  } },
  { name: "230/05 F-18 · relabelling a challenge cannot restore an earlier clean subset", async run() {
    let reviews = 0;
    await decisionLaunch({ output: pass => ++reviews === 1 ? pass
      : { ...pass, verdict: "findings", findings: [{ ...challenge, decisionId: "D2" }] },
    async recover({ drive, item, register, entry }) {
      assert.equal((await drive()).state, "covered");
      const second = entry.replace("D1", "D2");
      writeFileSync(register, entry + second);
      const waiting = await drive();
      assert.equal(waiting.state, "waiting");
      for (const stage of ["build", "verify"]) {
        const label = "- **Stage:** " + stage + "\n";
        writeFileSync(register, entry + second + label + entry.replace("D1", "D3") + label);
        const subject = await decisionSubject(item, { readRuns: runStore.readRuns });
        assert.equal(subject.owed, true);
        assert.deepEqual(subject.members.map(m => m.id), ["D1", "D2"]);
        assert.equal((await drive()).decisionToken, waiting.decisionToken);
      }
      assert.equal(reviews, 2);
    } });
  } },
  { name: "230/05 F-28 · mixed keep or return leaves the same question open", async run() {
    await decisionLaunch({ output: challenged, async recover({ drive, answer }) {
      const first = await drive();
      for (const text of ["keep until June or return", "keep temporarily AND RETURN"]) {
        await assert.rejects(answer(first.decisionToken + " " + text), { code: "decision-answer-invalid" });
        assert.equal((await drive()).decisionToken, first.decisionToken);
      }
    } });
  } },
  { name: "230/05 F-29 · a delivered return survives a skip before acknowledgement", async run() {
    await decisionLaunch({ output: challenged, async recover({ ctx, item, drive, history, answer, resume }) {
      const first = await drive();
      const second = await answer(first.decisionToken + " keep migration in May");
      const channel = _aofApplication.loop.askRequest;
      const dir = channel.loopAsksDir(ctx.globalWorkStoreOptions.env);
      const ask = await channel.readAsk(dir, second.runId);
      const text = second.decisionToken + " return";
      await channel.answerAsk(dir, { workspaceId: ask.workspaceId, ref: item.ref, text });
      await assert.rejects(drive({ skipDecisionReview: "temporary bridge" }), /delivered/u);
      assert.equal((await channel.readAsk(dir, second.runId)).answer, text);
      assert.equal((await resume()).state, "returned");
      assert.equal((await drive()).state, "returned");
      const stored = (await history()).find(run => run.runId === second.runId);
      assert.deepEqual(stored.brief.decisionProgress.answers.map(a => a.action), ["keep", "return"]);
      assert.equal(stored.asks[1].answer, text);
    } });
  } },
  { name: "230/05 E4–E7 · current token, parked delivery, replay and operator retention", async run() {
    await decisionLaunch({ output: challenged, async recover({ drive, answer, invoke, history, calls, item, ctx, resume }) {
      const [a, b] = await Promise.all([drive(), drive()]);
      assert.ok([a, b].some(r => r.state === "active"));
      const first = await drive();
      assert.match(first.message, /F1.*keep <reason>/u);
      const persisted = (await history()).find(r => r.runId === first.runId).asks;
      assert.equal(persisted.length, 1, "concurrent delivery and replay record the first question once");
      assert.ok(persisted[0].question.includes(first.decisionToken));
      assert.equal((await invoke("questions", {})).length, 1);
      for (const text of ["keep   ", "skip", "keep why and return"]) await assert.rejects(answer(first.decisionToken + " " + text));
      const second = await answer(first.decisionToken + " keep migration in May");
      assert.match(second.message, /F2.*return/u);
      await assert.rejects(answer(first.decisionToken + " return"));
      const channel = _aofApplication.loop.askRequest;
      const dir = channel.loopAsksDir(ctx.globalWorkStoreOptions.env);
      const ask = await channel.readAsk(dir, second.runId);
      await channel.answerAsk(dir, { workspaceId: ask.workspaceId, ref: item.ref, text: second.decisionToken + " keep public" });
      assert.equal((await resume()).state, "retained");
      assert.equal((await drive()).state, "retained");
      assert.equal((await invoke("questions", {})).length, 0);
      const records = await history();
      const settled = records.find(r => r.runId === first.runId);
      assert.equal(settled.asks.length, 2);
      assert.ok(settled.asks[1].question.includes(second.decisionToken));
      assert.deepEqual(settled.brief.decisionProgress.answers.map(a => a.reason), ["migration in May", "public"]);
      assert.equal(records[0].brief.decisionReviewResult.verdict, "findings");
      assert.equal(calls.length, 1);
    } });
  } },
  { name: "230/05 E8 E9 · return only named decisions and carry only unchanged evidence", async run() {
    for (const change of [true, false]) {
      let n = 0;
      await decisionLaunch({ output: pass => ({ ...pass, verdict: "findings", findings: ++n === 1
        ? [{ ...challenge, decisionId: "D2" }, challenge] : [{ ...challenge, ...(change ? { consequence: "Shared key" } : {}) }] }),
      async recover({ drive, answer, register, entry, calls }) {
        writeFileSync(register, entry + entry.replace("D1", "D2"));
        const second = await answer((await drive()).decisionToken + " return");
        assert.deepEqual((await answer(second.decisionToken + " keep public")).returned, ["D2"]);
        assert.equal((await drive()).state, "returned");
        writeFileSync(register, entry + entry.replace("D1", "D3"));
        assert.equal((await drive()).state, change ? "waiting" : "retained");
        assert.equal(calls.length, 2);
      } });
    }
  } },
  { name: "230/05 task05 F-22 · rewording carries the reason only for one unchanged concern", async run() {
    for (const change of ["reword", "content", "citation", "affected", "consequence", "duplicate", "prior duplicate"]) {
      const revised = { ...challenge, question: "Where will the key be held?", affected: " Platform  holds the client key " };
      if (["citation", "affected", "consequence"].includes(change)) revised[change] += " changed";
      const before = [challenge, { ...challenge, decisionId: "D2" }];
      const after = [{ ...challenge, decisionId: "D3" }, revised];
      if (change === "prior duplicate") before.push({ ...challenge, question: "Why?" });
      if (change === "duplicate") after.push(challenge);
      let n = 0;
      await decisionLaunch({ output: pass => ({ ...pass, verdict: "findings", findings: ++n === 1 ? before : after }),
        async recover({ drive, answer, register, entry, history }) {
          writeFileSync(register, entry + entry.replace("D1", "D2"));
          const first = await drive();
          const second = await answer(first.decisionToken + " keep public");
          let result = await answer(second.decisionToken + " return");
          if (change === "prior duplicate") result = await answer(result.decisionToken + " keep private");
          assert.deepEqual(result.returned, ["D2"]);
          const text = change === "content" ? entry.replace("Hold key", "Delegate") : entry;
          writeFileSync(register, text + entry.replace("D1", "D3"));
          const third = await drive();
          const next = await answer(third.decisionToken + " keep agreed");
          const records = await history();
          const old = records.find(r => r.runId === first.runId).brief.decisionProgress;
          const progress = records.find(r => r.runId === third.runId).brief.decisionProgress;
          assert.notEqual(progress.reviewRunId, old.reviewRunId);
          assert.equal(old.answers[0].id, "F1");
          if (change === "reword") {
            assert.equal(next.state, "retained");
            assert.deepEqual(progress.answers[0], { ...old.answers[0], id: "F2", from: old.reviewRunId });
          } else {
            assert.equal(next.state, "waiting", change);
            assert.match(next.message, /F2/u);
            assert.deepEqual(progress.answers.map(a => a.decisionId), ["D3"]);
          }
        } });
    }
  } },
  { name: "230/05 E10 E11 · reasoned operator exception closes only this revision", async run() {
    await decisionLaunch({ output: challenged, async recover({ drive, answer, invoke, register, entry, ctx, history, calls }) {
      const skip = { skipDecisionReview: "temporary bridge" };
      await answer((await drive()).decisionToken + " keep public");
      for (const args of [{ skipDecisionReview: " " }, { ...skip, ref: "08/01" }, { ...skip, ref: "08-09" }, { skip: true }])
        await assert.rejects(drive(args));
      await assert.rejects(drive(skip, { ...ctx, loopDrive: {} }));
      assert.equal((await drive(skip)).state, "skipped");
      assert.equal((await invoke("questions", {})).length, 0);
      await assert.rejects(drive(skip));
      assert.equal((await history()).at(-1).brief.decisionProgress.answers[0].reason, "public");
      writeFileSync(register, entry.replace("Hold", "Return"));
      const next = await drive();
      assert.equal(next.state, "waiting");
      writeFileSync(register, entry.replace("Hold", "Change"));
      await assert.rejects(drive(skip), /changed/u);
      await assert.rejects(answer(next.decisionToken + " return"), /changed/u);
      assert.equal(calls.length, 2);
    } });
  } },
  { name: "230/04 F-01 · a checkpoint inherits omitted Codex choices and refuses unsupported pins before launch", async run() {
    const catalog = ["native-default", "native-alt"].map((model, i) => ({
      ...codexFixture().fixture.models[0], id: model, model, isDefault: i === 0, defaultReasoningEffort: "high",
    }));
    for (const model of [null, "native-alt"]) for (const effort of [null, "xhigh"]) {
      const { result, calls, saved, current } = await decisionLaunch({ runtime: "codex", catalog, selection: { model, effort } });
      assert.equal(result.state, "covered", result.message);
      assert.equal(current.owed, false);
      assert.equal(saved.revision, current.revision);
      assert.equal(saved.verdict, "clean");
      assert.equal(calls.filter(c => c.method === "thread/start").length, 1);
      const turns = calls.filter(c => c.method === "turn/start");
      assert.equal(turns.length, 1);
      assert.equal(turns[0].params.model, model ?? "native-default");
      assert.equal(turns[0].params.effort, effort ?? "high");
    }
    const { result, calls, saved, current } = await decisionLaunch({ runtime: "codex", catalog,
      selection: { model: "absent-model", effort: null } });
    assert.match(result.message, /Unsupported Codex model absent-model/u);
    assert.equal(saved.status, "incomplete");
    assert.equal(current.owed, true);
    assert.equal(calls.some(c => ["thread/start", "thread/resume", "turn/start"].includes(c.method)), false);
  } },
  { name: "230/04 F-24 · historical registers exclude session metadata on both transports", async run() {
    for (const runtime of ["claude", "codex"]) {
      const { evidence } = await decisionLaunch({ runtime });
      const history = JSON.parse(evidence).documents.find(d => d.history).history;
      assert.match(history, /Hold key/u);
      assert.doesNotMatch(history, /HISTORY_SECRET|OLD_CHAT|CHAT_MARKER/u);
    }
  } },
  { name: "230/04 F-44 · history must be an earlier decision register and sources must be code", async run() {
    for (const runtime of ["claude", "codex"]) {
      // The owner's own register is current, and a later item is not earlier work.
      const owner = runtime === "codex" ? "wiki/work/154_milestone_fixture" : "wiki/work/08_story_platform";
      const later = runtime === "codex" ? "wiki/work/200_milestone_later" : "wiki/work/09_milestone_later";
      for (const references of [{ history: ["request.md"] }, { history: [owner + "/STORY.md"] },
        { history: [owner + "/DECISIONS.md"] }, { history: [owner + "/ARCHITECTURE.md"] }, { history: [later + "/DECISIONS.md"] },
        { history: ["wiki/work/DECISIONS.md"] }, { sources: ["request.md"] }]) {
        await assert.rejects(decisionLaunch({ runtime, references }), /Unapproved review reference/u, JSON.stringify(references));
      }
    }
  } },
  { name: "230/04 F-25 · ignored sibling records and local config are protected", async run() {
    for (const name of ["wiki/work/07_story_peer/runs/r7.json", "wiki/work/07_story_peer/runs/.heartbeats.ndjson.batch",
      ".aof/aof.config.local.json"]) {
      const { saved } = await decisionLaunch({ edit({ root }) {
        const target = path.join(root, name);
        mkdirSync(path.dirname(target), { recursive: true });
        writeFileSync(target, "{}");
      } });
      assert.equal(saved.status, "incomplete", name);
      assert.match(saved.reason, /Reviewer changed/u);
    }
    // Widening access to an ignored file leaves its bytes unchanged.
    const { saved } = await decisionLaunch({ localConfig: 0o600, edit({ root }) {
      chmodSync(path.join(root, ".aof/aof.config.local.json"), 0o644);
    } });
    assert.equal(saved.status, "incomplete");
    assert.match(saved.reason, /aof\.config\.local\.json/u);
  } },
  { name: "230/04 F-26 · a public drive cannot borrow a coordinated decision run", async run() {
    for (const runtime of ["claude", "codex"]) for (const publicDrive of [true, "verify"]) await decisionLaunch({ runtime, publicDrive });
    await decisionLaunch({ async recover({ drive, calls }) {
      assert.equal((await drive()).state, "covered");
      assert.equal(calls.length, 1);
    } });
  } },
  { name: "230/04 F-27 · report fields must be unique even when escaped", async run() {
    const expected = { kind: "decision-review", owner: "08", revision: "A", reviewRunId: "r8" };
    const members = [{ id: "D1" }];
    const report = JSON.stringify({ ...expected, verdict: "findings",
      findings: [{ ...challenge, question: 'Is "title": "a:b" valid?' }] }, null, 2);
    assert.equal(checkReport(report, expected, members).verdict, "findings");
    assert.equal(checkReport(report.slice(0, -1) + ',"verdict":"clean","findings":[]}', expected, members), null);
    assert.equal(checkReport(report.replace('"question":', '"qu\\u0065stion":"First?", "question":'), expected, members), null);
  } },
  { name: "230/04 E4 E5 E6 · installed guidance precedes fresh bounded reviews and report persistence", async run() {
    for (const runtime of ["claude", "codex"]) for (const version of ["1", "2"]) {
      const { typed, evidence, saved, subject } = await decisionLaunch({ runtime, version });
      assert.equal(saved.verdict, "clean", JSON.stringify(saved));
      assert.deepEqual(saved.findings, []);
      assert.ok(typed.includes(subject.revision) && typed.includes(saved.reviewRunId));
      assert.match(evidence, runtime === "codex" ? /SPEC\.md.*Independent clients/u : /STORY\.md.*Standalone registration/u);
      assert.doesNotMatch(evidence, runtime === "codex" ? /Standalone registration/u : /Independent clients/u);
      assert.match(evidence, /Earlier integration/u);
      assert.match(evidence, /export const app/u);
      assert.match(evidence, runtime === "codex" ? /ADR-003/u : /Resume prior session/u);
      assert.doesNotMatch(typed + evidence, /MARKER|SECRET_ID|OLD_CHAT|https:|\x1b/u);
    }
    await decisionLaunch({ lens: "missing", runtime: "codex", version: "2" });
    await decisionLaunch({ lens: "incompatible" });
    await decisionLaunch({ coordinated: false });
  } },
  { name: "230/04 F-20 · full decisions and history travel outside the bounded prompt and resist substitution", async run() {
    for (const runtime of ["codex", "claude"]) {
      const { typed, evidence, saved } = await decisionLaunch({ runtime, oversized: true,
        output: pass => ({ ...pass, verdict: "findings", findings: [{ ...challenge, decisionId: "D2" }] }) });
      assert.ok(typed.length < 8000);
      assert.doesNotMatch(typed, /End of decision|End of history/u);
      assert.ok(evidence.includes("x".repeat(22000) + " End of decision"));
      assert.match(evidence, /End of history/u);
      assert.doesNotMatch(evidence, /OLD_CHAT|https:|MARKER/u);
      assert.equal(saved.findings[0].decisionId, "D2");
    }
    for (const replace of [false, true]) {
      const { saved } = await decisionLaunch({ edit({ input }) {
        const original = readFileSync(input);
        if (replace) rmSync(input);
        else chmodSync(input, 0o600);
        writeFileSync(input, replace ? original : "different");
      } });
      assert.equal(saved.status, "incomplete");
    }
  } },
  { name: "230/04 F-16 · neither reviewer can skip or answer a different owner's open finding", async run() {
    await decisionLaunch({ output: challenged, async recover({ ctx, drive, invoke, history, item }) {
      const waiting = await drive();
      assert.equal(waiting.state, "waiting");
      const before = await history();
      for (const runtime of ["claude", "codex"]) {
        const { identity } = await decisionLaunch({ runtime, owner: "09" });
        const automated = { ...ctx, globalWorkStoreOptions: { env: { ...ctx.globalWorkStoreOptions.env, ...identity } } };
        await assert.rejects(drive({ skipDecisionReview: "reviewer" }, automated), /Only an operator/u);
        await assert.rejects(invoke("answer", { ref: item.ref, text: waiting.decisionToken + " keep reviewer" }, automated),
          { code: "decision-answer-operator" });
        assert.deepEqual(await history(), before);
      }
      assert.equal((await drive()).decisionToken, waiting.decisionToken);
    } });
  } },
  { name: "230/04 task13 F-23 · the installed hook may append only the active reviewer's heartbeat", async run() {
    const seed = JSON.stringify({ runId: "old", at: "2026-01-01T00:00:00.000Z" }) + "\n";
    for (const change of ["create", "append", "other", "replace", "truncate", "future", "extra", "partial", "batch"]) {
      const { saved } = await decisionLaunch({ seedQueue: change === "create" ? undefined : seed,
        edit({ item, input }) {
          const { reviewRunId: runId } = JSON.parse(readFileSync(input));
          const file = path.join(item.dir, "runs/.heartbeats.ndjson");
          if (["create", "append"].includes(change)) {
            execFileSync(process.execPath, [fileURLToPath(new URL("../../packages/core/assets/hooks/run-heartbeat-enqueue.mjs", import.meta.url))],
              { env: { ...process.env, AOF_RUN_ID: runId, AOF_RUN_ITEM_DIR: item.dir } });
            assert.ok(readFileSync(file, "utf8").includes(runId));
            return;
          }
          const event = { runId, at: new Date().toISOString() };
          if (change === "other") event.runId = "other";
          if (change === "future") event.at = "2999-01-01T00:00:00.000Z";
          if (change === "extra") event.approved = true;
          if (change === "replace") writeFileSync(file, seed.replace("old", "new"));
          if (change === "truncate") writeFileSync(file, "");
          appendFileSync(file + (change === "batch" ? ".batch" : ""), JSON.stringify(event) + (change === "partial" ? "" : "\n"));
        } });
      assert.equal(saved.status, ["create", "append"].includes(change) ? "complete" : "incomplete", change);
    }
  } },
  { name: "230/04 E7 E8 · only a closed challenge receives an ID and substituted output fails", async run() {
    const { saved } = await decisionLaunch({ output: pass => ({ ...pass, verdict: "findings", findings: [challenge] }) });
    assert.deepEqual(saved.findings, [{ ...challenge, id: "F1" }]);
    for (const options of [{ output: () => null }, { output: () => "{" }, { output: () => "{}{}" }, { exit: 1 },
      { cancel: true }, { output: () => "x".repeat(REPORT_BYTES + 1) }, { output: pass => ({ ...pass, reviewRunId: "r7" }) }]) {
      const result = await decisionLaunch(options);
      assert.equal(result.saved.status, "incomplete");
      assert.equal(result.saved.verdict, undefined);
    }
    const expected = { kind: "decision-review", owner: "08", revision: "A", reviewRunId: "r8" };
    const valid = { ...expected, verdict: "findings", findings: [challenge] };
    for (const patch of [{ kind: "code-review" }, { kind: "security-review" }, { owner: "7" }, { revision: "B" },
      { verdict: "clean" }, { extra: true }, { status: "done" }, { skip: "reason" }, { answer: "keep" },
      ...[{ decisionId: "D99" }, { citation: " " }, { consequence: null }, { question: "" }, { id: "F1" }, { answer: "keep" }]
        .map(change => ({ findings: [{ ...challenge, ...change }] }))]) {
      assert.equal(checkReport(JSON.stringify({ ...valid, ...patch }), expected, [{ id: "D1" }]), null);
    }
  } },
  { name: "230/04 E9 E10 · protect the entire review subject and recheck membership after completion", async run() {
    for (const name of ["ARCHITECTURE.md", "DECISIONS.md", "STORY.md", "tasks/00_new.feature", "tasks/01_existing.feature",
      "src/app.mjs", ".aof/aof.config.json", "other.json", "stories/01_story_ready/runs/peer.json"]) {
      const result = await decisionLaunch({ runtime: name === "ARCHITECTURE.md" ? "codex" : "claude", edit({ root, item, file }) {
        const target = path.join(name === "other.json" ? path.dirname(file) : /^(?:src|\.aof|stories)/u.test(name) ? root : item.dir, name);
        mkdirSync(path.dirname(target), { recursive: true });
        if (["DECISIONS.md", ".aof/aof.config.json"].includes(name)) rmSync(target);
        else writeFileSync(target, "changed");
      } });
      assert.equal(result.saved.status, "incomplete", name);
      if (name === "ARCHITECTURE.md") assert.match(result.saved.reason, /ARCHITECTURE/u);
    }
    await decisionLaunch({ async verify({ item, record, saved, register, entry }) {
      const read = () => decisionSubject(item, { readRuns: runStore.readRuns });
      assert.equal((await read()).owed, true);
      await transitions.transitionRunComplete(item, { runId: record.runId, outcome: "done" });
      assert.equal((await read()).owed, false);
      writeFileSync(register, entry + entry.replace("D1", "D2"));
      assert.equal((await read()).owed, true);
      assert.deepEqual((await runStore.readRuns(item))[0].brief.decisionReviewResult, saved);
    } });
  } },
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
        assert.equal(plan.phases.build.runtime, "codex");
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
      const fx = await reviewFixture({ session: { models: { build: "claude-opus-4-8" } }, advisor: { runtime: "claude", model: "claude-sonnet-5-5" } });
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
    name: "2026-12-21 · a security review run by hand judges the change since a commit and records the lens the gate reads",
    async run() {
      const fx = await reviewFixture();
      try {
        const base = execFileSync("git", ["rev-parse", "HEAD"], { cwd: fx.projectRoot, encoding: "utf8" }).trim();
        writeFileSync(path.join(fx.projectRoot, "src", "app.mjs"), "export const app = 'built by hand';\n");
        const session = reviewSession({ answer: (pass) => report(pass) });
        const result = await reviewDriverCommand.run({ ref: "03/01", lens: "security", since: "HEAD" }, { workspace: fx.workspace, agentSessionDriverOptions: session.options });
        assert.equal(result.review.status, "complete", JSON.stringify(result.review));
        assert.match(session.typed.join("\n"), /^Lens: security/mu, "the session is told its lens");
        assert.match(session.typed.join("\n"), /src\/app\.mjs/u, "and the change since the commit");
        const [run] = await runStore.readRuns(fx.item);
        assert.equal(run.brief.reviewResult.lens, "security");
        assert.equal(run.brief.reviewResult.buildRunId, null, "a story built by hand has no build run to bind to");
        assert.ok(run.brief.reviewResult.changeId.startsWith(`${base}..`), run.brief.reviewResult.changeId);
      } finally {
        await fx.cleanup();
      }
    },
  },
  {
    name: "2026-12-21 · --lens and --since are a review's, a lens is code or security, and --since names a commit — each refused before any run",
    async run() {
      const fx = await reviewFixture();
      try {
        const session = reviewSession();
        const ctx = { workspace: fx.workspace, agentSessionDriverOptions: session.options };
        await assert.rejects(verifyDriverCommand.run({ ref: "03/01", lens: "security" }, ctx), { code: "drive-review-only" });
        await assert.rejects(reviewDriverCommand.run({ ref: "03/01", lens: "style" }, ctx), { code: "drive-review-lens-unknown" });
        await assert.rejects(reviewDriverCommand.run({ ref: "03/01", lens: "security", since: "no-such-commit" }, ctx), { code: "drive-review-since-unknown" });
        assert.equal(session.fake.spawnCalls.length, 0);
        assert.deepEqual(await runStore.readRuns(fx.item), []);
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
        assert.equal(plan.phases.build.runtime, "claude");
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

// 230/00 — real Git, run writer and driver. Only the model is scripted.
async function recordedBuild(item, edit, brief = { phase: "build" }) {
  const run = await runStore.startRun(item, { brief });
  edit();
  await runStore.completeRun(item, { runId: run.runId, outcome: "done" });
  return (await runStore.readRuns(item)).find(row => row.runId === run.runId);
}

independentReviewDriveTests.push({
  name: "230/00 F-30 · a fix cannot inherit a silently edited test",
  async run() {
    const fx = await reviewFixture({ codeReview: {} });
    const { item, projectRoot: root, workspace } = fx;
    try {
      const test = path.join(root, "price.test.js");
      await recordedBuild(item, () => writeFileSync(test, "original"));
      const first = reviewSession({ answer: pass => report(pass, [BLOCKER]) });
      const drive = options => reviewDriverCommand.run({ ref: item.ref }, { workspace, agentSessionDriverOptions: options });
      const { review } = await drive(first.options);
      writeFileSync(test, "intervening edit");
      await recordedBuild(item, () => writeFileSync(path.join(root, "src/app.mjs"), "fixed"),
        { phase: "build", review: { admittedBlockerClaims: review.blockers } });
      const next = reviewSession({ answer: pass => report(pass) });
      await assert.rejects(drive(next.options), { code: "review-capture-unavailable" });
      assert.equal(next.fake.spawnCalls.length, 0);
    } finally { await fx.cleanup(); }
  },
}, {
  name: "230/00 F-31 · undeclared work directory source stays covered independently of bookkeeping",
  async run() {
    const fx = await reviewFixture({ codeReview: {} });
    const { item, workspace } = fx;
    try {
      const file = path.join(workspace.workDir, "helper.js");
      const build = await recordedBuild(item, () => {
        writeFileSync(file, "original");
        writeFileSync(path.join(item.dir, "STATE.md"), "bookkeeping");
      });
      assert.deepEqual(build.brief.capture.paths, ["wiki/work/helper.js"]);
      writeFileSync(file, "edited");
      const next = reviewSession({ answer: pass => report(pass) });
      await assert.rejects(reviewDriverCommand.run({ ref: item.ref }, { workspace, agentSessionDriverOptions: next.options }),
        { code: "review-capture-unavailable" });
      assert.equal(next.fake.spawnCalls.length, 0);
    } finally { await fx.cleanup(); }
  },
}, {
  name: "230/00 F-32 · legacy build aliases must satisfy the same decision check",
  async run() {
    await decisionLaunch({ async recover({ invoke, item, history }) {
      for (const brief of [{ phase: "continue" }, { loop: { phase: "continue" } }]) {
        await assert.rejects(invoke("run-start", { ref: item.ref, brief }), { code: "decision-review-missing" });
      }
      assert.equal((await history()).length, 0);
    } });
  },
}, {
  name: "230/00 F-33 · a large sealed diff keeps literal path limits in the handoff",
  async run() {
    const fx = await reviewFixture({ codeReview: {} });
    const { item, workspace, projectRoot: root } = fx;
    try {
      const filename = "price * [retail].js";
      const build = await recordedBuild(item, () => {
        writeFileSync(path.join(root, filename), "change\n".repeat(REVIEW_DIFF_CHARS));
        writeFileSync(path.join(item.dir, "STATE.md"), "unrelated record");
      });
      const session = reviewSession({ answer: pass => report(pass) });
      await reviewDriverCommand.run({ ref: item.ref }, { workspace, agentSessionDriverOptions: session.options });
      const text = session.typed[0];
      assert.doesNotMatch(text, /git diff [0-9a-f]{40}/u);
      const [bin, ...args] = JSON.parse(/^Git arguments: (.+)$/mu.exec(text)[1]);
      assert.equal(bin, "git");
      assert.deepEqual(args.slice(-2), ["--", filename]);
      const patch = git(root, ...args);
      assert.match(patch, /change/u);
      assert.doesNotMatch(patch, /unrelated record|runs\//u);
      assert.equal(build.brief.capture.paths.length, 1);
    } finally { await fx.cleanup(); }
  },
}, {
  name: "230/00 task00 E1, E3 and task01 E4 · the printed remedy recovers the sealed change and fixes keep the wider scope",
  async run() {
    const fx = await reviewFixture({ codeReview: {} });
    const { item, projectRoot: root, workspace } = fx;
    try {
      const put = (name, value) => writeFileSync(path.join(root, name), value);
      put("src/other.mjs", "staged before build");
      git(root, "add", "src/other.mjs");
      const staged = git(root, "diff", "--cached");
      const build = await recordedBuild(item, () => {
        put("src/app.mjs", "round(1.5)");
        put("price.test.js", "test('rounding')");
      });
      assert.equal(git(root, "diff", "--cached"), staged);
      const c = build.brief.capture;
      assert.deepEqual(c.paths, ["price.test.js", "src/app.mjs"]);
      assert.equal(JSON.stringify(build).includes("round(1.5)"), false);
      put("stock.js", "unrelated");
      const session = reviewSession({ answer: pass => report(pass, [BLOCKER]) });
      const drive = options => reviewDriverCommand.run({ ref: item.ref }, { workspace, agentSessionDriverOptions: options });
      const first = await drive(session.options);
      assert.equal(first.review.buildRunId, build.runId);
      assert.equal(first.review.changeId, c.baseline + ".." + c.after);
      assert.match(session.typed[0], /round\(1\.5\)/u);
      assert.doesNotMatch(session.typed[0], /stock\.js|staged before build|runs\//u);
      const fixed = await recordedBuild(item, () => put("src/app.mjs", "round(2.5)"),
        { loop: { phase: "build" }, review: { admittedBlockerClaims: first.review.blockers } });
      const again = reviewSession({ answer: pass => report(pass) });
      const second = await drive(again.options);
      assert.equal(second.review.buildRunId, fixed.runId);
      assert.notEqual(second.review.reviewRunId, first.review.reviewRunId);
      assert.match(again.typed[0], /PRIOR BLOCKERS[\s\S]*E4 requires[\s\S]*FIX DELTA/u);
      assert.doesNotMatch(again.typed[0], /price\.test\.js/u);
      put("price.test.js", "changed");
      await assert.rejects(drive(again.options), { code: "review-capture-unavailable" });
      assert.equal(again.fake.spawnCalls.length, 1);
    } finally { await fx.cleanup(); }
  },
}, {
  name: "230/00 task00 E2 · both trees survive a merged and removed wave lane",
  async run() {
    const fx = await reviewFixture();
    const root = fx.projectRoot, lane = path.join(path.dirname(root), path.basename(root) + "-lane");
    try {
      git(root, "worktree", "add", "-q", "--detach", lane);
      const item = { ...fx.item, dir: path.join(lane, path.relative(root, fx.storyDir)) };
      const build = await recordedBuild(item, () => {
        writeFileSync(path.join(lane, "new.js"), "new file");
        rmSync(path.join(lane, "src/app.mjs"));
      }, { loop: { phase: "build" }, lane: { worktree: lane } });
      git(lane, "add", "-A");
      git(lane, "commit", "-qm", "lane");
      git(root, "merge", "--ff-only", git(lane, "rev-parse", "HEAD"));
      git(root, "worktree", "remove", lane);
      writeFileSync(path.join(root, "stock.js"), "sibling");
      const session = reviewSession({ answer: pass => report(pass) });
      const result = await reviewDriverCommand.run({ ref: item.ref }, { workspace: fx.workspace, agentSessionDriverOptions: session.options });
      assert.equal(result.review.buildRunId, build.runId);
      assert.match(session.typed[0], /new file/u);
      assert.match(session.typed[0], /deleted file/u);
      assert.doesNotMatch(session.typed[0], /stock\.js|runs\//u);
    } finally {
      if (existsSync(lane)) git(root, "worktree", "remove", "--force", lane);
      await fx.cleanup();
    }
  },
}, {
  name: "230/00 task01 E5 · unsealed builds and substituted handoffs refuse before mint and paid launch",
  async run() {
    const fx = await reviewFixture();
    try {
      const build = await recordedBuild(fx.item, () => {});
      const source = { buildRun: { runId: build.runId, node: null }, changeBaseline: build.brief.capture.baseline };
      const handoff = path.join(fx.projectRoot, "handoff.json");
      const session = reviewSession({ answer: pass => report(pass) });
      const drive = input => reviewDriverCommand.run({ ref: fx.item.ref, ...input }, { workspace: fx.workspace, agentSessionDriverOptions: session.options });
      for (const bad of [{ buildRun: { runId: "earlier" } }, { buildRun: { ...source.buildRun, node: "peer" } }, { changeBaseline: "elsewhere" }]) {
        writeFileSync(handoff, JSON.stringify({ ...source, ...bad }));
        await assert.rejects(drive({ review: handoff }), { code: "review-capture-unavailable" });
      }
      assert.equal((await runStore.readRuns(fx.item)).length, 1);
      writeFileSync(handoff, JSON.stringify(source));
      const lent = await drive({ review: handoff });
      const direct = await drive({});
      assert.equal(lent.review.changeId, direct.review.changeId);
      assert.notEqual(lent.review.reviewRunId, direct.review.reviewRunId);
      const pending = await runStore.startRun(fx.item, { brief: { phase: "build" } });
      await assert.rejects(drive({}), /complete the current build/u);
      await runStore.completeRun(fx.item, { runId: pending.runId, outcome: "failed" });
      await assert.rejects(drive({}), /capture a new build/u);
      assert.equal(session.fake.spawnCalls.length, 2);
    } finally { await fx.cleanup(); }
  },
}, {
  name: "230/00 task01 E4 · native Codex receives the recorded build after an unassisted direct drive",
  async run() {
    const f = await nativePhaseFixture();
    try {
      initRepoAt(f.root);
      const source = path.join(f.root, "new.mjs");
      const ref = f.item.ref;
      await f.drivers.buildDriverCommand.run({ ref }, { ...f.ctx, agentSessionDriverOptions: { onTurnStarted: async () => writeFileSync(source, "built") } });
      const [build] = await runStore.readRuns(f.item);
      const result = await f.drivers.createPhaseDriverCommand("review").run({ ref }, { ...f.ctx, agentSessionDriverOptions: { onTurnStarted: async () => {
        const text = f.probes.at(-1).calls.find(call => call.method === "turn/start").params.input[0].text;
        assert.match(text, /new\.mjs/u);
        const pass = passOf(text);
        mkdirSync(path.dirname(pass.file), { recursive: true });
        writeFileSync(pass.file, JSON.stringify(report(pass)));
      } } });
      assert.equal(result.review.verdict, "clean");
      assert.equal(result.review.buildRunId, build.runId);
      assert.equal(result.review.changeId, build.brief.capture.baseline + ".." + build.brief.capture.after);
    } finally { await f.cleanup(); }
  },
});

independentReviewDriveTests.push({
  name: "230/00 task00 outline · retry keeps the first baseline, deletion, rename, mode and undeclared edits",
  async run() {
    const fx = await reviewFixture();
    try {
      const { item, projectRoot: root } = fx;
      const run = await runStore.startRun(item, { brief: { loop: { phase: "build" } } });
      git(root, "mv", "src/app.mjs", "src/moved.mjs");
      await runStore.completeRun(item, { runId: run.runId, outcome: "failed", failureReason: "runtime_offline" });
      const retried = await runStore.retryRun(item, { runId: run.runId, brief: { loop: { phase: "build" } } });
      assert.equal(retried.brief.capture.baseline, run.brief.capture.baseline);
      writeFileSync(path.join(root, "undeclared.mjs"), "added after retry");
      if (process.platform !== "win32") {
        const { chmod } = await import("node:fs/promises");
        await chmod(path.join(root, "src/other.mjs"), 0o755);
      }
      await runStore.completeRun(item, { runId: retried.runId, outcome: "done" });
      const capture = (await runStore.readRuns(item)).at(-1).brief.capture;
      for (const file of ["src/app.mjs", "src/moved.mjs", "undeclared.mjs"]) assert.ok(capture.paths.includes(file), file);
      if (process.platform !== "win32") assert.ok(capture.paths.includes("src/other.mjs"));
      assert.equal(git(root, "for-each-ref", "--format=%(objectname)", "refs/aof/reviews").split("\n").length, 3);
    } finally { await fx.cleanup(); }
  },
}, {
  name: "230/00 task02 · a reviewer edit cannot become a clean report when the file is restored later",
  async run() {
    const fx = await reviewFixture();
    try {
      const file = path.join(fx.projectRoot, "price.test.js");
      await recordedBuild(fx.item, () => writeFileSync(file, "original"));
      const session = reviewSession({ answer: pass => report(pass), edit: () => writeFileSync(file, "during review") });
      const result = await reviewDriverCommand.run({ ref: fx.item.ref }, { workspace: fx.workspace, agentSessionDriverOptions: session.options });
      writeFileSync(file, "original");
      assert.equal(result.review.status, "incomplete");
      assert.equal((await runStore.readRuns(fx.item)).at(-1).brief.reviewResult.reason, "review-modified-tree");
    } finally { await fx.cleanup(); }
  },
});

// Launch a clean application with the CLI's own routing and argv parser. The
// only session adapter this child can start is the scripted review PTY.
export async function drivePrintedReview(argv, workspace) {
  const { command, rest } = _aofApplication.cli.resolveRoute(argv);
  assert.equal(command, reviewDriverCommand);
  const session = reviewSession({ answer: pass => report(pass) });
  const result = await command.run(command.cli.argv(rest, {}), { workspace, agentSessionDriverOptions: session.options });
  assert.match(session.typed[0], /new price/u);
  return result.review;
}

function freshReview(remedy, workspace) {
  const code = `import { drivePrintedReview } from ${JSON.stringify(import.meta.url)};
    const workspace = JSON.parse(process.argv[1]);
    console.log(JSON.stringify(await drivePrintedReview(process.argv.slice(3), workspace)));`;
  const output = execFileSync(process.execPath, ["--input-type=module", "-e", code, JSON.stringify(workspace), ...remedy.split(" ")], { encoding: "utf8" });
  return JSON.parse(output.trim());
}

for (const runtime of ["claude", "codex"]) {
  for (const requirement of ["settings", "run", "plan"]) {
    independentReviewDriveTests.push({
      name: "230/00 task01 E4 · " + runtime + " recovers the exact build owed by " + requirement,
      async run() {
        const native = runtime === "codex";
        const fx = native ? await nativePhaseFixture() : await reviewFixture();
        const { item, workspace } = fx;
        try {
          if (native) initRepoAt(fx.root);
          if (requirement === "settings") workspace.config.work.agents.codeReview = {};
          if (requirement === "plan") {
            const steps = ["refine", "build", "code-review", "verify"].map(step => ({ step, required: true,
              source: step === "code-review" ? "signal" : "default", reason: step === "code-review" ? "review required" : null, budget: { attempts: 3 } }));
            const dir = path.join(item.dir, "execution");
            mkdirSync(dir, { recursive: true });
            writeFileSync(path.join(dir, "plan.json"), JSON.stringify({ schema: 1, item: item.ref, type: "story",
              assessed: { at: "2026-12-12T00:00:00.000Z", stage: "refined", judgement: "done" }, range: null, steps }));
          }
          const build = await recordedBuild(item, () => writeFileSync(path.join(workspace.projectRoot, "price.js"), "new price"),
            requirement === "run" ? { loop: { phase: "build", codeReview: { on: true, source: "flag" } } } : { phase: "build" });
          const { CLEAN_RATCHET } = await import("../support/work/ratchet-fixture.mjs");
          const ctx = { ...fx.ctx, workspace, ...CLEAN_RATCHET };
          const accept = () => _aofApplication.invoke("work:status", { ref: item.ref, status: "done" }, ctx);
          let remedy;
          await assert.rejects(accept, error => {
            assert.equal(error.code, "code-review-missing", error.message);
            assert.equal(error.detail.source, requirement);
            remedy = error.message.match(/`(aof work drive review [0-9/]+)`/u)?.[1];
            return true;
          });
          assert.equal(remedy, "aof work drive review " + item.ref);
          const driver = native ? fx.drivers.createPhaseDriverCommand("review") : reviewDriverCommand;
          const options = native ? { onTurnStarted: async () => {
            const pass = passOf(fx.probes.at(-1).calls.find(call => call.method === "turn/start").params.input[0].text);
            mkdirSync(path.dirname(pass.file), { recursive: true });
            writeFileSync(pass.file, JSON.stringify(report(pass)));
          } } : reviewSession({ answer: pass => report(pass) }).options;
          const result = !native && requirement === "settings"
            ? { review: freshReview(remedy, workspace) }
            : await driver.run({ ref: remedy.split(" ").at(-1) }, { ...ctx, agentSessionDriverOptions: options });
          assert.equal(result.review.buildRunId, build.runId);
          assert.equal(result.review.verdict, "clean");
          assert.equal((await accept()).codeReview.pass, result.review.reviewRunId);
        } finally { await fx.cleanup(); }
      },
    });
  }
}

independentReviewDriveTests.push({
  name: "230/00 task01 E5 · historical builds and missing Git objects never use today's checkout as a baseline",
  async run() {
    const fx = await reviewFixture();
    try {
      const { item, workspace } = fx;
      const build = await recordedBuild(item, () => {});
      const file = runStore.runRecordPath(item, build.runId);
      const session = reviewSession({ answer: pass => report(pass) });
      const missing = { ...build.brief.capture, after: "f".repeat(40) };
      for (const brief of [{ loop: { phase: "continue" } }, { phase: "build", capture: missing }]) {
        const stored = JSON.stringify({ ...build, brief });
        writeFileSync(file, stored);
        await assert.rejects(reviewDriverCommand.run({ ref: item.ref }, { workspace, agentSessionDriverOptions: session.options }),
          /owning checkout or capture a new build/u);
        assert.equal(readFileSync(file, "utf8"), stored);
        assert.equal((await runStore.readRuns(item)).length, 1);
      }
      assert.equal(session.fake.spawnCalls.length, 0);
    } finally { await fx.cleanup(); }
  },
});

// chore 249 — a required security review can be recorded whatever the build left behind, so a waiver stays the
// exception. Each row is a build acceptance counts and the driver could not review.
async function securityOwed(fx) {
  const steps = ["refine", "build", "security-review", "verify"].map(step => ({ step, required: true,
    source: step === "security-review" ? "signal" : "default", reason: step === "security-review" ? "the milestone holds SECURITY.md" : null, budget: { attempts: 3 } }));
  const dir = path.join(fx.item.dir, "execution");
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, "plan.json"), JSON.stringify({ schema: 1, item: fx.item.ref, type: "story",
    assessed: { at: "2026-12-12T00:00:00.000Z", stage: "refined", judgement: "done" }, range: null, steps }));
  const { CLEAN_RATCHET } = await import("../support/work/ratchet-fixture.mjs");
  return () => _aofApplication.invoke("work:status", { ref: fx.item.ref, status: "done" }, { ...fx.ctx, workspace: fx.workspace, ...CLEAN_RATCHET });
}

for (const [left, arrange] of [
  ["a run that named no phase", (item, app) => recordedBuild(item, () => writeFileSync(app, "round(1.5)"), {})],
  ["a build whose files a later story changed", async (item, app) => {
    const build = await recordedBuild(item, () => writeFileSync(app, "round(1.5)"));
    writeFileSync(app, "round(1.5) // and a later story");
    return build;
  }],
  ["a build that failed after the change was made", async (item, app) => {
    await recordedBuild(item, () => writeFileSync(app, "round(1.5)"));
    const { runId } = await runStore.startRun(item, { brief: { phase: "build" } });
    return await runStore.completeRun(item, { runId, outcome: "failed" });
  }],
]) {
  independentReviewDriveTests.push({
    name: "249 · --since reviews the security of a story left with " + left + ", and acceptance takes the verdict",
    async run() {
      const fx = await reviewFixture();
      try {
        const { item, workspace, projectRoot: root } = fx;
        const accept = await securityOwed(fx);
        const base = git(root, "rev-parse", "HEAD");
        const build = await arrange(item, path.join(root, "src/app.mjs"));
        const session = reviewSession({ answer: pass => report(pass) });
        const drive = input => reviewDriverCommand.run({ ref: item.ref, lens: "security", ...input }, { workspace, agentSessionDriverOptions: session.options });
        await assert.rejects(accept, { code: "plan-step-missing" });
        await assert.rejects(drive({}), error => error.code === "review-capture-unavailable" && /--lens security --since <commit>/u.test(error.message));
        // Acceptance binds a code review to the build's own change, so the flag cannot stand in for one.
        await assert.rejects(drive({ lens: "code", since: base }), { code: "review-capture-unavailable" });
        assert.equal(session.fake.spawnCalls.length, 0);
        const { review } = await drive({ since: base });
        assert.equal(review.verdict, "clean", JSON.stringify(review));
        assert.deepEqual([review.lens, review.buildRunId], ["security", build.runId], "bound to the build acceptance reads");
        assert.ok(review.changeId.startsWith(base + ".."), review.changeId);
        assert.match(session.typed[0], /round\(1\.5\)/u, "the reviewer is shown the change");
        const accepted = await accept();
        assert.equal(accepted.status, "done");
        assert.deepEqual(accepted.planGate.steps.map(step => [step.step, step.run]), [["security-review", review.reviewRunId]]);
      } finally { await fx.cleanup(); }
    },
  });
}

independentReviewDriveTests.push({
  name: "249 · --since stays refused over a build that names its change, a build still running, and an empty change",
  async run() {
    const fx = await reviewFixture();
    try {
      const { item, workspace, projectRoot: root } = fx;
      const session = reviewSession({ answer: pass => report(pass) });
      const drive = since => reviewDriverCommand.run({ ref: item.ref, lens: "security", since }, { workspace, agentSessionDriverOptions: session.options });
      git(root, "add", "-A");
      git(root, "commit", "-qm", "clean", "--allow-empty");
      await assert.rejects(drive("HEAD"), { code: "drive-review-since-empty" });
      const running = await runStore.startRun(item, { brief: { phase: "build" } });
      await assert.rejects(drive("HEAD"), /complete the current build/u);
      writeFileSync(path.join(root, "src/app.mjs"), "built");
      await runStore.completeRun(item, { runId: running.runId, outcome: "done" });
      await assert.rejects(drive("HEAD"), { code: "drive-review-since-recorded" });
      assert.equal(session.fake.spawnCalls.length, 0);
      assert.equal((await runStore.readRuns(item)).length, 1, "no refusal minted a run");
    } finally { await fx.cleanup(); }
  },
}, {
  name: "249 · a security review recorded at the story's build survives a later story changing the same files",
  async run() {
    const fx = await reviewFixture();
    try {
      const { item, workspace, projectRoot: root } = fx;
      const accept = await securityOwed(fx);
      const app = path.join(root, "src/app.mjs");
      await recordedBuild(item, () => writeFileSync(app, "round(1.5)"));
      const session = reviewSession({ answer: pass => report(pass) });
      const { review } = await reviewDriverCommand.run({ ref: item.ref, lens: "security" }, { workspace, agentSessionDriverOptions: session.options });
      writeFileSync(app, "a later story");
      assert.equal((await accept()).planGate.steps[0].run, review.reviewRunId);
    } finally { await fx.cleanup(); }
  },
}, {
  name: "249 · run-start says when a story's run names no phase, and stays quiet when it does",
  async run() {
    const fx = await reviewFixture();
    try {
      const { item, workspace } = fx;
      const start = input => _aofApplication.invoke("work:run-start", { ref: item.ref, ...input }, { ...fx.ctx, workspace });
      const unphased = await start({});
      assert.equal(unphased.phaseWarning.code, "run-phase-missing");
      assert.match(unphased.phaseWarning.message, /03\/01's build[\s\S]*"phase":"build"/u);
      assert.match(_aofApplication.getCommand("work:run-start").cli.render(unphased), /names no phase/u);
      const stored = await runStore.readRun(item, unphased.runId);
      assert.equal(Object.hasOwn(stored, "phaseWarning"), false, "it is said, never recorded");
      assert.equal(stored.brief.capture, undefined, "a hand build's run closes before the code exists, so it is never captured");
      await runStore.completeRun(item, { runId: unphased.runId, outcome: "done" });
      assert.equal((await start({ brief: { phase: "refine" } })).phaseWarning, undefined);
    } finally { await fx.cleanup(); }
  },
});
