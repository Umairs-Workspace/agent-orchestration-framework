import { defaultApplication as _aofApplication } from "aof/default-application";
import { defaultSessionDriver as _aofSessions } from "aof/session-services";
import { defaultFoundation as _aofFoundation } from "aof/foundation-services";
// test/loop/loop-auto-approve-halt.test.mjs — story 215, tasks 01 and 02
// (01_a-prompt-no-one-can-answer-stops-the-lane-by-name.feature,
// 02_the-opt-in-answers-for-the-main-checkout-before-a-lane-spawns.feature).
//
// Each case runs the REAL loop body over a git checkout, through the real drive, the real lane
// trust seam (`drive.mjs`), the real claude-trust writer, the real screen door and the shipped
// registry. Only claude is a double, and it draws what claude 2.1.332 was measured to draw for the
// config it finds at its spawn (2026-11-30, an isolated CLAUDE_CONFIG_DIR): the trust prompt while
// the repository's main checkout is untrusted, the MCP prompt while a `.mcp.json` server is
// undecided, and its input box otherwise — each as the committed recording. Claude's config is the
// case's own `AOF_TEST_CLAUDE_HOME`, never the operator's.
//
// A lane's drive runs in its worktree with the worktree's workspace, so a "lane" case builds the
// loop's work tree inside a real `git worktree` of the portal and drives the loop from there.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cp, mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createFakeWhich } from "../support/mesh-worker-terminal-fixture.mjs";
import { loopFixture, replaceStatus } from "./loop-command-probe.test.mjs";
import { SUBMIT_KEY, pasteOf, screenPty, waitUntil } from "../terminal/session-screen-ready.test.mjs";
import { loadFixture } from "../terminal/screen-model.test.mjs";
const runLoopBody = _aofApplication.loop.commandTools.loop.runLoopBody;
const readRuns = _aofApplication.execution.runs.readRuns;
const resolveItemExact = _aofApplication.work.commandTools.resolve.resolveItemExact;
const readRepositoryApprovals = _aofSessions.claudeTrust.readRepositoryApprovals;
const setDegradeSinkForTest = _aofFoundation.degrade.setDegradeSinkForTest;

const LANE = path.join(".aof", "mesh", "dispatch-worktrees", "dispatch-14-04");
const MCP = { mcpServers: { "portal-api": { command: "true" }, aspire: { command: "true" } } };

const git = (cwd, ...args) => {
  const result = spawnSync("git", ["-c", "user.email=t@example.com", "-c", "user.name=t", ...args], { cwd, encoding: "utf8" });
  if (result.status !== 0) throw new Error(`git ${args.join(" ")}: ${result.stderr}`);
};

// portal({ lane, mcp, optIn, projects, configText }) — the portal's main checkout `root`, a git
// repository holding the loop fixture's work tree; with `lane`, the loop runs in its worktree
// "<root>/.aof/mesh/dispatch-worktrees/dispatch-14-04". `projects` is claude's config's `projects`.
async function portal({ lane = false, mcp = null, optIn, projects = {}, configText } = {}) {
  const fx = await loopFixture();
  const root = await realpath(await mkdtemp(path.join(await realpath(os.tmpdir()), "aof-portal-")));
  await cp(path.join(fx.projectRoot, "wiki"), path.join(root, "wiki"), { recursive: true });
  await fx.cleanup();
  if (mcp != null) await writeFile(path.join(root, ".mcp.json"), `${JSON.stringify(mcp, null, 2)}\n`);
  git(root, "init", "-q");
  git(root, "add", "-A");
  git(root, "commit", "-qm", "portal");
  let checkout = root;
  if (lane) {
    checkout = path.join(root, LANE);
    await mkdir(path.dirname(checkout), { recursive: true });
    git(root, "worktree", "add", "-q", checkout, "-b", "lane-14-04");
  }
  const workDir = path.join(checkout, "wiki", "work");
  const workspace = {
    projectRoot: checkout,
    workDir,
    configPath: path.join(checkout, ".aof", "aof.config.json"),
    config: { work: { dir: "wiki/work", autonomous: { maxAttempts: 3 }, ...(optIn === undefined ? {} : { loop: { autoApprove: optIn } }) } },
  };
  const home = await mkdtemp(path.join(os.tmpdir(), "aof-claude-home-"));
  const configPath = path.join(home, ".claude.json");
  await writeFile(configPath, configText ?? `${JSON.stringify({ hasCompletedOnboarding: true, projects }, null, 2)}\n`);
  const previous = process.env.AOF_TEST_CLAUDE_HOME;
  process.env.AOF_TEST_CLAUDE_HOME = home;
  return {
    root,
    checkout,
    workspace,
    configPath,
    ctx: { workspace },
    storyDoc: path.join(workDir, "03_milestone_fixture", "stories", "01_story_ready", "STORY.md"),
    specDoc: path.join(workDir, "03_milestone_fixture", "SPEC.md"),
    claudeConfig: async () => JSON.parse(await readFile(configPath, "utf8")),
    claudeConfigText: () => readFile(configPath, "utf8"),
    cleanup: async () => {
      if (previous === undefined) delete process.env.AOF_TEST_CLAUDE_HOME;
      else process.env.AOF_TEST_CLAUDE_HOME = previous;
      await rm(root, { recursive: true, force: true });
      await rm(home, { recursive: true, force: true });
    },
  };
}

// claude, as measured: the screen it draws is decided by its config AT THE SPAWN, read through
// claude-trust's own reader with no opt-in (claude knows nothing of aof's). On its input box it takes
// the directive and the Enter, and ends; the directive moves the fixture as the phase would.
function claudeDouble(p) {
  const spawns = [];
  const spawn = async (_bin, _args, options) => {
    const approvals = await readRepositoryApprovals(options.cwd, {});
    const screen = !approvals.trusted ? "trust.permissions" : approvals.undecided.length > 0 ? "mcp-approval.multi" : "ready";
    const entry = { cwd: options.cwd, screen, configAtSpawn: await p.claudeConfig().catch(() => null), at: Date.now() };
    const { pty } = screenPty({
      onWrite: (chunk, live) => {
        if (chunk !== SUBMIT_KEY || !live.writes.some((write) => write.startsWith(pasteOf("").slice(0, 6)))) return;
        const directive = live.writes.find((write) => write.startsWith(pasteOf("").slice(0, 6))).slice(6).replace(/\u001b\[201~$/u, "").split("\n\n")[0];
        if (directive === "/aof:continue 03/01") replaceStatus(p.storyDoc, "in-review");
        if (directive === "/aof:verify 03/01") replaceStatus(p.storyDoc, "done");
        if (directive === "/aof:verify 03") replaceStatus(p.specDoc, "done");
        setTimeout(() => live.exit(0), 0);
      },
    });
    entry.pty = pty;
    spawns.push(entry);
    waitUntil(() => pty.subscribed).then(async () => pty.emitAll((await loadFixture(screen)).chunks.map((chunk) => chunk.d)));
    return pty;
  };
  return {
    spawns,
    options: {
      ptySpawn: spawn,
      which: createFakeWhich(["claude"]),
      watchTranscriptSessionId: async () => `session-${spawns.length}`,
      watchTranscriptCompletion: ({ signal }) => new Promise((resolve) => signal.addEventListener("abort", () => resolve(null))),
      observeReadiness: true,
      commandDelayMs: 10,
      submitDelayMs: 0,
    },
  };
}

async function runLoop(p, claude) {
  const lines = [];
  const startedAt = Date.now();
  const state = await runLoopBody({ scope: "03" }, { ...p.ctx, agentSessionDriverOptions: claude.options, report: (line) => lines.push(line) });
  const halt = lines.findLast((line) => !line.startsWith("  ") && line !== "") ?? "";
  return { state, halt, lines, elapsedMs: Date.now() - startedAt };
}

const typedDirective = (spawn) => spawn.pty.writes.some((write) => write.startsWith(`${pasteOf("").slice(0, 6)}/aof:continue 03/01`));
const runsOf = async (p) => readRuns(await resolveItemExact(p.ctx, "03/01"));

function captureDegrades() {
  const events = [];
  setDegradeSinkForTest(() => ({ write: (event) => events.push(event) }));
  return { events, restore: () => setDegradeSinkForTest(undefined) };
}

async function withPortal(options, body) {
  const p = await portal(options);
  try {
    await body(p, claudeDouble(p));
  } finally {
    await p.cleanup();
  }
}

export const loopAutoApproveHaltTests = [
  // ── task 01 — R1 · without the opt-in, the prompt stops the lane at once, by name ─────────────
  {
    name: "215 task01 E1 — the trust prompt halts the loop on attempt 1 with the remedy",
    run: () => withPortal({ lane: true }, async (p, claude) => {
      const { state, halt, elapsedMs } = await runLoop(p, claude);
      assert.equal(claude.spawns.length, 1, "driven once: no retry");
      assert.equal(claude.spawns[0].screen, "trust.permissions", "claude drew the recorded Quick safety check with its pre-approved permissions");
      const runs = await runsOf(p);
      assert.equal(runs.length, 1);
      assert.equal(runs[0].attempt, 1);
      assert.equal(runs[0].state, "failed");
      assert.equal(runs[0].failureReason, "blocked_screen");
      assert.ok(elapsedMs < 20_000, `stopped on the frame that drew the dialog, not at the 60-second readiness cap (${elapsedMs}ms)`);
      assert.deepEqual(claude.spawns[0].pty.writes, [], "nothing was typed into the dialog: no arrow, no Enter");
      assert.equal(state.act.stop, "run-not-retryable");
      assert.equal(state.act.ref, "03/01");
      assert.match(halt, /halted on run-not-retryable at 03\/01/u);
      assert.match(halt, /screen=trust/u);
      assert.ok(halt.includes(`whether to trust ${p.root}`), `the halt names the folder claude asks about: ${halt}`);
      assert.ok(halt.includes("`aof work auto-approve --trust`") && halt.includes(".aof/aof.config.local.json"), halt);
      assert.ok(halt.includes(`run \`claude\` once in ${p.root} and answer the prompt`), halt);
      assert.ok(halt.includes("start the loop again: aof work loop 03"), halt);
    }),
  },
  {
    name: "215 task01 E2 — the MCP prompt halts on attempt 1 and names the undecided servers",
    run: () => withPortal({ lane: true, mcp: MCP, projects: {} }, async (p, claude) => {
      const config = await p.claudeConfig();
      config.projects[p.root] = { hasTrustDialogAccepted: true };
      await writeFile(p.configPath, JSON.stringify(config, null, 2));
      const { state, halt } = await runLoop(p, claude);
      assert.equal(claude.spawns.length, 1, "driven once: no retry");
      assert.equal(claude.spawns[0].screen, "mcp-approval.multi");
      const runs = await runsOf(p);
      assert.deepEqual(runs.map((run) => [run.attempt, run.state, run.failureReason]), [[1, "failed", "blocked_screen"]]);
      assert.equal(state.act.stop, "run-not-retryable");
      assert.match(halt, /screen=mcp-approval/u);
      assert.ok(halt.includes(`portal-api, aspire are undecided for ${p.root}`), halt);
      assert.ok(halt.includes("`aof work auto-approve --trust --enable <server> --decline <server>`") && halt.includes(".aof/aof.config.local.json"), halt);
      assert.ok(halt.includes(`run \`claude\` once in ${p.root} and decide the servers`), halt);
    }),
  },
  {
    name: "215 task01 E3 — a repository the operator already answered for runs with no opt-in",
    run: () => withPortal({ mcp: MCP }, async (p, claude) => {
      const config = await p.claudeConfig();
      config.projects[p.root] = { hasTrustDialogAccepted: true, enabledMcpjsonServers: ["aspire"], disabledMcpjsonServers: ["portal-api"] };
      await writeFile(p.configPath, JSON.stringify(config, null, 2));
      const before = await p.claudeConfigText();
      await runLoop(p, claude);
      assert.equal(claude.spawns[0].screen, "ready", "claude reaches its input box");
      assert.ok(typedDirective(claude.spawns[0]), "the directive is typed");
      assert.equal(await p.claudeConfigText(), before, "claude's config holds no new trust or MCP field");
    }),
  },

  // ── task 02 — R2 · with the opt-in, the main checkout is trusted before the lane spawns ──────────
  {
    name: "215 task02 E4 — the main checkout is trusted before lane 14/04 spawns",
    run: () => withPortal({ lane: true, optIn: { trust: true } }, async (p, claude) => {
      await runLoop(p, claude);
      const atSpawn = claude.spawns[0].configAtSpawn.projects;
      assert.equal(atSpawn[p.root]?.hasTrustDialogAccepted, true, "before the spawn, the key for the portal is trusted");
      assert.equal(atSpawn[p.checkout]?.hasTrustDialogAccepted, true, "the lane worktree's own entry is still written");
      assert.equal(claude.spawns[0].screen, "ready", "claude reaches its input box with no dialog");
      assert.ok(typedDirective(claude.spawns[0]));
    }),
  },
  {
    name: "215 task02 E5 — an already-trusted root is not rewritten",
    run: () => withPortal({ lane: true, optIn: { trust: true } }, async (p, claude) => {
      const config = await p.claudeConfig();
      config.projects[p.root] = { hasTrustDialogAccepted: true, lastSessionId: "kept" };
      config.projects[p.checkout] = { hasTrustDialogAccepted: true };
      await writeFile(p.configPath, JSON.stringify(config, null, 2));
      const before = JSON.stringify((await p.claudeConfig()).projects[p.root]);
      await runLoop(p, claude);
      assert.equal(JSON.stringify(claude.spawns[0].configAtSpawn.projects[p.root]), before, "the entry is identical to before the lane opened");
    }),
  },
  {
    name: "215 task02 E6 — an unreadable claude config degrades and the lane still stops by name",
    run: () => withPortal({ lane: true, optIn: { trust: true }, configText: "{ not json" }, async (p, claude) => {
      const sink = captureDegrades();
      try {
        const { halt } = await runLoop(p, claude);
        const trustDegrades = sink.events.filter((event) => event.code === "claude-trust");
        assert.ok(trustDegrades.some((event) => JSON.stringify(event).includes(p.configPath)), `a claude-trust degrade names the config file: ${JSON.stringify(trustDegrades)}`);
        assert.equal(await p.claudeConfigText(), "{ not json", "the file is left exactly as it was");
        const runs = await runsOf(p);
        assert.deepEqual(runs.map((run) => [run.attempt, run.state, run.failureReason]), [[1, "failed", "blocked_screen"]], "blocked_screen on attempt 1, never a timeout");
        assert.match(halt, /screen=trust/u);
        assert.match(halt, /claude-trust degrade/u, "the opt-in is on, so the remedy points at why the pre-write failed");
      } finally {
        sink.restore();
      }
    }),
  },
  {
    name: "215 task02 — without the opt-in the main checkout is never trusted by aof",
    run: () => withPortal({ lane: true }, async (p, claude) => {
      await runLoop(p, claude);
      const atSpawn = claude.spawns[0].configAtSpawn.projects;
      assert.equal(atSpawn[p.root], undefined, "no entry for the portal that claude's config did not hold before");
      assert.equal(atSpawn[p.checkout]?.hasTrustDialogAccepted, true, "the lane worktree's own trust entry");
    }),
  },
  {
    // The sequential loop's drive runs IN the main checkout: its per-worktree write would trust the
    // whole repository, so without the opt-in it is not written there either (Q2, Q4's own reason).
    name: "215 task02 — without the opt-in a drive in the main checkout itself writes no trust for it",
    run: () => withPortal({}, async (p, claude) => {
      const before = await p.claudeConfigText();
      const { state } = await runLoop(p, claude);
      assert.equal(claude.spawns[0].screen, "trust.permissions");
      assert.equal(state.act.stop, "run-not-retryable");
      assert.equal(await p.claudeConfigText(), before, "claude's config is untouched");
    }),
  },

  // ── task 02 — R3 · with the opt-in, aof records only the MCP decisions the operator wrote down ──
  {
    name: "215 task02 E7 — the named servers are recorded enabled and declined under the root",
    run: () => withPortal({ lane: true, mcp: MCP, optIn: { trust: true, mcpServers: { enable: ["aspire"], decline: ["portal-api"] } } }, async (p, claude) => {
      await runLoop(p, claude);
      const entry = claude.spawns[0].configAtSpawn.projects[p.root];
      assert.deepEqual(entry.enabledMcpjsonServers, ["aspire"]);
      assert.deepEqual(entry.disabledMcpjsonServers, ["portal-api"]);
      assert.equal(claude.spawns[0].screen, "ready", "claude reaches its input box with no dialog");
      assert.ok(typedDirective(claude.spawns[0]));
    }),
  },
  {
    name: "215 task02 E8 — a server nobody decided halts the lane on attempt 1, naming it",
    run: () => withPortal({ lane: true, mcp: MCP, optIn: { trust: true, mcpServers: { enable: ["aspire"] } } }, async (p, claude) => {
      const { halt } = await runLoop(p, claude);
      const entry = (await p.claudeConfig()).projects[p.root];
      assert.equal([...(entry.enabledMcpjsonServers ?? []), ...(entry.disabledMcpjsonServers ?? [])].includes("portal-api"), false, "no decision recorded for portal-api");
      assert.equal(claude.spawns.length, 1);
      assert.deepEqual((await runsOf(p)).map((run) => [run.attempt, run.state, run.failureReason]), [[1, "failed", "blocked_screen"]]);
      assert.match(halt, /screen=mcp-approval/u);
      assert.ok(halt.includes(`portal-api is undecided for ${p.root}`), halt);
      assert.ok(halt.includes("`aof work auto-approve --enable <server> --decline <server>`"), `the opt-in is on, so no --trust: ${halt}`);
    }),
  },
  {
    name: "215 task02 E9 — a project with no .mcp.json gets trust and no MCP field",
    run: () => withPortal({ lane: true, optIn: { trust: true, mcpServers: { enable: ["aspire"] } } }, async (p, claude) => {
      await runLoop(p, claude);
      const entry = claude.spawns[0].configAtSpawn.projects[p.root];
      assert.equal(entry.hasTrustDialogAccepted, true);
      assert.equal("enabledMcpjsonServers" in entry || "disabledMcpjsonServers" in entry, false);
    }),
  },
  {
    name: "215 task02 E10 — a decision the operator already made is left as it is",
    run: () => withPortal({ lane: true, mcp: MCP, optIn: { trust: true, mcpServers: { enable: ["aspire"] } } }, async (p, claude) => {
      const config = await p.claudeConfig();
      config.projects[p.root] = { disabledMcpjsonServers: ["portal-api"] };
      await writeFile(p.configPath, JSON.stringify(config, null, 2));
      await runLoop(p, claude);
      const entry = claude.spawns[0].configAtSpawn.projects[p.root];
      assert.deepEqual(entry.disabledMcpjsonServers, ["portal-api"], "portal-api is still declined");
      assert.deepEqual(entry.enabledMcpjsonServers, ["aspire"], "and nowhere else; aspire is enabled");
      assert.equal(claude.spawns[0].screen, "ready", "claude reaches its input box with no dialog");
    }),
  },
  {
    // 2.1.332 moves the decisions it finds under the root into `<root>/.claude/settings.local.json`
    // (measured 2026-11-30), so a decision recorded there is the operator's too, and stands.
    name: "215 task02 E10 — a decision claude moved to the project's settings.local.json stands over the opt-in",
    run: () => withPortal({ lane: true, mcp: MCP, optIn: { trust: true, mcpServers: { enable: ["aspire", "portal-api"] } } }, async (p, claude) => {
      await mkdir(path.join(p.root, ".claude"), { recursive: true });
      await writeFile(path.join(p.root, ".claude", "settings.local.json"), JSON.stringify({ disabledMcpjsonServers: ["portal-api"] }));
      const sink = captureDegrades();
      try {
        await runLoop(p, claude);
      } finally {
        sink.restore();
      }
      const entry = claude.spawns[0].configAtSpawn.projects[p.root];
      assert.deepEqual(entry.enabledMcpjsonServers, ["aspire"], "portal-api is not enabled over the recorded decline");
      assert.equal(claude.spawns[0].screen, "ready");
    }),
  },
];
