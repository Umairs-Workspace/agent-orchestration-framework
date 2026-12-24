import { defaultApplication as _aofApplication } from "aof/default-application";
// arch/70 FF-7007 (ADR-008) — THE REVIEWER IS NEVER RESUMED.
// Drive the production commands: a helper that merely returns null can stay green
// while a caller still forwards a supplied build session into the real launch.
import assert from "node:assert/strict";
import { realpath } from "node:fs/promises";
import path from "node:path";
import { assembleCommandsDrive } from "../../../packages/core/src/application/bindings/commands/drive.mjs";
const buildDriverCommand = _aofApplication.getCommand("work:drive-build");
const refineDriverCommand = _aofApplication.getCommand("work:drive-refine");
const verifyDriverCommand = _aofApplication.getCommand("work:drive-verify");
import { createFakePtySpawn, createFakeWhich } from "../../support/mesh-worker-terminal-fixture.mjs";
import { loopFixture } from "../../loop/loop-command-probe.test.mjs";
import { decisionLaunch } from "../../loop/review-stays-cold.test.mjs";

const BUILD = { runId: "build-run", sessionId: "build-session", node: null };

// Exercise the real command binding with an in-memory trust store. No checkout in
// these tests should be added to the operator's Claude configuration.
function reviewWithTrust(events, { lane, trusted = false }) {
  return item => assembleCommandsDrive({
    claudeTrustServices: {
      repositoryRootOf: async cwd => lane ? path.dirname(cwd) : realpath(cwd),
      ensureWorktreeTrusted: async () => { events.push("worktree"); },
      ensureRepositoryApproved: async (cwd, approval) => {
        assert.equal(approval.trust, true);
        events.push("repository");
        trusted = true;
      },
      readRepositoryApprovals: async () => ({ trusted }),
    },
    agentSessionDriverServices: {},
    runtimeSessionServices: {
      async drive(brief, { runtime, ptySpawn, env }) {
        assert.equal(runtime, "claude");
        events.push("launch");
        const pty = await ptySpawn("claude", [], { cwd: brief.worktreeCwd, env });
        pty.write(brief.command);
        return { outcome: "done" };
      },
    },
    commandsResolveServices: { resolveItemExact: async () => item, requireLocalCheckout: () => {} },
    runStoreServices: _aofApplication.execution.runs,
    degradeServices: { reportDegrade: assert.fail },
    loopAskServices: {}, loopAskRequestServices: { ASK_STATES: {} }, runHeartbeatConsumptionServices: {},
    effectsRunTransitionsServices: {}, runSessionCaptureServices: {}, workObserveServices: {}, runSpendIngestServices: {},
  }).reviewDriverCommand;
}

async function productionLaunch(command, { fix = true } = {}) {
  const fx = await loopFixture();
  const fake = createFakePtySpawn({ onWrite: ({ emitExit }) => emitExit(0) });
  await command.run({ ref: "03/01" }, {
    workspace: fx.workspace,
    agentSessionDriverOptions: {
      ptySpawn: fake.spawn,
      trustWorktree: async () => {},
      which: createFakeWhich(["claude"]),
      watchTranscriptSessionId: async () => "fresh-session",
      resumeSessionAvailable: async () => true,
      resumeSessionId: "raw-caller-session",
      commandDelayMs: 0,
    },
    ...(fix ? {
      loopDrive: {
        fix: {
          buildRun: BUILD,
          resumeBuildRun: BUILD,
          findings: [{ problem: "planted finding" }],
          changeUnderReview: "diff --git a/a b/a",
        },
      },
    } : {}),
  });
  return { fx, fake };
}

export const archTests = [
  { name: "230/04 task 10 · Claude decision review honours checkout trust before launch", async run() {
    for (const scenario of [
      { lane: true, expected: ["worktree", "launch"] },
      { autoApprove: { trust: true }, expected: ["worktree", "repository", "launch"] },
      { trusted: true, expected: ["launch"] },
      { expected: [] },
    ]) {
      const events = [];
      const drive = () => decisionLaunch({ autoApprove: scenario.autoApprove, claudeCommand: reviewWithTrust(events, scenario) });
      if (scenario.expected.length) {
        assert.equal((await drive()).saved.status, "complete");
      } else {
        await assert.rejects(drive, { code: "decision-review-trust", message: /trust screen.*aof work auto-approve --trust/u });
      }
      assert.deepEqual(events, scenario.expected);
    }
  } },
  { name: "230/04 FF-23005 · neither runtime resumes a decision maker or accepts an unrelated verdict", async run() {
    for (const runtime of ["claude", "codex"]) {
      const { args, calls, typed, saved } = await decisionLaunch({ runtime, output: value => ({ ...value, kind: "code-review" }) });
      assert.match(typed, /workflows[\\/]decision-review\.md/u);
      assert.doesNotMatch(typed, /SECRET_ID|MARKER|OLD_CHAT/u);
      assert.equal(saved.status, "incomplete");
      if (runtime === "claude") {
        assert.ok(!args.includes("--resume") && !args.includes("--advisor"));
        assert.equal(args[args.indexOf("--model") + 1], "sonnet");
        assert.equal(args[args.indexOf("--effort") + 1], "high");
      } else {
        assert.ok(calls.some(c => c.method === "thread/start"));
        assert.ok(!calls.some(c => c.method === "thread/resume"));
        const turn = calls.find(c => c.method === "turn/start").params;
        assert.equal(turn.model, "native-fixture");
        assert.equal(turn.effort, "high");
      }
    }
  } },
  {
    name: "arch/70 FF-7007: production refine and verify launches reject both raw resume and rich loop-fix context",
    async run() {
      for (const command of [refineDriverCommand, verifyDriverCommand]) {
        const { fx, fake } = await productionLaunch(command);
        try {
          const args = fake.spawnCalls[0].args;
          assert.equal(args.includes("--resume"), false, command.id);
          assert.equal(args.includes("build-session"), false, command.id);
          assert.equal(args.includes("raw-caller-session"), false, command.id);
        } finally {
          await fx.cleanup();
        }
      }
    },
  },
  {
    name: "arch/70 FF-7007: the production continue command is cold by default and warm only on its intended loop-fix path",
    async run() {
      const cold = await productionLaunch(buildDriverCommand, { fix: false });
      try {
        assert.equal(cold.fake.spawnCalls[0].args.includes("--resume"), false, "ordinary continue is cold despite a raw caller option");
      } finally {
        await cold.fx.cleanup();
      }
      const warm = await productionLaunch(buildDriverCommand, { fix: true });
      try {
        const args = warm.fake.spawnCalls[0].args;
        const resumeAt = args.indexOf("--resume");
        assert.equal(args[resumeAt], "--resume");
        assert.equal(args[resumeAt + 1], "build-session");
      } finally {
        await warm.fx.cleanup();
      }
    },
  },
];
