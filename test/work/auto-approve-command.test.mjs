// test/work/auto-approve-command.test.mjs — story 215, task 03, rule 1
// (03_an-operator-finds-and-adopts-the-opt-in.feature): the opt-in is adopted with one command that
// writes the local file only. Driven through the REAL CLI in a real git checkout, with claude's config
// in the fixture's own home (`AOF_TEST_CLAUDE_HOME`).
import assert from "node:assert/strict";
import path from "node:path";
import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { spawnSyncHardened } from "../support/cli-spawn.mjs";

// THE PORTAL — story 215's CLI fixture: the portal's main checkout, a git repository with a
// one-milestone work stream, an optional `.mcp.json` and `.aof/aof.config.local.json`, an optional lane
// worktree, and a claude home of its own that the CLI reads through `AOF_TEST_CLAUDE_HOME`, never the
// operator's. Exported for the doctor lane's suite and the key's own cases (loop-bounds, config-inspect).

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const cliPath = path.join(repoRoot, "packages", "core", "bin", "aof.mjs");
export const LANE = path.join(".aof", "mesh", "dispatch-worktrees", "dispatch-14-04");
export const PORTAL_MCP = { mcpServers: { "portal-api": { command: "true" }, aspire: { command: "true" } } };

const TODAY = new Date().toISOString().slice(0, 10);
const SPEC = `---
type: milestone
number: 14
slug: portal
title: "Portal"
status: in-progress
depends: []
created: ${TODAY}
updated: ${TODAY}
schema: 1
aofVersion: 0.1.0
---
# 14 · Portal
`;

function git(cwd, ...args) {
  const result = spawnSync("git", ["-c", "user.email=t@example.com", "-c", "user.name=t", ...args], { cwd, encoding: "utf8" });
  if (result.status !== 0) throw new Error(`git ${args.join(" ")}: ${result.stderr}`);
}

export async function autoApprovePortal({ mcp = null, local, lane = false, claudeProjects } = {}) {
  const root = await realpath(await mkdtemp(path.join(await realpath(os.tmpdir()), "aof-portal-")));
  await mkdir(path.join(root, ".aof"), { recursive: true });
  await writeFile(path.join(root, ".aof", "aof.config.json"), `${JSON.stringify({ work: { dir: "wiki/work" } }, null, 2)}\n`);
  await mkdir(path.join(root, "wiki", "work", "14_milestone_portal"), { recursive: true });
  await writeFile(path.join(root, "wiki", "work", "14_milestone_portal", "SPEC.md"), SPEC);
  if (mcp != null) await writeFile(path.join(root, ".mcp.json"), `${JSON.stringify(mcp, null, 2)}\n`);
  git(root, "init", "-q");
  git(root, "add", "-A");
  git(root, "commit", "-qm", "portal");
  if (local !== undefined) await writeFile(path.join(root, ".aof", "aof.config.local.json"), `${JSON.stringify(local, null, 2)}\n`);
  const worktree = path.join(root, LANE);
  if (lane) {
    await mkdir(path.dirname(worktree), { recursive: true });
    git(root, "worktree", "add", "-q", worktree, "-b", "lane-14-04");
  }
  const home = await mkdtemp(path.join(os.tmpdir(), "aof-claude-home-"));
  const globalHome = await mkdtemp(path.join(os.tmpdir(), "aof-global-home-"));
  const claudeConfigPath = path.join(home, ".claude.json");
  if (claudeProjects !== undefined) await writeFile(claudeConfigPath, `${JSON.stringify({ hasCompletedOnboarding: true, projects: claudeProjects }, null, 2)}\n`);
  const localPath = path.join(root, ".aof", "aof.config.local.json");
  return {
    root,
    worktree,
    localPath,
    projectConfigPath: path.join(root, ".aof", "aof.config.json"),
    claudeConfigPath,
    readLocal: async () => JSON.parse(await readFile(localPath, "utf8")),
    readText: (file) => readFile(file, "utf8").catch((error) => (error.code === "ENOENT" ? null : Promise.reject(error))),
    cli(args, { cwd = root } = {}) {
      const result = spawnSyncHardened(process.execPath, [cliPath, ...args], {
        cwd,
        encoding: "utf8",
        env: { ...process.env, NODE_NO_WARNINGS: "1", AOF_TEST_CLAUDE_HOME: home, AOF_GLOBAL_HOME: globalHome },
      });
      return { status: result.status, stdout: result.stdout ?? "", stderr: result.stderr ?? "" };
    },
    cleanup: async () => {
      await rm(root, { recursive: true, force: true });
      await rm(home, { recursive: true, force: true });
      await rm(globalHome, { recursive: true, force: true });
    },
  };
}

const OPERATOR = { role: "staff engineer", expertise: { backend: "expert" } };

async function withPortal(options, body) {
  const p = await autoApprovePortal(options);
  try {
    await body(p);
  } finally {
    await p.cleanup();
  }
}

const json = (result) => {
  try {
    return JSON.parse(result.stdout);
  } catch {
    assert.fail(`not JSON (status ${result.status}).\nstdout: ${result.stdout}\nstderr: ${result.stderr}`);
  }
};

export const autoApproveCommandTests = [
  {
    name: "215 task03 — the opt-in is written to the local file and says what it trusts",
    run: () => withPortal({ mcp: PORTAL_MCP, local: { work: { operator: OPERATOR } }, claudeProjects: {} }, async (p) => {
      const projectBefore = await p.readText(p.projectConfigPath);
      const claudeBefore = await p.readText(p.claudeConfigPath);
      const result = p.cli(["work", "auto-approve", "--trust", "--enable", "aspire", "--decline", "portal-api", "--json"]);
      assert.equal(result.status, 0, result.stderr);
      const local = await p.readLocal();
      assert.deepEqual(local.work.loop.autoApprove, { trust: true, mcpServers: { enable: ["aspire"], decline: ["portal-api"] } });
      assert.deepEqual(local.work.operator, OPERATOR, "its work.operator block is unchanged");
      assert.equal(await p.readText(p.projectConfigPath), projectBefore, "the project's config is byte-identical");
      assert.equal(await p.readText(p.claudeConfigPath), claudeBefore, "claude's config is byte-identical");
      const answer = json(result);
      assert.equal(answer.root, p.root);
      assert.equal(answer.configPath, p.localPath);
      const text = p.cli(["work", "auto-approve", "--trust"]).stdout;
      assert.ok(text.includes(`loop lanes on this machine will trust ${p.root}`), text);
      assert.ok(text.includes(`also trusts ${p.root} for your own claude sessions`), text);
    }),
  },
  {
    name: "215 task03 — run from a lane's worktree, the command writes the main checkout's local file",
    run: () => withPortal({ lane: true }, async (p) => {
      const result = p.cli(["work", "auto-approve", "--trust"], { cwd: p.worktree });
      assert.equal(result.status, 0, result.stderr);
      assert.deepEqual((await p.readLocal()).work.loop.autoApprove, { trust: true });
      assert.equal(existsSync(path.join(p.worktree, ".aof", "aof.config.local.json")), false, "the worktree holds no local file of its own");
    }),
  },
  {
    name: "215 task03 — a server is decided later, merged into the opt-in already written",
    run: () => withPortal({ local: { work: { loop: { autoApprove: { trust: true, mcpServers: { enable: ["aspire"] } } } } } }, async (p) => {
      assert.equal(p.cli(["work", "auto-approve", "--decline", "portal-api"]).status, 0);
      assert.deepEqual((await p.readLocal()).work.loop.autoApprove, { trust: true, mcpServers: { enable: ["aspire"], decline: ["portal-api"] } });
    }),
  },
  {
    name: "215 task03 — deciding a server again moves it between the lists",
    run: () => withPortal({ local: { work: { loop: { autoApprove: { trust: true, mcpServers: { enable: ["aspire"], decline: ["portal-api"] } } } } } }, async (p) => {
      assert.equal(p.cli(["work", "auto-approve", "--enable", "portal-api"]).status, 0);
      assert.deepEqual((await p.readLocal()).work.loop.autoApprove, { trust: true, mcpServers: { enable: ["aspire", "portal-api"], decline: [] } });
    }),
  },
  {
    name: "215 task03 — the opt-in is turned off again",
    run: () => withPortal({ local: { work: { operator: OPERATOR, loop: { autoApprove: { trust: true } } } }, claudeProjects: {} }, async (p) => {
      await writeFile(p.claudeConfigPath, JSON.stringify({ projects: { [p.root]: { hasTrustDialogAccepted: true } } }));
      const claudeBefore = await p.readText(p.claudeConfigPath);
      const result = p.cli(["work", "auto-approve", "--off"]);
      assert.equal(result.status, 0, result.stderr);
      const local = await p.readLocal();
      assert.equal(local.work.loop?.autoApprove, undefined, "the local file no longer sets work.loop.autoApprove");
      assert.deepEqual(local.work.operator, OPERATOR, "its work.operator block is unchanged");
      assert.equal(await p.readText(p.claudeConfigPath), claudeBefore, "claude's config is byte-identical");
      assert.match(result.stdout, /Trust claude has already recorded stays recorded/u, "the answer says so");
    }),
  },
  ...[
    { args: [], code: "auto-approve-nothing-asked" },
    { args: ["--enable", "aspire"], code: "auto-approve-needs-trust" },
    { args: ["--trust", "--enable", "aspire", "--decline", "aspire"], code: "auto-approve-contradicts" },
    { args: ["--trust", "--off"], code: "auto-approve-contradicts" },
  ].map(({ args, code }) => ({
    name: `215 task03 outline — a contradictory or empty request is refused and writes nothing [${args.join(" ") || "(no flags)"} → ${code}]`,
    run: () => withPortal({ local: { work: { operator: OPERATOR } } }, async (p) => {
      const before = await p.readText(p.localPath);
      const result = p.cli(["work", "auto-approve", ...args, "--json"]);
      assert.notEqual(result.status, 0);
      assert.ok(`${result.stdout}${result.stderr}`.includes(code), `refused with ${code}: ${result.stdout}${result.stderr}`);
      assert.equal(await p.readText(p.localPath), before, "the local file is byte-identical");
    }),
  })),
];
