import { defaultApplication as _aofApplication } from "aof/default-application";
import { defaultSessionDriver as _aofSessions } from "aof/session-services";
// Traceability wiring for milestone 229 / story 06 — wiki/work/229_milestone_work-execute-front-door/
// stories/06_story_continue-is-build/tasks/:
//   00_the-step-answers-to-build.feature             (R1, E1-E5, the other prompts)
//   01_config-keys-and-flags-name-build.feature      (R2, E6-E8, the doctor, --thinking)
//   02_old-run-records-read-as-build.feature         (R3, E9-E12, the other readers)
//   03_update-rewrites-the-keys-and-the-commands.feature (R4 — its cases live beside the update's own, in
//                                                      packages/core/test/work-update.suite.mjs, named `229/06 task03 …`)
//
// The step is `build` wherever a person types or reads it, and `continue` is refused with no alias
// (229/ADR-007 §1). A run recorded before the rename keeps `phase: "continue"` on disk, and every reader
// translates it through the one table, `@aof/contracts/legacy-run-values` (ADR-007 §3, §5).
//
// Driven through the real command registry, the real loop body and the real run store over the loop
// fixtures' repositories, with every session a stand-in. The refusals the CLI prints are read from a real
// subprocess. Refs are the fixtures' own (`03`, `03/01`, `03/02`): the scenarios' `229/03` is an
// illustration, and the behaviour does not depend on which item it names.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnCliSync } from "../../support/cli-spawn.mjs";
import { primaryAction } from "../../../apps/ui/src/board/action.mjs";
import { assignmentDirectiveCommand, ASSIGNMENT_PHASES, isAssignmentPhase } from "../../../packages/mesh/src/assignment-directive.mjs";
import { loadBundle, renderBundleOutputsWithConfig } from "../../../packages/core/src/work/bundle.mjs";
import { createItemStatusCommand } from "@aof/work/commands/item-status";
import { createEpisodicIndexing } from "../../../packages/knowledge/src/memory/episodic-indexing.mjs";
import { currentRunPhase } from "@aof/contracts/legacy-run-values";
import { resolveSessionTable } from "@aof/execution/session-model";
import { completingDriver, loopFixture, replaceStatus } from "../loop-command-probe.test.mjs";
import { declaration, makeRepo, runRecord } from "../loop-record-command.test.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const cliPath = path.join(repoRoot, "packages", "core", "bin", "aof.mjs");
const invoke = _aofApplication.invoke;
const getCommand = _aofApplication.getCommand;
const loadWorkspace = _aofApplication.loadWorkspace;
const loopCommand = getCommand("work:loop");
const runLoopBody = _aofApplication.loop.commandTools.loop.runLoopBody;
const runs = _aofApplication.execution.runs;
const resolveItemExact = _aofApplication.work.commandTools.resolve.resolveItemExact;
const readActiveLoops = _aofApplication.mesh.presence.readActiveLoops;
const observeMilestone = _aofSessions.workObserve.observeMilestone;

const T0 = "task00 ";
const T1 = "task01 ";
const T2 = "task02 ";

// ── the renders ────────────────────────────────────────────────────────────────────────────────────────────
const RUNTIMES = ["claude", "opencode", "codex"];
const norm = (value) => String(value).replaceAll("\\", "/");
function rendered(config = {}) {
  const outputs = renderBundleOutputsWithConfig(loadBundle({ config }), config, { runtimes: RUNTIMES });
  return new Map(outputs.map((output) => [norm(output.path), String(output.content)]));
}

// ── the CLI, in a real subprocess ───────────────────────────────────────────────────────────────────────────
async function cli(args, { cwd = repoRoot } = {}) {
  const home = await mkdtemp(path.join(os.tmpdir(), "aof-229-06-home-"));
  try {
    const spawned = spawnCliSync(process.execPath, [cliPath, ...args], { cwd, encoding: "utf8", env: { ...process.env, AOF_GLOBAL_HOME: home } });
    return { status: spawned.status, text: `${spawned.stdout ?? ""}${spawned.stderr ?? ""}`, stdout: spawned.stdout ?? "" };
  } finally {
    await rm(home, { recursive: true, force: true });
  }
}

// ── a loop fixture with a config, and the sessions a stand-in ────────────────────────────────────────────────
async function withLoop(work, body, options = {}) {
  const fx = await loopFixture(options);
  try {
    fx.workspace.config.work = { ...fx.workspace.config.work, ...work };
    return await body(fx);
  } finally {
    await fx.cleanup();
  }
}

// What a renamed key refuses with: its code, the new key, and the verb that moves it.
function assertRenamedRefusal(error, from, to) {
  assert.equal(error?.code, "config-key-renamed", `${from}: ${error?.message}`);
  assert.ok(error.message.includes(from) && error.message.includes(to), `${from}: names the old key and ${to}`);
  assert.ok(error.message.includes("aof work update"), `${from}: names the verb that rewrites it`);
}
const refusalOf = async (run) => {
  try {
    await run();
  } catch (error) {
    return error;
  }
  return assert.fail("expected a refusal");
};

// ── old run records ──────────────────────────────────────────────────────────────────────────────────────────
// A loop run recorded before the rename: its phase and its phase-keyed maps say `continue`.
const OLD_LOOP = (id, loopRunId, extra = {}) => declaration({ id, loopRunId, phase: "continue", ...extra });
const OLD_RUNS = [
  runRecord({ runId: "lr-a-0000", createdAt: "2026-09-01T00:00:00.000Z", loop: OLD_LOOP("loop:build-to-green", "lr-a", { cycle: 1 }) }),
  runRecord({ runId: "lr-a-0001", createdAt: "2026-09-01T00:01:00.000Z", loop: OLD_LOOP("loop:build-to-green", "lr-a", { cycle: 2 }) }),
  runRecord({ runId: "lr-b-0000", createdAt: "2026-09-01T01:00:00.000Z", loop: declaration({ id: "loop:review-fix", loopRunId: "lr-b", phase: "verify" }) }),
];

async function digests(dir) {
  const out = {};
  for (const name of (await readdir(dir)).sort()) out[name] = createHash("sha256").update(await readFile(path.join(dir, name))).digest("hex");
  return out;
}

export const continueIsBuildTests = [
  // ═══════════════════════════ task 00 · the step answers to build ═══════════════════════════
  ...["1", "2"].map((version) => ({
    name: `229/06 ${T0}E1 · /aof:build is installed on every runtime under prompt version ${version}, and no runtime has a continue command, skill or workflow section`,
    run: () => {
      const files = rendered(version === "1" ? {} : { version: "2" });
      for (const wanted of [".claude/commands/aof/build.md", ".opencode/commands/aof/build.md", ".agents/skills/aof-build/SKILL.md", ".agents/skills/aof-build/procedure.md"]) assert.ok(files.has(wanted), `${wanted} is installed`);
      const stray = [...files.keys()].filter((file) => /(^|\/)continue\.md$|aof-continue\/|aof\/continue/u.test(file));
      assert.deepEqual(stray, [], "no continue command, skill or workflow section is rendered");
      const naming = [...files].filter(([, text]) => /aof[:-]continue|variant:continue/u.test(text)).map(([file]) => file);
      assert.deepEqual(naming, [], "and no rendered file names one");
      assert.match(files.get(".claude/commands/aof/build.md"), /<objective>/u, "the command is the build prompt");
    },
  })),
  {
    name: `229/06 ${T0}E2 · the CLI door is aof work build: it answers the door, and aof work continue is an unknown command that exits 1`,
    run: async () => {
      const door = getCommand("work:build");
      assert.deepEqual(door.cli.route, ["work", "build"], "the door is the phase's own name");
      assert.equal(getCommand("work:continue"), undefined, "no work:continue is registered");
      const fx = await loopFixture();
      try {
        const answer = await door.run({ ref: "03/01" }, fx.ctx);
        assert.equal(answer.where, "local");
        assert.equal(answer.command, "/aof:build 03/01", "a local build types /aof:build");
        assert.match(door.cli.render(answer), /^Build "03\/01" here — run: \/aof:build 03\/01$/u);
      } finally {
        await fx.cleanup();
      }
      const refused = await cli(["work", "continue", "229/03"]);
      assert.equal(refused.status, 1);
      assert.match(refused.text, /Unknown work command "continue"\./u);
      const help = await cli(["work", "build", "--help"]);
      assert.equal(help.status, 0, help.text);
      assert.match(help.text, /aof work build <ref>/u);
    },
  },
  {
    name: `229/06 ${T0}E3 · the drive phase is build: aof work drive continue is refused naming build, and aof work drive build is a build drive`,
    run: async () => {
      const refused = await cli(["work", "drive", "continue", "229/03"]);
      assert.notEqual(refused.status, 0, "the old phase is refused");
      const accepted = /accepts ([a-z, -]+)\./u.exec(refused.text)?.[1].split(/,\s*/u) ?? [];
      assert.ok(accepted.includes("build") && accepted.includes("decision-review") && !accepted.includes("continue"), `build is among the phases the refusal names: ${refused.text.split("\n")[0]}`);
      const fx = await loopFixture();
      try {
        const dry = await getCommand("work:drive-build").run({ ref: "03/01", dryRun: true }, fx.ctx);
        assert.equal(dry.phase, "build");
        assert.match(dry.command, /^\/aof:build 03\/01\b/u, "the directive a build drive types");
        assert.equal(getCommand("work:drive-continue"), undefined, "no drive-continue is registered");
      } finally {
        await fx.cleanup();
      }
    },
  },
  {
    name: `229/06 ${T0}E4 · a worker dispatched build for 229/03 types /aof:build 229/03, and the assignment phase continue is not one`,
    run: () => {
      assert.equal(assignmentDirectiveCommand("build", "229/03"), "/aof:build 229/03");
      assert.ok(ASSIGNMENT_PHASES.includes("build") && !ASSIGNMENT_PHASES.includes("continue"));
      assert.equal(isAssignmentPhase("build"), true);
      assert.equal(isAssignmentPhase("continue"), false);
    },
  },
  {
    name: `229/06 ${T0}E5 · the board's action for a refined story in progress reads Build and copies /aof:build <ref>`,
    run: () => {
      const action = primaryAction({ ref: "229/03", status: "in-progress", type: "story" }, { hasBreakdown: true });
      assert.equal(action.label, "Build");
      assert.equal(action.kind, "build");
      assert.equal(action.command, "/aof:build 229/03");
    },
  },
  ...["refine", "verify", "review", "repair", "manual", "teach"].map((command) => ({
    name: `229/06 ${T0}outline · the rendered ${command} command for claude names aof:build wherever it named aof:continue (${command})`,
    run: () => {
      for (const files of [rendered({}), rendered({ version: "2" })]) {
        const text = files.get(`.claude/commands/aof/${command}.md`);
        assert.ok(text != null, `${command} is rendered for claude`);
        assert.ok(!/aof[:-]continue/u.test(text), `${command} names no aof:continue`);
        if (command !== "repair") assert.match(text, /aof:build/u, `${command} names aof:build`);
      }
    },
  })),

  // ═══════════════════════════ task 01 · config keys and flags name build ═══════════════════════════
  {
    name: `229/06 ${T1}E6 · the build effort key applies to build sessions`,
    run: () => withLoop({ agents: { session: { effort: { build: "xhigh" } } } }, async (fx) => {
      const table = resolveSessionTable(fx.workspace.config, {});
      assert.equal(table.build.effort, "xhigh");
      assert.equal(table.build.effortSource, "config");
      const probe = await loopCommand.run({ scope: "03", dryRun: true }, fx.ctx);
      assert.equal(probe.sessions.build.effort, "xhigh", "the loop launches a build session at xhigh");
      assert.equal(probe.sessions.refine.effort, "high", "and the other phases keep theirs");
    }),
  },
  {
    name: `229/06 ${T1}E7 · --model build= and --thinking build= name the phase, and continue= is refused naming build`,
    run: () => withLoop({}, async (fx) => {
      const model = await loopCommand.run({ scope: "03", dryRun: true, model: ["build=opus"] }, fx.ctx);
      assert.equal(model.sessions.build.model, "opus", "the probe shows build on opus");
      const thinking = await loopCommand.run({ scope: "03", dryRun: true, thinking: ["build=high"] }, fx.ctx);
      assert.equal(thinking.sessions.build.effort, "high");
      assert.equal(thinking.sessions.build.effortSource, "--thinking");
      for (const [flag, value] of [["model", "continue=opus"], ["thinking", "continue=high"]]) {
        const error = await refusalOf(() => loopCommand.run({ scope: "03", dryRun: true, [flag]: [value] }, fx.ctx));
        assert.equal(error.code, "session-choice-unknown-phase", `--${flag} ${value}`);
        assert.match(error.message, /Use one of: refine, build, verify, code-review, decision-review\./u, `--${flag} refuses naming build among the phases it accepts`);
      }
    }),
  },
  ...[
    ["work.agents.session.effort.continue", "work.agents.session.effort.build", { agents: { session: { effort: { continue: "high" } } } }, "work:loop", { scope: "03" }],
    ["work.agents.session.models.continue", "work.agents.session.models.build", { agents: { session: { models: { continue: "opus" } } } }, "work:start", { ref: "03" }],
    ["work.loop.agents.continue.mode", "work.loop.agents.build.mode", { loop: { agents: { continue: { mode: "solo" } } } }, "work:loop", { scope: "03" }],
    ["work.loop.runtimes.continue", "work.loop.runtimes.build", { loop: { runtimes: { continue: "claude" } } }, "work:drive-build", { ref: "03/01" }],
  ].map(([from, to, work, command, input]) => ({
    name: `229/06 ${T1}outline E8 · a config still holding ${from} refuses config-key-renamed before any session (${command})`,
    run: () => withLoop(work, async (fx) => {
      const driver = completingDriver(fx);
      const error = await refusalOf(() => invoke(command, input, { ...fx.ctx, agentSessionDriverOptions: driver.options, report() {} }));
      assertRenamedRefusal(error, from, to);
      assert.equal(error.status, 400);
      assert.equal(driver.spawnCalls.length, 0, "no session starts");
      assert.deepEqual((await runs.readRuns(await resolveItemExact(fx.ctx, "03/01"))), [], "and no run is minted");
    }),
  })),
  {
    name: `229/06 ${T1}the doctor names a renamed key as an error`,
    run: () => withLoop({ agents: { session: { effort: { continue: "high" } } } }, async (fx) => {
      const answer = await invoke("work:doctor", {}, fx.ctx);
      const finding = answer.findings.find((entry) => entry.code === "config-key-renamed");
      assert.ok(finding, JSON.stringify(answer.findings.map((entry) => entry.code)));
      assert.equal(finding.severity, "error");
      assert.ok(finding.message.includes("work.agents.session.effort.continue") && finding.message.includes("work.agents.session.effort.build") && finding.message.includes("aof work update"), finding.message);
      const clean = await invoke("work:doctor", {}, { ...fx.ctx, workspace: { ...fx.workspace, config: { work: { ...fx.workspace.config.work, agents: { session: { effort: { build: "high" } } } } } } });
      assert.ok(!clean.findings.some((entry) => entry.code === "config-key-renamed"), "a current config raises none");
    }),
  },

  // ═══════════════════════════ task 02 · old run records read as build ═══════════════════════════
  {
    name: `229/06 ${T2}E9 · a loop declared before the rename resumes at its build step, and the runs it mints carry build`,
    run: () => withLoop({}, async (fx) => {
      const item = await resolveItemExact(fx.ctx, "03/01");
      const oldLoop = { loopRunId: "L-old", scope: "03", level: "L2", cap: 3, phase: "continue", cycle: 1, startedAt: "2026-09-08T10:00:00.000Z", sessions: { refine: { model: null, modelSource: null, effort: "high", effortSource: "default" }, continue: { model: null, modelSource: null, effort: "high", effortSource: "default" }, verify: { model: null, modelSource: null, effort: "high", effortSource: "default" } } };
      const seeded = await runs.startRun(item, { brief: { loop: oldLoop }, now: "2026-09-08T10:00:00.000Z" });
      await runs.completeRun(item, { runId: seeded.runId, outcome: "failed", failureReason: "timeout", now: "2026-09-08T10:00:01.000Z" });
      const file = path.join(item.dir, "runs", `${seeded.runId}.json`);
      const before = await readFile(file);
      const commands = [];
      const driver = completingDriver(fx, { onCommand(command) {
        commands.push(command);
        if (command.startsWith("/aof:verify 03/01")) replaceStatus(path.join(fx.storyDir, "STORY.md"), "done");
        if (command.startsWith("/aof:verify 03")) replaceStatus(path.join(fx.milestoneDir, "SPEC.md"), "done");
      } });
      await runLoopBody({ scope: "03", resume: true, now: "2026-09-08T11:00:00.000Z" }, { ...fx.ctx, agentSessionDriverOptions: driver.options, report() {} });
      assert.ok(commands.some((command) => command.startsWith("/aof:build 03/01")), `the loop resumes at the build step: ${JSON.stringify(commands)}`);
      assert.ok(!commands.some((command) => command.includes("continue")), "and types no continue");
      const minted = (await runs.readRuns(item)).filter((run) => run.runId !== seeded.runId && run.brief?.loop != null);
      assert.ok(minted.length > 0, "the resume minted runs");
      for (const run of minted) assert.notEqual(run.brief.loop.phase, "continue", "a new run never carries the old word");
      assert.ok(minted.some((run) => run.brief.loop.phase === "build"), "the build it minted carries phase build");
      assert.deepEqual(await readFile(file), before, "the record the loop resumed from is byte-identical");
    }),
  },
  {
    name: `229/06 ${T2}E10 · the execution record credits runs recorded with phase continue to loop:build-to-green`,
    run: async () => {
      const repo = await makeRepo({ runs: OLD_RUNS });
      try {
        const answer = await getCommand("work:controls-record").run({ ref: "03" }, { workspace: await loadWorkspace(repo.root) });
        const record = answer.record ?? answer;
        const engagements = (record.loops ?? record.engagements ?? []);
        const build = engagements.find((entry) => (entry.id ?? entry.loop) === "loop:build-to-green");
        assert.ok(build != null, `loop:build-to-green is credited: ${JSON.stringify(Object.keys(record))}`);
        assert.deepEqual(build.phases, ["build"], "its phases read as build");
        assert.equal(build.runs ?? build.attempts, 2, "both old runs are its own");
        assert.ok(!engagements.some((entry) => (entry.id ?? entry.loop) === "loop:autonomous-cascade"), "none is credited to the cascade");
      } finally {
        await rm(repo.root, { recursive: true, force: true });
      }
    },
  },
  {
    name: `229/06 ${T2}E11 · observe reports the old runs under the phase build`,
    run: async () => {
      const repo = await makeRepo({ runs: OLD_RUNS });
      try {
        const observed = await observeMilestone({ cwd: repo.root, ref: "03", home: repo.root, env: {}, generatedAt: "2026-12-12T00:00:00.000Z" });
        const phases = observed.json.runs.phases.map((entry) => entry.phase);
        assert.ok(phases.includes("build"), JSON.stringify(phases));
        assert.ok(!phases.includes("continue"), "and none under continue");
        assert.equal(observed.json.runs.phases.find((entry) => entry.phase === "build").runCount, 2);
      } finally {
        await rm(repo.root, { recursive: true, force: true });
      }
    },
  },
  {
    name: `229/06 ${T2}E12 · reading never rewrites a run record: run-status, the execution record and observe leave every file byte-identical, still saying continue`,
    run: async () => {
      const repo = await makeRepo({ runs: OLD_RUNS });
      try {
        const dir = path.join(repo.itemDir, "runs");
        const before = await digests(dir);
        const ctx = { workspace: await loadWorkspace(repo.root) };
        const status = await getCommand("work:run-status").run({ ref: "03" }, ctx);
        assert.deepEqual(status.runs.filter((run) => run.brief?.loop?.id === "loop:build-to-green").map((run) => run.brief.loop.phase), ["build", "build"], "the reader sees build");
        await getCommand("work:controls-record").run({ ref: "03" }, ctx);
        await observeMilestone({ cwd: repo.root, ref: "03", home: repo.root, env: {}, generatedAt: "2026-12-12T00:00:00.000Z" });
        assert.deepEqual(await digests(dir), before, "every run record file is byte-identical");
        for (const name of Object.keys(before)) if (name.startsWith("lr-a")) assert.equal(JSON.parse(await readFile(path.join(dir, name), "utf8")).brief.loop.phase, "continue", `${name} still says continue`);
      } finally {
        await rm(repo.root, { recursive: true, force: true });
      }
    },
  },
  {
    name: `229/06 ${T2}outline · aof work run-status reads an old phase as build`,
    run: async () => {
      const repo = await makeRepo({ runs: OLD_RUNS });
      try {
        const command = getCommand("work:run-status");
        const result = await command.run({ ref: "03" }, { workspace: await loadWorkspace(repo.root) });
        const text = command.cli.render(result);
        assert.match(text, /lr-a-0000\s+done\s+build\b/u);
        assert.ok(!/\bcontinue\b/u.test(text), text);
      } finally {
        await rm(repo.root, { recursive: true, force: true });
      }
    },
  },
  {
    name: `229/06 ${T2}outline · the acceptance gate's code-review owed check reads an old build run as the build`,
    run: () => {
      const { codeReviewOwed } = createItemStatusCommand({});
      const old = { runId: "20260901T000000000Z-0000", state: "done", brief: { loop: { loopRunId: "L", phase: "continue", codeReview: { on: true } } } };
      const answer = codeReviewOwed({ runs: [old], settings: false, planned: null });
      assert.equal(answer.build, old.runId, "the old run is the current build");
      assert.equal(answer.source, "run", "it had code review on");
      assert.equal(answer.owed, true, "and its review is owed");
      assert.equal(currentRunPhase(old.brief.loop.phase), "build");
    },
  },
  {
    name: `229/06 ${T2}outline · the mesh presence line for 03/01 reads an old loop phase as build`,
    run: () => withLoop({}, async (fx) => {
      const item = await resolveItemExact(fx.ctx, "03/01");
      const old = { loopRunId: "L-old", scope: "03", level: "L2", cap: 3, phase: "continue", cycle: 1, startedAt: "2026-09-08T10:00:00.000Z", id: "loop:build-to-green", supervised: false };
      await runs.startRun(item, { brief: { loop: old }, now: "2026-09-08T10:00:00.000Z" });
      const entries = await readActiveLoops([item], { workspaceId: "w1", stopRequestFor: async () => null });
      assert.equal(entries.length, 1, JSON.stringify(entries));
      assert.equal(entries[0].phase, "build", "the line says build");
      const file = path.join(item.dir, "runs", (await readdir(path.join(item.dir, "runs")))[0]);
      assert.equal(JSON.parse(await readFile(file, "utf8")).brief.loop.phase, "continue", "the record still says continue");
    }),
  },
  {
    name: `229/06 ${T2}outline · the episodic memory index reads an old phase as build`,
    run: async () => {
      const dir = await mkdtemp(path.join(os.tmpdir(), "aof-229-06-episodic-"));
      try {
        const old = { runId: "r1", itemRef: "03/01", state: "done", attempt: 1, createdAt: "2026-09-01T00:00:00.000Z", updatedAt: "2026-09-01T00:00:00.000Z", brief: { loop: { phase: "continue" } } };
        const { episodicRecordsFor, episodicBuild } = createEpisodicIndexing({ readRuns: async () => [old], runRecordPath: () => path.join(dir, "r1.json"), runNodeRecordPath: () => path.join(dir, "r1.json"), readLatestSnapshot: async () => null, readFeedbackRecords: async () => [], feedbackRecordPath: () => path.join(dir, "f.json"), reportDegrade() {} });
        const records = await episodicRecordsFor({ ref: "03/01", dir }, { workspaceId: "w", source: "t" }, episodicBuild({ workDir: dir, projectRoot: dir }));
        const run = records.find((record) => record.recordType === "run");
        assert.ok(run != null, JSON.stringify(records.map((record) => record.recordType)));
        assert.equal(run.stage, "build");
        assert.match(run.title, /: build done, attempt 1$/u);
      } finally {
        await rm(dir, { recursive: true, force: true });
      }
    },
  },
];

