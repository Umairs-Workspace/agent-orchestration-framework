import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { defaultApplication as a } from "aof/default-application";
import { assembleCommandsDrive } from "../../../core/src/application/bindings/commands/drive.mjs";
import { createRuntimeSession } from "../../../agent-gateway/src/runtime-session.mjs";
import * as execution from "../../../execution/src/runtime-selection.mjs";
import * as sessions from "../../../execution/src/session-model.mjs";
import { codexFixture, reviewFrame, finishFrames } from "../../../agent-gateway/test/codex-app-server.suite.mjs";
import { compileBriefForItem } from "../../../work/src/phase-brief-read.mjs";
import { createAskRequests, ASK_STATES } from "../../src/ask-request.mjs";
import { createAskOrchestration } from "../../src/ask.mjs";
import { createMeshLauncherLock } from "../../../mesh/src/launcher-lock.mjs";
import { resolveWorkspaceId } from "../../../mesh/src/workspace-identity.mjs";
import { createChildDrive } from "../../src/child-drive.mjs";
import { buildLoopDeclaration, sessionLendFor, decideLoopAction, decideScheduleToClose, decideHaltRepair } from "../../src/engine.mjs";
import { managedCodexAssets, loadBundle, renderBundleOutputsWithConfig } from "../../../core/src/work/bundle.mjs";
import { createRuntimeInvocation } from "../../src/commands/runtime-invocation.mjs";
import { createWorkResolvers } from "../../../work/src/commands/resolve.mjs";
import { createRunStartCommand } from "../../../work/src/commands/run-start.mjs";
import { createRunCompleteCommand } from "../../../work/src/commands/run-complete.mjs";
import { archiveGuidance, archiveProject } from "../../../../test/support/archive-guidance.mjs";

export async function nativePhaseFixture({ catalog, scenario = "complete", available = true, version, failFirstAskFile = false, heartbeatEvents = null, onStart = null, project = null } = {}) {
  const root = project?.projectRoot ?? await mkdtemp(path.join(tmpdir(), "aof-native-loop-"));
  const workDir = project?.workDir ?? path.join(root, "wiki/work");
  const dir = path.join(workDir, "154_milestone_fixture/stories/06_story_native");
  await mkdir(path.join(dir, "tasks"), { recursive: true });
  await writeFile(path.join(dir, "STORY.md"), "---\ntype: story\nnumber: 6\nparent: 154\nslug: native\ntitle: Native\nstatus: in-progress\ndepends: []\n---\n# Native\nA bounded fixture story.\n");
  const item = { ref: "154/06", type: "story", dir };
  const workspace = {
    projectRoot: root, workDir,
    config: { ...project?.config, work: { dir: project?.config.work.dir ?? "wiki/work", loop: { runtime: "codex" }, agents: {
      mode: "solo", runtimes: { codex: { session: { effort: { refine: "high", build: "high", verify: "high" } } } },
    } } },
  };
  for (const phase of ["refine", "build", "review", "verify", "repair"]) {
    const folder = path.join(root, ".agents/skills", `aof-${phase}`);
    await mkdir(folder, { recursive: true });
    await writeFile(path.join(folder, "SKILL.md"), "<!-- aof-runtime: codex -->\nRead procedure.md\n");
    await writeFile(path.join(folder, "procedure.md"), "Complete the bounded fixture procedure.\n");
  }
  await mkdir(path.join(root, ".codex/agents"), { recursive: true });
  await writeFile(path.join(root, ".codex/agents/aof-qa.toml"), 'name = "aof-qa"\ndeveloper_instructions = "Review the declared tasks and change. Report findings without editing production."\n');
  const probes = [];
  const models = (catalog ?? codexFixture().fixture.models).map(model => ({ ...model, supportedReasoningEfforts: [...model.supportedReasoningEfforts, { reasoningEffort: "xhigh", description: "Native role fixture level" }] }));
  let driveScenario = scenario;
  const runtimeSession = createRuntimeSession({ adapters: { codex: {
    capabilities: { nativeIdentity: true },
    async inspectCapabilities(options) { const p = codexFixture({ version, models }); probes.push(p); return p.adapter.inspectCapabilities({ ...p.options, ...options }); },
    async canResume() { return available; },
    async drive(brief, options) { const p = codexFixture({ scenario: driveScenario, version, models, onStart }); probes.push(p); return p.adapter.drive(brief, { ...p.options, ...options }); },
  } } });
  const lock = createMeshLauncherLock({ globalMeshPaths: () => ({ meshRoot: root }), reportDegrade: () => {} });
  const requests = { ...createAskRequests({ getRuntimeRoot: () => path.join(root, "runtime"), reportDegrade: () => {}, acquireLock: lock.acquireMeshLauncherLock }), ASK_STATES };
  let askFileWrites = 0;
  const questionRequests = { ...requests, openAsk: async (...args) => {
    if (failFirstAskFile && askFileWrites++ === 0) throw Error("fixture ask projection write failed after the run ledger write");
    return requests.openAsk(...args);
  } };
  const forbidden = () => { throw Error("Claude transcript or trust path reached"); };
  const asks = createAskOrchestration({ askRequests: questionRequests, runs: a.execution.runs, heartbeats: { enqueueHeartbeat: async () => {} }, transcripts: { readAskQuestion: forbidden, readPendingAsk: forbidden }, notifications: { buildNotifyEnvelope: (event, fields) => ({ event, ...fields }), notify: async () => {} }, notificationFormatting: { accountLine: () => "ask" }, diagnostics: { reportDegrade: forbidden }, workspaceIdentity: { resolveWorkspaceId } });
  const drivers = assembleCommandsDrive({ meshLauncherLockServices: lock, runtimeSessionServices: runtimeSession, loopAskServices: asks, agentSessionDriverServices: { driveInteractiveClaudeSession: forbidden }, claudeTrustServices: { ensureWorktreeTrusted: forbidden }, degradeServices: { reportDegrade: forbidden }, runStoreServices: a.execution.runs, loopAskRequestServices: requests, runHeartbeatConsumptionServices: { readConsumedHeartbeatAt: async () => null, enqueueHeartbeat: async (...args) => { if (heartbeatEvents) { heartbeatEvents.push(args); await a.execution.runs.heartbeat(args[0], args[1], { now: args[2] }); } } }, effectsRunTransitionsServices: a.execution.transitions, runSessionCaptureServices: {}, commandsResolveServices: { resolveItemExact: async () => item, requireLocalCheckout: value => value }, workObserveServices: { claudeProjectsDir: forbidden }, runSpendIngestServices: { settleSpendFromTranscript: forbidden, snapshotTranscriptTree: forbidden } });
  const ctx = { workspace, globalWorkStoreOptions: { env: { AOF_GLOBAL_HOME: path.join(root, "runtime") } } };
  const selected = execution.resolveExecution(workspace.config, { capabilities: { codex: { models: codexFixture().fixture.models } } });
  const mint = async (extra = {}) => (await a.execution.transitions.transitionRunStart(item, { execution: selected, ...extra })).record;
  const cleanup = async () => { if (!project) await rm(root, { recursive: true, force: true }); };
  return { root, dir, item, workspace, ctx, drivers, requests, asks, selected, mint, probes, runtimeSession, setScenario: value => { driveScenario = value; }, cleanup };
}

export async function installV2Review(f) {
  f.workspace.config.version = 2;
  const bundle = loadBundle({ config: f.workspace.config });
  const outputs = renderBundleOutputsWithConfig(bundle, f.workspace.config, { runtimes: ["codex"] });
  for (const { path: file, content } of outputs) {
    const target = path.join(f.root, file);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, content);
  }
}

export const runtimePhaseTests = [
  {
    name: "232/02 E1 · root-launched Codex receives the archive instruction once before either role decides",
    run: () => archiveProject(async ({ approve, ctx }) => {
      await approve();
      const f = await nativePhaseFixture({ project: ctx.workspace });
      await installV2Review(f);
      for (const [phase, title, file] of [
        ["refine", "Design archive downloads", "src/archive/connector.mjs"],
        ["build", "Replace archive connector", "src/archive/connector.mjs"],
        ["build", "Document archive downloads", "docs/archives.md"],
      ]) {
        await writeFile(path.join(f.dir, "STORY.md"), [
          "---", "type: story", "number: 6", "parent: 154", "slug: native", "title: " + title,
          "status: in-progress", "files: [" + file + "]", "---", "# " + title,
        ].join("\n"));
        const result = await f.drivers.createPhaseDriverCommand(phase).run({ ref: f.item.ref }, f.ctx);
        assert.equal(result.outcome, "done", JSON.stringify(result));
        const turns = f.probes.at(-1).calls.filter(call => call.method === "turn/start");
        assert.equal(turns.length, 1);
        const { cwd, input } = turns[0].params;
        assert.equal(cwd, ctx.workspace.projectRoot);
        const text = input[0].text;
        assert.ok(text.includes("$aof-" + phase));
        if (file.startsWith("docs/")) {
          assert.ok(!text.includes(archiveGuidance.rule) && !text.includes(archiveGuidance.claim));
          continue;
        }
        assert.equal(text.split(archiveGuidance.rule).length, 2);
        for (const fact of ["01/R1", "src/archive", "Missing", archiveGuidance.claim, archiveGuidance.question]) assert.ok(text.includes(fact), fact);
      }
    }),
  },
  { name: "227/02 Codex v2 starts a fresh review with the phase effort and installed guides", async run() {
    const f = await nativePhaseFixture();
    try {
      await installV2Review(f);
      f.workspace.config.work.agents.runtimes.codex.effort = { "aof-qa": "xhigh" };
      await writeFile(path.join(f.root, ".codex/agents/aof-qa.toml"), "LEGACY_QA_SENTINEL");
      const ctx = { ...f.ctx, agentSessionDriverOptions: { resumeSessionId: "previous-build-thread" } };
      const result = await f.drivers.createPhaseDriverCommand("review").run({ ref: f.item.ref, thinking: "high" }, ctx);
      assert.equal(result.outcome, "done", JSON.stringify(result));
      const calls = f.probes.at(-1).calls;
      assert.ok(calls.some(call => call.method === "thread/start"));
      assert.ok(!calls.some(call => call.method === "thread/resume"));
      const turn = calls.find(call => call.method === "turn/start").params;
      assert.equal(turn.effort, "high");
      const text = turn.input[0].text;
      assert.match(text, /aof-review/u);
      assert.match(text, /reporting-bar/u);
      assert.doesNotMatch(text, /LEGACY_QA_SENTINEL|"role":"aof-qa"/u);
    } finally { await f.cleanup(); }
  } },
  { name: "227/02 fresh and resumed Codex loops check the installed review before driving the phase", async run() {
    const f = await nativePhaseFixture();
    try {
      await installV2Review(f);
      f.workspace.config.work.agents.codeReview = {};
      await rm(path.join(f.root, ".codex/agents/aof-qa.toml"));
      const resolver = createRuntimeInvocation({ ...sessions, ...execution, managedCodexAssets, runtimeSession: f.runtimeSession });
      const fresh = { runtime: "codex" };
      const resolved = {};
      const preflight = (input, lastDeclaration, result = {}) => resolver.resolveRuntimeInvocation({
        input, ctx: f.ctx, resume: { lastDeclaration }, resolved: result, sessionRequest: resolver.requestedSessions(input, true),
      });
      await preflight(fresh, null, resolved);
      assert.equal(resolved.codeReview.on, true);
      const file = path.join(f.root, ".aof/guides/reporting-bar.md");
      await rm(file);
      const missing = error => error.code === "runtime-asset-missing" && error.message.includes(file);
      await assert.rejects(() => preflight(fresh, null), missing);
      await assert.rejects(() => preflight({ resume: true }, resolved), missing);
      assert.deepEqual(await a.execution.runs.readRuns(f.item), []);
      assert.ok(f.probes.every(probe => probe.calls.every(call => call.method !== "thread/start")));
    } finally { await f.cleanup(); }
  } },
  { name: "227/02 direct drive rejects each absent or mixed v2 review asset before mint or launch", async run() {
    const f = await nativePhaseFixture();
    try {
      await installV2Review(f);
      const files = [
        ...["review", "build"].flatMap(command => ["SKILL.md", "procedure.md"].map(file => `.agents/skills/aof-${command}/${file}`)),
        ".codex/aof/workflows/workflow-contract-v2.md",
        ...["reporting-bar", "structural-review", "behavioural-review"].map(guide => `.aof/guides/${guide}.md`),
      ];
      for (const file of files) {
        const target = path.join(f.root, file);
        const saved = await readFile(target, "utf8");
        await rm(target);
        const run = () => f.drivers.createPhaseDriverCommand("review").run({ ref: f.item.ref }, f.ctx);
        const refusal = code => error => error.code === code && error.message.includes(target) && error.message.includes("aof work update");
        await assert.rejects(run, refusal("runtime-asset-missing"));
        if (file.startsWith(".agents")) {
          await writeFile(target, saved.replace("<!-- aof-prompt-version: 2 -->", ""));
          await assert.rejects(run, refusal("runtime-asset-incompatible"));
          if (file.endsWith("SKILL.md")) {
            await writeFile(target, saved.replace("aof-runtime: codex", "aof-runtime: claude"));
            await assert.rejects(run, refusal("runtime-asset-incompatible"));
          }
        }
        await writeFile(target, saved);
      }
      assert.deepEqual(await a.execution.runs.readRuns(f.item), []);
      assert.ok(f.probes.every(probe => probe.calls.every(call => call.method !== "thread/start")));
    } finally { await f.cleanup(); }
  } },

  { name: "Newer Codex prerelease completes a native phase and persists its run", async run() {
    const f = await nativePhaseFixture({ version: "0.162.0-alpha.17.2" });
    try {
      const result = await f.drivers.refineDriverCommand.run({ ref: f.item.ref, model: f.selected.phases.refine.model, thinking: "high" }, f.ctx);
      assert.equal(result.outcome, "done");
      const [run] = await a.execution.runs.readRuns(f.item);
      assert.equal(run.execution.runtime, "codex");
      assert.equal(run.state, "done");
      assert.equal(run.sessionId, codexFixture().fixture.nativeThreadId);
    } finally { await f.cleanup(); }
  } },
  ...["refine", "build", "verify", "repair", "review"].map(phase => ({ name: `158 task01 — ${phase} persists review waiting, heartbeat and terminal metadata through registered drive`, async run() {
    const beats = []; const states = []; let finish;
    const f = await nativePhaseFixture({ heartbeatEvents: beats, onStart: ({ emit }) => { emit(reviewFrame()); finish = () => emit(reviewFrame("approved"), ...finishFrames()); } });
    try {
      f.workspace.config.work.loop.heartbeatMs = 30;
      const input = { ref: f.item.ref };
      if (phase === "repair") { input.halt = path.join(f.root, "halt.json"); await writeFile(input.halt, JSON.stringify({ stop: "lane-open-failed", ref: f.item.ref })); }
      const result = await f.drivers.createPhaseDriverCommand(phase).run(input, { ...f.ctx, agentSessionDriverOptions: {
        onActivity: async e => {
          if (e.kind !== "permission-review") return;
          const record = (await a.execution.runs.readRuns(f.item))[0]; states.push(record);
          if (e.status === "inProgress") setTimeout(finish, 40);
        },
      } });
      assert.equal(result.outcome, "done"); assert.equal(states[0].state, "running"); assert.ok(beats.length > 1);
      assert.equal(states[0].brief.runtimeObservation.turns[0].activity, "waiting-for-permission");
      assert.equal(states[1].brief.runtimeObservation.turns[0].activity, null);
      assert.equal(states[0].brief.runtimeObservation.lastActivityAt, null);
      assert.equal(states[0].brief.runtimeObservation.turns[0].approvalsReviewer, "auto_review");
      assert.equal(states[0].asks.length, 0); assert.equal(await f.requests.readAsk(path.join(f.root, "runtime", "loop-asks"), states[0].runId), null);
      assert.doesNotMatch(JSON.stringify(states), /CANARY/);
      assert.equal(f.probes.at(-1).calls.find(c => c.method === "thread/start").params.approvalsReviewer, "auto_review");
    } finally { await f.cleanup(); }
  } })),
  { name: "156 — real resumed loop reports missing assets without creating another attempt", async run() {
    const f = await nativePhaseFixture();
    try {
      await mkdir(path.join(f.root, ".aof"), { recursive: true });
      await writeFile(path.join(f.root, ".aof/aof.config.json"), JSON.stringify(f.workspace.config));
      await writeFile(path.join(f.root, "wiki/work/154_milestone_fixture/SPEC.md"), "---\ntype: milestone\nnumber: 154\nslug: fixture\ntitle: Fixture\nstatus: in-progress\n---\n# Fixture\n");
      const declaration = buildLoopDeclaration({ id: "loop:plan-cascade", loopRunId: "asset-preflight", scope: "154", level: "L2", cap: 3, phase: "refine", cycle: 1, startedAt: new Date().toISOString(), execution: f.selected });
      const record = await f.mint({ brief: { loop: declaration } });
      await a.execution.runs.completeRun(f.item, { runId: record.runId, outcome: "failed", failureReason: "agent_error", settleSpend: false });
      const before = await a.execution.runs.readRuns(f.item);
      await rm(path.join(f.root, ".agents/skills/aof-refine/SKILL.md"));
      const child = spawnSync(process.execPath, [fileURLToPath(new URL("../../../core/bin/aof.mjs", import.meta.url)), "work", "resume", "154", "--json"] /* 229/05: the resume is its own verb */, { cwd: f.root, env: { ...process.env, AOF_GLOBAL_HOME: path.join(f.root, "global") }, encoding: "utf8", timeout: 30000, windowsHide: true });
      assert.equal(child.status, 1, child.stderr);
      const answer = JSON.parse(child.stdout);
      assert.equal(answer.code, "runtime-asset-missing");
      assert.match(answer.error, /aof work update/);
      assert.deepEqual(await a.execution.runs.readRuns(f.item), before);
    } finally { await f.cleanup(); }
  } },
  ...["fresh", "resume", "handoff"].flatMap(mode => ["missing", "incompatible", "reference"].map(condition => ({ name: `156 — ${mode} loop rejects ${condition} native assets before a run is minted`, async run() {
    const f = await nativePhaseFixture();
    try {
      const file = path.join(f.root, ".agents/skills/aof-verify/SKILL.md");
      if (condition === "missing") await rm(file);
      else if (condition === "incompatible") await writeFile(file, "Claude-only procedure");
      else await rm(path.join(path.dirname(file), "procedure.md"));
      const resolver = createRuntimeInvocation({ ...sessions, ...execution, runtimeSession: f.runtimeSession });
      const input = mode === "resume" ? { resume: true } : {};
      const ctx = { ...f.ctx, ...(mode === "handoff" ? { executionHandoff: f.selected } : {}) };
      await assert.rejects(resolver.resolveRuntimeInvocation({ input, ctx, resolved: {}, resume: mode === "resume" ? { lastDeclaration: { execution: f.selected } } : {}, sessionRequest: { choices: {} } }), error => {
        assert.equal(error.code, condition === "incompatible" ? "runtime-asset-incompatible" : "runtime-asset-missing");
        assert.match(error.message, /aof work update/);
        assert.match(error.message, /aof-verify/);
        return true;
      });
      assert.deepEqual(await a.execution.runs.readRuns(f.item), []);
      assert.ok(f.probes.every(probe => probe.calls.every(call => call.method !== "thread/start")));
    } finally { await f.cleanup(); }
  } }))),
  { name: "156 — loop asset preflight checks only phases assigned to Codex", async run() {
    const f = await nativePhaseFixture();
    try {
      await rm(path.join(f.root, ".agents/skills/aof-build"), { recursive: true });
      await rm(path.join(f.root, ".agents/skills/aof-verify"), { recursive: true });
      const resolver = createRuntimeInvocation({ ...sessions, ...execution, runtimeSession: f.runtimeSession });
      const input = { model: ["refine=" + f.selected.phases.refine.model, "build=sonnet", "verify=sonnet"] };
      const resolved = {};
      await resolver.resolveRuntimeInvocation({ input, ctx: f.ctx, resolved, resume: {}, sessionRequest: resolver.requestedRuntimeSessions(input, f.ctx) });
      assert.equal(resolved.execution.phases.refine.runtime, "codex");
      assert.equal(resolved.execution.phases.build.runtime, "claude");
      assert.equal(resolved.execution.phases.verify.runtime, "claude");
    } finally { await f.cleanup(); }
  } },
  { name: "156 — unavailable Codex preflight becomes an actionable command refusal", async run() {
    for (const code of ["runtime_unavailable", "unsupported_profile", "runtime_discovery_failed", "runtime_preflight_failed"]) {
      const resolver = createRuntimeInvocation({ ...sessions, ...execution, runtimeSession: { inspectCapabilities: async () => { throw Object.assign(new Error("Codex installation requires attention"), {code}); } } });
      const input = { model: ["gpt-6-astra:high", "build=sonnet:high"] };
      const ctx = { workspace: { config: {}, projectRoot: path.resolve(".tmp") } };
      await assert.rejects(resolver.resolveRuntimeInvocation({input,ctx,resolved:{},resume:{},sessionRequest:resolver.requestedRuntimeSessions(input,ctx)}), error => error.code === code && error.status === 409 && error.message === "Codex installation requires attention");
    }
  } },
  { name: "156 — mixed invocation preflights Codex once and lends only each phase's native settings", async run() {
    const f = await nativePhaseFixture();
    try {
      const resolver = createRuntimeInvocation({ ...sessions, ...execution, runtimeSession: f.runtimeSession });
      const command = a.getCommand("work:loop");
      delete f.workspace.config.work.loop.runtime;
      assert.equal(command.cli.spec.flags.runtime, undefined);
      assert.throws(() => a.cli.parseSpecArgv(["154", "--runtime", "codex"], command.cli.spec, command.id));
      const parsed = a.cli.parseSpecArgv(["154", "--model", "refine=" + f.selected.phases.refine.model + ":high", "--model", "build=sonnet:high", "--model", "verify=sonnet:high"], command.cli.spec, command.id);
      const input = command.cli.argv(parsed._, parsed);
      const resolved = {};
      await resolver.resolveRuntimeInvocation({ input, ctx: f.ctx, resolved, resume: {}, sessionRequest: resolver.requestedRuntimeSessions(input, f.ctx) });
      assert.equal(f.probes.length, 1);
      const declaration = { execution: resolved.execution };
      assert.deepEqual(sessionLendFor(declaration, "build"), { runtime: "claude", model: "sonnet", thinking: "high" });
      assert.equal(sessionLendFor(declaration, "refine").runtime, "codex");
      assert.equal(sessionLendFor(declaration, "repair").runtime, "claude");
      f.workspace.config.work.loop.runtime = "invalid-current-config";
      const resumed = {};
      await resolver.resolveRuntimeInvocation({ input: { resume: true }, ctx: f.ctx, resolved: resumed, resume: { lastDeclaration: declaration }, sessionRequest: { choices: {} } });
      assert.deepEqual(resumed.execution, resolved.execution);
      assert.equal(f.probes.length, 1, "resume reads the pinned plan rather than re-resolving project settings");
    } finally { await f.cleanup(); }
  } },
  { name: "156 — standalone native drive infers its assistant from the model without a runtime flag", async run() {
    const f = await nativePhaseFixture();
    try {
      delete f.workspace.config.work.loop.runtime;
      assert.equal(f.drivers.refineDriverCommand.cli.spec.flags.runtime, undefined);
      await assert.rejects(f.drivers.refineDriverCommand.run({ ref: f.item.ref, run: "missing-native-record", model: f.selected.phases.refine.model }, f.ctx), { code: "drive-run-not-found" });
      assert.equal(f.probes.length, 0, "a lost native run never falls back to Claude");
      const result = await f.drivers.refineDriverCommand.run({ ref: f.item.ref, model: f.selected.phases.refine.model, thinking: "high" }, f.ctx);
      assert.equal(result.outcome, "done");
      assert.equal((await a.execution.runs.readRuns(f.item))[0].execution.runtime, "codex");
    } finally { await f.cleanup(); }
  } },
  { name: "156 — model routing preserves provider-qualified model IDs and unphased model overrides", async run() {
    const resolver = createRuntimeInvocation({ ...sessions, ...execution });
    const ctx = { workspace: { config: {} } };
    const id = "arn:aws:bedrock:us-east-1:123:inference-profile/us.anthropic.claude-sonnet-v1:0";
    const request = resolver.requestedRuntimeSessions({ model: [id] }, ctx);
    assert.equal(request.choices.build.model, id);
    assert.equal(execution.resolveExecution({}, { choices: request.choices }).runtime, "claude");
    const mixed = resolver.requestedRuntimeSessions({ model: ["sonnet:high", "refine=gpt-6-astra:high"] }, ctx);
    assert.equal(mixed.choices.verify.model, "sonnet");
    assert.equal(mixed.choices.refine.model, "gpt-6-astra");
  } },
  ...[false, true].map(managed => ({ name: `154/06 task00 — native ${managed ? "loop-managed" : "standalone"} phase lends run ownership to child bookkeeping`, async run() {
    const f = await nativePhaseFixture();
    try {
      const run = managed ? await f.mint() : null;
      const parentEnv = { AOF_RUN_ID: "outer-run", AOF_RUN_ITEM_DIR: "outer-item", FIXTURE_INHERITED: "retained" };
      let observed;
      const result = await f.drivers.buildDriverCommand.run({ ref: f.item.ref }, { ...f.ctx,
        ...(managed ? { loopDrive: { runId: run.runId, execution: f.selected } } : {}),
        agentSessionDriverOptions: { env: parentEnv, onTurnStarted: async () => {
          const env = f.probes.at(-1).children[0].options.env;
          const { resolveDrivenRun } = createWorkResolvers({ readRuns: a.execution.runs.readRuns });
          const services = { resolveItemExact: async () => f.item, requireLocalCheckout: () => {}, resolveDrivenRun };
          const started = await createRunStartCommand(services).runStartCommand.run({ ref: f.item.ref }, { env });
          assert.equal(started.driven, true);
          const completed = await createRunCompleteCommand(services).runCompleteCommand.run({ ref: f.item.ref, outcome: "done" }, { env });
          assert.equal(completed.driven, true);
          assert.equal(completed.runId, started.runId);
          assert.equal(completed.state, "running", "the child cannot settle its driver's run");
          assert.equal((await a.execution.runs.readRuns(f.item)).length, 1, "no duplicate child run");
          assert.equal(env.FIXTURE_INHERITED, "retained");
          assert.equal(await resolveDrivenRun({ env }, { ref: "154/07" }), null, "another item still owns its own bookkeeping");
          observed = started.runId;
        } },
      });
      assert.equal(result.outcome, "done", JSON.stringify(result));
      const records = await a.execution.runs.readRuns(f.item);
      assert.equal(records.length, 1); assert.equal(records[0].runId, observed);
      assert.equal(records[0].state, managed ? "running" : "done");
      assert.equal(parentEnv.AOF_RUN_ID, "outer-run", "caller environment is not mutated");
    } finally { await f.cleanup(); }
  } })),
  ...["server connected but no work event", "normalized tool or text activity", "runtime hooks disabled", "owned server process exits"].map(activity => ({ name: `154/08 task01 — Liveness is distinct from useful progress: ${activity}`, async run() {
    const beats = []; const f = await nativePhaseFixture({ scenario: "active", heartbeatEvents: beats });
    try {
      f.workspace.config.work.loop.heartbeatMs = 30;
      const started = Date.now(); const result = await f.drivers.buildDriverCommand.run({ ref: f.item.ref }, { ...f.ctx, agentSessionDriverOptions: {
        deadlinePolicy: { startToCloseMs: 150 },
        onTurnStarted: turn => {
          const child = f.probes.at(-1).child;
          if (activity === "normalized tool or text activity") child.stdout.write(JSON.stringify({ method: "item/agentMessage/delta", params: { threadId: turn.sessionId, turnId: turn.turnId, delta: "fixture text" } }) + "\n");
          if (activity === "owned server process exits") setTimeout(() => child.kill(), 30);
        },
      } });
      assert.equal(result.failureReason, activity === "owned server process exits" ? "protocol_disconnected" : "timeout");
      assert.ok(Date.now() - started < 2000, "heartbeat never extends the original deadline");
      assert.ok(beats.length >= 1, "driver beats without any trusted hook");
      const record = (await a.execution.runs.readRuns(f.item))[0];
      assert.ok(record.heartbeatAt); assert.equal(record.state, "failed");
      assert.equal(record.brief.runtimeObservation.lastActivityAt != null, activity === "normalized tool or text activity");
      const count = beats.length; await new Promise(resolve => setTimeout(resolve, 30)); assert.equal(beats.length, count, "liveness stops with the owned process");
    } finally { await f.cleanup(); }
  } })),
  { name: "154/08 task00 — native adapter usage reaches the actual configured run service", async run() {
    const f = await nativePhaseFixture();
    try {
      const result = await f.drivers.buildDriverCommand.run({ ref: f.item.ref }, f.ctx); assert.equal(result.outcome, "done");
      const record = (await a.execution.runs.readRuns(f.item))[0];
      assert.equal(record.brief.runtimeObservation.tokens.input, f.probes.at(-1).fixture.usage.tokenUsage.total.inputTokens);
      assert.equal(record.brief.runtimeObservation.tokens.total, 26); assert.equal(record.brief.runtimeObservation.costUsd, null);
      assert.equal(record.brief.runtimeObservation.turns[0].turnId, f.probes.at(-1).fixture.nativeTurnId);
    } finally { await f.cleanup(); }
  } },
  { name: "154/06 task00 — the loop invocation pins native phase choices once and resumes without consulting edited configuration", async run() {
    const f = await nativePhaseFixture();
    try {
      const resolver = createRuntimeInvocation({ ...sessions, ...execution, runtimeSession: f.runtimeSession });
      const resolved = {}, input = { runtime: "codex", thinking: ["build=xhigh"] };
      await resolver.resolveRuntimeInvocation({ input, ctx: f.ctx, resume: { lastDeclaration: null }, resolved, sessionRequest: resolver.requestedSessions(input, true) });
      assert.equal(resolved.execution.runtime, "codex"); assert.equal(resolved.sessions.build.effort, "xhigh");
      const pinned = structuredClone(resolved.execution), probes = f.probes.length;
      f.workspace.config.work.loop.runtime = "claude";
      f.workspace.config.work.agents.runtimes.codex.session.effort.build = "unsupported-current-config";
      const resumed = {};
      await resolver.resolveRuntimeInvocation({ input: { resume: true }, ctx: f.ctx, resume: { lastDeclaration: { execution: pinned } }, resolved: resumed, sessionRequest: { choices: {} } });
      assert.deepEqual(resumed.execution, pinned); assert.equal(f.probes.length, probes);
      await assert.rejects(resolver.resolveRuntimeInvocation({ input: { resume: true, runtime: "claude" }, ctx: f.ctx, resume: { lastDeclaration: { execution: pinned } }, resolved: {}, sessionRequest: { choices: {} } }), { code: "execution-resume-conflict" });
    } finally { await f.cleanup(); }
  } },
  { name: "154/06 task00 — native independent review applies the recorded QA role effort on a fresh thread", async run() {
    const f = await nativePhaseFixture();
    try {
      f.workspace.config.work.agents.runtimes.codex.effort = { "aof-qa": "xhigh" };
      f.workspace.config.work.agents.runtimes.codex.models = { "aof-qa": "native-fixture" };
      const result = await f.drivers.createPhaseDriverCommand("review").run({ ref: f.item.ref }, f.ctx);
      assert.equal(result.outcome, "done", JSON.stringify(result));
      assert.equal(f.probes.at(-1).calls.find(call => call.method === "turn/start").params.effort, "xhigh");
      const run = (await a.execution.runs.readRuns(f.item))[0];
      assert.equal(run.execution.roles["aof-qa"].model, "native-fixture");
      assert.equal(run.execution.roles["aof-qa"].effort, "xhigh"); assert.equal(run.execution.phases.build.effort, "high");
    } finally { await f.cleanup(); }
  } },
  { name: "154/06 task00 — unsupported native profile refuses before a phase thread or run starts", async run() {
    const f = await nativePhaseFixture({ version: "0.130.0" });
    try {
      await assert.rejects(f.drivers.refineDriverCommand.run({ ref: f.item.ref }, f.ctx), { code: "unsupported_profile" });
      assert.ok(f.probes.every(p => p.calls.every(call => !["thread/start", "turn/start"].includes(call.method))));
      assert.deepEqual(await a.execution.runs.readRuns(f.item), []);
    } finally { await f.cleanup(); }
  } },
  ...["operator-stop", "start-to-close"].map(condition => ({ name: `154/06 task02 — ${condition} settles the native run and owned server without another phase`, async run() {
    const f = await nativePhaseFixture({ scenario: "active" });
    try {
      const controller = new AbortController();
      const result = await f.drivers.buildDriverCommand.run({ ref: f.item.ref }, { ...f.ctx, agentSessionDriverOptions: {
        signal: controller.signal,
        // Include native setup and the run-store write before testing expiry of an active turn.
        deadlinePolicy: { startToCloseMs: 2000 },
        onTurnStarted: condition === "operator-stop" ? async () => { controller.abort(); } : undefined,
      } });
      assert.equal(result.failureReason, condition === "operator-stop" ? "cancelled" : "timeout", JSON.stringify(result));
      const stored = (await a.execution.runs.readRuns(f.item))[0];
      assert.equal(stored.state, condition === "operator-stop" ? "cancelled" : "failed");
      const p = f.probes.at(-1); assert.notEqual(p.child.exitCode, null); assert.equal(p.children.length, 1);
      assert.equal(p.calls.filter(call => call.method === "turn/start").length, 1);
    } finally { await f.cleanup(); }
  } })),
  { name: "154/06 task00 — managed native drive retains pinned settings across configuration edits and refuses runtime replacement", async run() {
    const f = await nativePhaseFixture();
    try {
      const run = await f.mint();
      f.workspace.config.work.loop.runtime = "claude";
      f.workspace.config.work.agents.runtimes.codex.session.effort.build = "unsupported-current-config";
      await assert.rejects(f.drivers.buildDriverCommand.run({ ref: f.item.ref, runtime: "claude" }, { ...f.ctx, loopDrive: { runId: run.runId } }), { code: "execution-resume-conflict" });
      const result = await f.drivers.buildDriverCommand.run({ ref: f.item.ref }, { ...f.ctx, loopDrive: { runId: run.runId } });
      assert.equal(result.outcome, "done", JSON.stringify(result));
      assert.equal(f.probes.at(-1).calls.find(call => call.method === "turn/start").params.effort, f.selected.phases.build.effort);
      assert.deepEqual((await a.execution.runs.readRuns(f.item))[0].execution, f.selected);
    } finally { await f.cleanup(); }
  } },
  ...["refine", "build", "verify", "repair", "review"].map(phase => ({ name: `154/06 task00 — ${phase} uses the native procedure, pinned settings and existing run seam`, async run() {
    const f = await nativePhaseFixture();
    try {
      const input = { ref: f.item.ref };
      if (phase === "repair") { input.halt = path.join(f.root, "halt.json"); await writeFile(input.halt, JSON.stringify({ stop: "lane-open-failed", ref: f.item.ref })); }
      const result = await f.drivers.createPhaseDriverCommand(phase).run(input, f.ctx);
      assert.equal(result.outcome, "done", JSON.stringify(result));
      const p = f.probes.at(-1), start = p.calls.find(call => call.method === "turn/start");
      const text = start.params.input[0].text;
      for (const token of [`$aof-${phase}`, f.item.ref, "SKILL.md", "phase"]) assert.ok(text.includes(token), token);
      if (phase === "refine") {
        const context = await compileBriefForItem({ itemRef: f.item.ref, phase, itemType: f.item.type, itemDir: f.item.dir, milestoneDir: path.dirname(path.dirname(f.item.dir)) });
        assert.ok(context.text.length > 0 && context.chars <= context.ceiling);
        assert.ok(text.includes(context.text), "the existing bounded compiler output reaches native refine by value");
        assert.ok(text.includes("--solo"));
      }
      assert.equal(start.params.effort, f.selected.phases[phase === "review" || phase === "repair" ? "build" : phase].effort);
      assert.equal(result.settlementContext.projectsDir, null);
      const record = (await a.execution.runs.readRuns(f.item))[0];
      assert.deepEqual(record.execution, f.selected); assert.equal(record.state, "done");
      assert.equal(record.spend, null);
      if (phase === "review") assert.ok(text.includes("independent thread") && text.includes("aof-qa"));
      assert.equal(p.calls.some(call => call.method === "thread/resume"), false);
      assert.equal(f.probes[0].calls.some(call => call.method === "thread/start"), false, "catalog probe starts no phase thread");
    } finally { await f.cleanup(); }
  } })),
  ...["missing", "incompatible"].map(condition => ({ name: `154/06 task00 — asset preflight refuses ${condition} before native launch`, async run() {
    const f = await nativePhaseFixture();
    try {
      const file = path.join(f.root, ".agents/skills/aof-refine/SKILL.md");
      if (condition === "missing") await rm(file); else await writeFile(file, "Claude-only procedure");
      await assert.rejects(f.drivers.refineDriverCommand.run({ ref: f.item.ref }, f.ctx), { code: condition === "missing" ? "runtime-asset-missing" : "runtime-asset-incompatible" });
      assert.equal(f.probes.length, 0); assert.deepEqual(await a.execution.runs.readRuns(f.item), []);
    } finally { await f.cleanup(); }
  } })),
  { name: "154/06 task00 — child argv carries runtime and settings from the recorded envelope", async run() {
    const f = await nativePhaseFixture();
    try {
      const declaration = buildLoopDeclaration({ id: "loop:plan-cascade", loopRunId: "loop-native", scope: "154", level: "L2", cap: 2, phase: "build", cycle: 1, startedAt: new Date().toISOString(), execution: f.selected });
      const lend = sessionLendFor(declaration, "repair");
      assert.equal(lend.runtime, "codex"); assert.equal(lend.model, f.selected.phases.build.model);
      let args;
      const child = createChildDrive({ getRuntimeRoot: () => f.root, isPackaged: () => false, getCliEntry: () => "aof.mjs", runBounded: async input => { args = input.args; return { outcome: "done", exitCode: 0, stdout: JSON.stringify({ outcome: "done", sessionId: "thread-native" }), stderr: "" }; } });
      await child.spawnLaneDrive({ ref: f.item.ref, phase: "repair", runId: "run-native", lane: f.root, ...lend });
      assert.equal(args.includes("--runtime"), false); assert.equal(args[args.indexOf("--model") + 1], lend.model);
      assert.equal(args[args.indexOf("--thinking") + 1], lend.thinking);
    } finally { await f.cleanup(); }
  } },
  ...[true, false].map(available => ({ name: `154/06 task02 — ${available ? "warm" : "permitted cold"} fix retains native choices, scope and failure evidence`, async run() {
    const f = await nativePhaseFixture({ available });
    try {
      const buildRun = { runId: "build-prior", sessionId: codexFixture().fixture.nativeThreadId };
      const run = await f.mint();
      const result = await f.drivers.buildDriverCommand.run({ ref: f.item.ref }, { ...f.ctx, loopDrive: { runId: run.runId, fix: { buildRun, resumeBuildRun: buildRun, findings: [{ message: "REPRODUCED_BLOCKER" }], changeUnderReview: "ALLOWED_SCOPE" } } });
      assert.equal(result.outcome, "done", JSON.stringify(result));
      const p = f.probes.at(-1); assert.equal(p.calls.some(call => call.method === "thread/resume"), available);
      const text = p.calls.find(call => call.method === "turn/start").params.input[0].text;
      assert.ok(text.includes("REPRODUCED_BLOCKER") && text.includes("ALLOWED_SCOPE") && text.includes(f.item.ref));
      const stored = (await a.execution.runs.readRuns(f.item))[0];
      assert.deepEqual(stored.execution, f.selected); assert.equal(stored.sessionId, p.fixture.nativeThreadId);
      assert.equal(stored.brief.coldStartReason, available ? undefined : "native-thread-unavailable");
    } finally { await f.cleanup(); }
  } })),
  ...["structural validation", "executable task tests", "independent review", "behavioral verification", "required live evidence"].map(gate => ({ name: `154/06 task02 — completion cannot bypass ${gate}`, run() {
    const result = decideLoopAction({ next: { state: "ready", type: "story", ref: "154/06" }, tasks: { tasks: [{ counts: { uat: 0 } }] }, gate: { findings: [{ code: gate }] }, cycle: 1, cap: 2, session: { outcome: "done", declared: true } });
    assert.notEqual(result.act, "accept"); assert.notEqual(result.phase, "verify");
  } })),
  { name: "154/06 task02 — schedule and repair bounds stay with their existing deciders", run() {
    assert.equal(decideScheduleToClose({ elapsedMs: 100, ceilingMs: 100 }).act, "halt");
    assert.notEqual(decideHaltRepair({ stop: "lane-open-failed", repairOn: true, priorRepair: { runId: "done-repair" } }), "repair");
  } },
];

runtimePhaseTests.push({
  name: "230/01 E2 E4 · all four direct Codex phases reject a missing contract before mint, then start with inherited standard",
  async run() {
    for (const phase of ["refine", "build", "review", "verify"]) {
      const f = await nativePhaseFixture();
      try {
        f.workspace.config.work.agents.runtimes.codex.models = { "aof-helper-standard": "sonnet" };
        await installV2Review(f);
        const target = path.join(f.root, ".codex/aof/workflows/workflow-contract-v2.md");
        const contract = await readFile(target);
        await rm(target);
        const drive = () => f.drivers.createPhaseDriverCommand(phase).run({ ref: f.item.ref }, f.ctx);
        await assert.rejects(drive, error => error.code === "runtime-asset-missing" && error.message.includes(target) && error.message.includes("aof work update"));
        assert.equal(f.probes.length, 0);
        assert.deepEqual(await a.execution.runs.readRuns(f.item), []);
        await writeFile(target, contract);
        await drive();
        assert.ok(f.probes.some(p => p.calls.some(c => c.method === "thread/start")));
        const [record] = await a.execution.runs.readRuns(f.item);
        assert.equal(record.execution.roles["aof-helper-standard"].model, null);
      } finally { await f.cleanup(); }
    }
  },
}, {
  name: "230/01 E5 · a resumed checkout rechecks its managed installation and keeps the recorded helper selection",
  async run() {
    const main = await nativePhaseFixture(), lane = await nativePhaseFixture();
    try {
      const light = "aof-helper-light", standard = "aof-helper-standard";
      main.workspace.config.work.agents.runtimes.codex.models = { [light]: "haiku", [standard]: "native-fixture" };
      main.workspace.config.work.agents.codeReview = {};
      await installV2Review(main);
      await installV2Review(lane);
      const r = createRuntimeInvocation({ ...sessions, ...execution, managedCodexAssets, runtimeSession: main.runtimeSession });
      const check = async (f, lastDeclaration, planned) => {
        const input = lastDeclaration ? { resume: true } : { runtime: "codex" };
        const resolved = {};
        await r.resolveRuntimeInvocation({ input, ctx: f.ctx, resume: { lastDeclaration }, resolved, planned, sessionRequest: r.requestedSessions(input, true) });
        return resolved;
      };
      const start = await check(main);
      lane.workspace.config.work.agents.runtimes.codex.models = { [light]: "native-fixture", [standard]: "gpt-unknown" };
      for (const [route, file, replacement] of [
        ["resume", ".agents/skills/aof-build/procedure.md", "version one"],
        ["resume", ".agents/skills/aof-verify/SKILL.md", "aof-runtime: codex"],
        ["resume", ".codex/aof/workflows/workflow-contract-v2.md"],
        ["fresh", ".agents/skills/aof-build/SKILL.md", "aof-runtime: claude"],
        ["fresh", ".agents/skills/aof-refine/procedure.md", "version one"],
        ["fresh", ".codex/aof/workflows/workflow-contract-v2.md"],
        ["fresh", ".aof/guides/behavioural-review.md"],
        ["direct", ".agents/skills/aof-refine/SKILL.md"],
        ["direct", ".aof/guides/contract.md"],
        ["direct", ".aof/guides/build.md"],
        ["dry", ".agents/skills/aof-build/procedure.md"],
        ["direct", ".aof/guides/structural-review.md", "stale"],
        ["direct", ".codex/aof/workflows/workflow-contract-v2.md", "version one"],
      ]) {
        const f = route === "resume" ? lane : main;
        const target = path.join(f.root, file);
        const saved = await readFile(target);
        const phase = /refine|contract\.md/u.test(file) ? "refine" : /build/u.test(file) ? "build" : "review";
        const attempt = () => ["direct", "dry"].includes(route)
          ? f.drivers.createPhaseDriverCommand(phase).run({ ref: f.item.ref, dryRun: route === "dry" }, f.ctx)
          : check(f, route === "resume" ? start : null);
        if (replacement) await writeFile(target, replacement); else await rm(target);
        await assert.rejects(attempt, error => error.message.includes(target) && error.message.includes("aof work update")
          && error.code === (replacement ? "runtime-asset-incompatible" : "runtime-asset-missing"));
        await writeFile(target, saved);
        const result = await check(f, route === "resume" ? start : null);
        assert.equal(result.execution.roles[light].model, null);
        assert.equal(result.execution.roles[standard].model, "native-fixture");
      }
      const security = path.join(main.root, ".aof/guides/security.md");
      await rm(security);
      await check(main);
      await assert.rejects(() => check(main, null, { codeReview: true, steps: [], securityReview: true }), error => error.message.includes(security));
      for (const f of [main, lane]) {
        assert.deepEqual(await a.execution.runs.readRuns(f.item), []);
        assert.ok(f.probes.every(p => p.calls.every(c => c.method !== "thread/start")));
      }
    } finally { await main.cleanup(); await lane.cleanup(); }
  },
});

runtimePhaseTests.push({
  name: "230/01 E1 E3 · projected tier, session model and launched roles agree, unknown native pin starts no session",
  async run() {
    const primary = "gpt-6.2-sol", smaller = "gpt-6.1-sol";
    const catalog = [primary, smaller].map(id => ({ ...codexFixture().fixture.models[0], model: id, id, isDefault: id === primary }));
    const f = await nativePhaseFixture({ catalog });
    try {
      const settings = f.workspace.config.work.agents.runtimes.codex;
      settings.models = { "aof-helper-light": "haiku", "aof-helper-standard": smaller };
      settings.session.models = { build: primary };
      await installV2Review(f);
      const toml = tier => readFile(path.join(f.root, ".codex/agents/aof-helper-" + tier + ".toml"), "utf8");
      assert.doesNotMatch(await toml("light"), /^model =/mu);
      assert.match(await toml("standard"), /^model = "gpt-6\.1-sol"$/mu);
      const launch = () => f.drivers.buildDriverCommand.run({ ref: f.item.ref }, f.ctx);
      settings.models["aof-helper-light"] = "gpt-unknown";
      await assert.rejects(launch, error => error.code === "unsupported-model" && error.path.endsWith("aof-helper-light"));
      assert.ok(f.probes.every(p => p.calls.every(c => c.method !== "thread/start")));
      settings.models["aof-helper-light"] = "haiku";
      await launch();
      const [run] = await a.execution.runs.readRuns(f.item);
      assert.equal(run.execution.roles["aof-helper-light"].model, null);
      assert.equal(run.execution.roles["aof-helper-standard"].model, smaller);
      assert.equal(f.probes.at(-1).calls.find(c => c.method === "thread/start").params.model, primary);
    } finally { await f.cleanup(); }
  },
});
