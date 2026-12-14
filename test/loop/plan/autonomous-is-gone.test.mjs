import { defaultApplication as _aofApplication } from "aof/default-application";
// Traceability wiring for milestone 229 / story 07 — wiki/work/229_milestone_work-execute-front-door/
// stories/07_story_autonomous-is-gone/tasks/:
//   00_autonomous-is-not-installed-anywhere.feature        (R1, E1, E3 and the prompts that kept the flag; E2 below)
//   01_the-names-it-left-behind-are-renamed.feature        (R2, E4-E6, the records that cite the key, controls check)
//   02_old-records-and-configs-carry-over.feature          (R3, E7, E10; E8 and E9 and the two update moves below)
//
// `aof:autonomous` is deleted, not migrated, because `aof work start` replaces it (229/ADR-007 §2); the `--autonomous`
// flag is a different thing and keeps its meaning. Cases that live beside the code they drive:
//   E2, E9, the control-record move, the both-keys case  -> packages/core/test/work-update.suite.mjs, named `229/07 …`
//   E8 (the persisted assignment phase)                  -> test/mesh/assignment/mesh-assignment-loop-directive.test.mjs
// Everything else is here, driven through the real command registry, the real loop body and the real run store over the
// loop fixtures' repositories, with every session a stand-in. What the CLI prints is read from a real subprocess.
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnCliSync } from "../../support/cli-spawn.mjs";
import { createFakePtySpawn, createFakeWhich } from "../../support/mesh-worker-terminal-fixture.mjs";
import { ASSIGNMENT_PHASES, ASSIGNMENT_LAUNCH_LOOP, assignmentDirectiveLaunch, assignmentDirectiveResolution } from "../../../packages/mesh/src/assignment-directive.mjs";
import { loadBundle, renderBundleOutputsWithConfig } from "../../../packages/core/src/work/bundle.mjs";
import { currentAssignmentPhase, currentLoopId, renamedConfigKeys } from "@aof/contracts/legacy-run-values";
import { completingDriver, loopFixture } from "../loop-command-probe.test.mjs";
import { declaration, makeRepo, runRecord, RECORDS } from "../loop-record-command.test.mjs";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const cliPath = path.join(repoRoot, "packages", "core", "bin", "aof.mjs");
const invoke = _aofApplication.invoke;
const getCommand = _aofApplication.getCommand;
const loadWorkspace = _aofApplication.loadWorkspace;
const loopCommand = getCommand("work:loop");
const runLoopBody = _aofApplication.loop.commandTools.loop.runLoopBody;
const runs = _aofApplication.execution.runs;
const resolveItemExact = _aofApplication.work.commandTools.resolve.resolveItemExact;
const resolveDirectivePhase = _aofApplication.work.commandTools.continue.resolveDirectivePhase;

const T0 = "task00 ";
const T1 = "task01 ";
const T2 = "task02 ";

const RUNTIMES = ["claude", "opencode", "codex"];
const norm = (value) => String(value).replaceAll("\\", "/");
function rendered(config = {}) {
  const outputs = renderBundleOutputsWithConfig(loadBundle({ config }), config, { runtimes: RUNTIMES });
  return new Map(outputs.map((output) => [norm(output.path), String(output.content)]));
}

async function cli(args, { cwd = repoRoot } = {}) {
  const home = await mkdtemp(path.join(os.tmpdir(), "aof-229-07-home-"));
  try {
    const spawned = spawnCliSync(process.execPath, [cliPath, ...args], { cwd, encoding: "utf8", env: { ...process.env, AOF_GLOBAL_HOME: home } });
    return { status: spawned.status, text: `${spawned.stdout ?? ""}${spawned.stderr ?? ""}` };
  } finally {
    await rm(home, { recursive: true, force: true });
  }
}

async function withLoop(work, body, options = {}) {
  const fx = await loopFixture(options);
  try {
    fx.workspace.config.work = { ...fx.workspace.config.work, ...work };
    return await body(fx);
  } finally {
    await fx.cleanup();
  }
}

const refusalOf = async (run) => {
  try {
    await run();
  } catch (error) {
    return error;
  }
  return assert.fail("expected a refusal");
};

export const autonomousIsGoneTests = [
  // ═══════════════════════════ task 00 · aof:autonomous is not installed anywhere ═══════════════════════════
  ...["1", "2"].map((version) => ({
    name: `229/07 ${T0}E1 · a fresh install under prompt version ${version} has no autonomous command, skill or workflow section, and no installed file names aof:autonomous`,
    run: () => {
      const files = rendered(version === "1" ? {} : { version: "2" });
      const stray = [...files.keys()].filter((file) => /(^|\/)autonomous\.md$|aof-autonomous\/|aof\/autonomous/u.test(file));
      assert.deepEqual(stray, [], "no autonomous command, skill or workflow section is rendered");
      const naming = [...files].filter(([, text]) => /aof[:-]autonomous|variant:autonomous/u.test(text)).map(([file]) => file);
      assert.deepEqual(naming, [], "and no rendered file names one");
      for (const wanted of [".claude/commands/aof/build.md", ".opencode/commands/aof/build.md", ".agents/skills/aof-build/SKILL.md"]) assert.ok(files.has(wanted), `${wanted} is installed: the render is a real one`);
      assert.ok([...files.keys()].some((file) => file.startsWith(".aof/controls/plan-cascade")), "the cascade's records are installed under their new names");
      assert.ok(![...files.keys()].some((file) => file.startsWith(".aof/controls/autonomous-cascade")), "and not under the old ones");
    },
  })),
  // 230/06 F-05 — a completed milestone stops before the loop prints the decision policy.
  ...["start", "loop"].map((verb) => ({
    name: `229/07 ${T0}E3 · aof work ${verb} 03 --autonomous --dry-run accepts the flag, and the probe says decisions are settled from evidence`,
    run: () => withLoop({}, async ({ projectRoot, workspace }) => {
      await mkdir(path.dirname(workspace.configPath), { recursive: true });
      await writeFile(workspace.configPath, JSON.stringify(workspace.config));
      const answer = await cli(["work", verb, "03", "--autonomous", "--dry-run"], { cwd: projectRoot });
      assert.equal(answer.status, 0, answer.text);
      assert.ok(!/Unknown flag|unknown option/iu.test(answer.text), answer.text);
      assert.match(answer.text, /decisions settled from evidence/u, answer.text);
      const help = await cli(["work", verb, "--help"], { cwd: projectRoot });
      assert.equal(help.status, 0, help.text);
      assert.match(help.text, /--autonomous/u, `aof work ${verb} still declares the flag`);
    }),
  })),
  ...["refine", "build", "verify"].flatMap((command) => ["1", "2"].map((version) => ({
    name: `229/07 ${T0}outline · the rendered ${command} command for claude (prompt version ${version}) describes --autonomous as settling decisions from evidence, and never names aof:autonomous`,
    run: () => {
      const text = rendered(version === "1" ? {} : { version: "2" }).get(`.claude/commands/aof/${command}.md`);
      assert.ok(text != null, `${command} is rendered for claude`);
      assert.ok(!/aof[:-]autonomous/u.test(text), `${command} names no aof:autonomous`);
      assert.match(text, /--autonomous/u, `${command} keeps the flag`);
      // Review close (229/07): the description is the flag's own paragraph, not "evidence" elsewhere in the prompt.
      const paragraphs = text.split(/\n\s*\n/u).filter((paragraph) => paragraph.includes("--autonomous") && /evidence/u.test(paragraph));
      assert.ok(paragraphs.length > 0, `${command} describes --autonomous, in its own paragraph, by the evidence it settles from`);
    },
  }))),

  // ═══════════════════════════ task 01 · the names it left behind are renamed ═══════════════════════════
  {
    name: `229/07 ${T1}E4 · aof work controls show --id loop:plan-cascade lists the shell's loop, and --id loop:autonomous-cascade finds no record`,
    run: async () => {
      const found = await cli(["work", "controls", "show", "--id", "loop:plan-cascade"]);
      assert.equal(found.status, 0, found.text);
      assert.match(found.text, /loop:plan-cascade · loop · Advance a work range to done/u);
      const gone = await cli(["work", "controls", "show", "--id", "loop:autonomous-cascade"]);
      assert.match(gone.text, /Control registry: 0 node\(s\)/u, "the old id finds no record");
      assert.ok(!/autonomous-cascade/u.test((await cli(["work", "controls", "show"])).text), "and no record anywhere carries the old id");
    },
  },
  {
    name: `229/07 ${T1}E5 · work.loop.maxAttempts: 5 is the drive ceiling: the loop drives a failing step five times, and run-retry refuses a sixth naming 5`,
    run: async () => {
      const fx = await loopFixture({ cap: 5 });
      try {
        assert.equal(fx.workspace.config.work.loop.maxAttempts, 5, "the config sets work.loop.maxAttempts to 5");
        assert.equal((await loopCommand.run({ scope: "03", dryRun: true }, fx.ctx)).cap, 5, "the loop's ceiling is the key's value");
        const fake = createFakePtySpawn();
        const exhausted = await runLoopBody({ scope: "03" }, {
          ...fx.ctx,
          agentSessionDriverOptions: {
            ptySpawn: fake.spawn,
            which: createFakeWhich(["claude"]),
            watchTranscriptSessionId: async () => "offline-session",
            watchTranscriptCompletion: async () => ({ outcome: "failed", failureReason: "runtime_offline" }),
            commandDelayMs: 0,
          },
          report: () => {},
        });
        assert.equal(exhausted.act.stop, "cap-exhausted");
        assert.equal(fake.spawnCalls.length, 5, "it drove the step five times");
        assert.deepEqual(exhausted.driven.map((row) => row.attempt), [1, 2, 3, 4, 5]);
        const error = await refusalOf(() => invoke("work:run-retry", { ref: "03/01" }, fx.ctx));
        assert.equal(error.code, "attempts-exhausted", error.message);
        assert.match(error.message, /\b5\b/u, "the refusal names the ceiling of 5");
      } finally {
        await fx.cleanup();
      }
      const unset = await withLoop({ loop: {} }, (inner) => loopCommand.run({ scope: "03", dryRun: true }, inner.ctx));
      assert.equal(unset.cap, 3, "with the key unset the existing fallback of 3 applies");
    },
  },
  {
    name: `229/07 ${T1}E6 · a milestone is dispatched to a worker as the phase start, and the worker launches the loop over it`,
    run: async () => {
      assert.ok(ASSIGNMENT_PHASES.includes("start") && !ASSIGNMENT_PHASES.includes("autonomous"), "the closed set names start, not autonomous");
      const workspace = { projectRoot: repoRoot, workDir: path.join(repoRoot, "wiki", "work"), config: {} };
      assert.equal(await resolveDirectivePhase(workspace, "build", "229", {}), "start", "the build door dispatches a milestone as start");
      assert.equal(await resolveDirectivePhase(workspace, "build", "229/07", {}), "build", "and a story as build");
      const resolution = assignmentDirectiveResolution("start", "229");
      assert.deepEqual(assignmentDirectiveLaunch(resolution), { kind: ASSIGNMENT_LAUNCH_LOOP, scope: "229" }, "the worker launches the loop over 229, as the old phase did");
      assert.equal(resolution.command, null, "and types no slash command");
    },
  },
  ...["loop:plan-cascade", "loop:run-resilience", "arbiter:speed-thoroughness-autonomy"].map((id) => ({
    name: `229/07 ${T1}outline · the record ${id} cites config:work.loop.maxAttempts`,
    run: async () => {
      const shown = await cli(["work", "controls", "show", "--id", id, "--json"]);
      assert.equal(shown.status, 0, shown.text);
      assert.match(shown.text, /"raw": "config:work\.loop\.maxAttempts"/u, "its ceiling or parameter names the new key");
      assert.ok(!/work\.autonomous/u.test(shown.text), "and the old one nowhere");
    },
  })),
  {
    name: `229/07 ${T1}controls check passes on the renamed registry: no error, exit 0`,
    run: async () => {
      const checked = await cli(["work", "controls", "check"]);
      assert.equal(checked.status, 0, checked.text);
      assert.match(checked.text, /Control registry findings: 0 error\(s\)/u);
    },
  },

  // ═══════════════════════════ task 02 · old records and configs carry over ═══════════════════════════
  {
    name: `229/07 ${T2}E7 · a cascade run recorded under loop:autonomous-cascade is credited to loop:plan-cascade, and its file still says the old id`,
    run: async () => {
      const cascade = RECORDS["build-to-green.md"].replaceAll("build-to-green", "plan-cascade").replace("Build to green", "Advance a work range to done");
      const old = [
        runRecord({ runId: "lr-c-0000", createdAt: "2026-09-01T00:00:00.000Z", loop: declaration({ id: "loop:autonomous-cascade", loopRunId: "lr-c", phase: "refine" }) }),
        runRecord({ runId: "lr-c-0001", createdAt: "2026-09-01T00:01:00.000Z", loop: declaration({ id: "loop:autonomous-cascade", loopRunId: "lr-c", phase: "verify" }) }),
      ];
      const repo = await makeRepo({ registry: { ...RECORDS, "plan-cascade.md": cascade }, runs: old });
      try {
        const dir = path.join(repo.itemDir, "runs");
        const files = (await readdir(dir)).sort();
        const before = await Promise.all(files.map((name) => readFile(path.join(dir, name), "utf8")));
        const answer = await getCommand("work:controls-record").run({ ref: "03" }, { workspace: await loadWorkspace(repo.root) });
        const credited = answer.engagements.find((entry) => (entry.id ?? entry.loop) === "loop:plan-cascade");
        assert.ok(credited != null, `the run is credited to loop:plan-cascade: ${JSON.stringify(answer.engagements.map((entry) => entry.id ?? entry.loop))}`);
        assert.ok(!answer.engagements.some((entry) => (entry.id ?? entry.loop) === "loop:autonomous-cascade"), "none is credited to the old id");
        assert.deepEqual(await readdir(dir), files.slice().sort(), "the run folder holds the same files");
        assert.deepEqual(await Promise.all(files.map((name) => readFile(path.join(dir, name), "utf8"))), before, "every record file is byte-identical");
        assert.equal(JSON.parse(before[0]).brief.loop.id, "loop:autonomous-cascade", "and the file still says loop:autonomous-cascade");
      } finally {
        await rm(repo.root, { recursive: true, force: true });
      }
    },
  },
  {
    name: `229/07 ${T2}E10 · a config still holding work.autonomous.maxAttempts refuses before any session, naming work.loop.maxAttempts and aof work update`,
    run: () => withLoop({ autonomous: { maxAttempts: 4 } }, async (fx) => {
      const driver = completingDriver(fx);
      for (const [command, input] of [["work:loop", { scope: "03" }], ["work:start", { ref: "03" }], ["work:drive-build", { ref: "03/01" }]]) {
        const error = await refusalOf(() => invoke(command, input, { ...fx.ctx, agentSessionDriverOptions: driver.options, report() {} }));
        assert.equal(error.code, "config-key-renamed", `${command}: ${error.message}`);
        assert.ok(error.message.includes("work.autonomous.maxAttempts") && error.message.includes("work.loop.maxAttempts") && error.message.includes("aof work update"), `${command}: names both keys and the verb`);
      }
      assert.equal(driver.spawnCalls.length, 0, "no session starts");
      assert.deepEqual(await runs.readRuns(await resolveItemExact(fx.ctx, "03/01")), [], "and no run is minted");
      const doctor = await invoke("work:doctor", {}, fx.ctx);
      const finding = doctor.findings.find((entry) => entry.code === "config-key-renamed");
      assert.ok(finding != null && finding.severity === "error" && finding.message.includes("work.loop.maxAttempts"), "the doctor reports it as an error");
    }),
  },
  {
    name: `229/07 ${T2}outline · the one translation table reads the old assignment phase, loop id and config key, and nothing else does`,
    run: () => {
      assert.equal(currentAssignmentPhase("autonomous"), "start");
      assert.equal(currentAssignmentPhase("start"), "start");
      assert.equal(currentLoopId("loop:autonomous-cascade"), "loop:plan-cascade");
      assert.equal(currentLoopId("loop:plan-cascade"), "loop:plan-cascade");
      assert.deepEqual(renamedConfigKeys({ work: { autonomous: { maxAttempts: 4 } } }).map(({ from, to }) => [from, to]), [["work.autonomous.maxAttempts", "work.loop.maxAttempts"]]);
    },
  },
];
