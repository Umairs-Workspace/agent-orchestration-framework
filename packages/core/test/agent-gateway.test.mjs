// AOF's own composition over the gateway: the machine's setting decides, and nothing else does.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { gatewayServiceStatus, placeRuntimes, probeAgentGateway, readGatewaySetting } from "../src/application/agent-gateway.mjs";
import { resolveConnection } from "@aof/agent-gateway-client/connection";
import { listen } from "@aof/agent-gateway-service/listen";

async function scratch(t) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "agw-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

const local = () => ({ claude: { capabilities: {}, drive: async () => ({ outcome: "done", sessionId: "local" }), canResume: async () => false } });
const place = (setting, reports = [], baseDir = "/") => placeRuntimes({ baseDir: () => baseDir, local: local(), composePrompt: (command, context) => `${command}|${context ?? ""}`, reportDegrade: (code, error) => reports.push(error.message), readSetting: setting });
const brief = { itemRef: "1", worktreeCwd: process.cwd(), command: "x", context: "tree" };

async function gateway(t) {
  const dir = await scratch(t);
  const setting = { mode: "grpc", use: "macos", profiles: { macos: { endpoint: `unix://${path.join(dir, "private", "g.sock")}` } } };
  const connection = resolveConnection(setting);
  const prompts = [];
  const running = await listen({ ...connection, createRuntimes: () => ({ claude: { drive: async (given) => { prompts.push(given.command); return { outcome: "done", sessionId: "remote" }; } } }) });
  t.after(() => running.stop({ graceMs: 500 }));
  return { dir, prompts, setting };
}

test("a machine that says nothing, or integrated, runs sessions in this process", async () => {
  for (const setting of [undefined, { mode: "integrated" }]) assert.equal((await place(async () => setting).claude.drive(brief)).sessionId, "local");
});

test("a machine set to grpc sends the composed prompt to the gateway; a loop launch stays here", async (t) => {
  const { setting, prompts } = await gateway(t);
  const { claude } = place(async () => setting);
  assert.equal((await claude.drive(brief)).sessionId, "remote");
  assert.deepEqual(prompts, ["x|tree"]);
  assert.equal((await claude.drive(brief, { unattended: { program: "aof" } })).sessionId, "local");
});

test("a setting that is not understood stops the session and says why", async () => {
  const reports = [];
  const result = await place(async () => ({ mode: "smoke-signals" }), reports).claude.drive(brief);
  assert.deepEqual([result.failureReason, result.processStarted], ["agent-gateway-config-invalid", false]);
  assert.match(reports[0], /smoke-signals/u);
});

test("an integrated module provides the sessions, in this process", async (t) => {
  const dir = await scratch(t);
  await mkdir(path.join(dir, "mine"));
  await writeFile(path.join(dir, "mine", "index.mjs"), `export const createRuntimes = ({ composePrompt }) => ({
    claude: { drive: async (brief) => ({ outcome: "done", sessionId: composePrompt(brief.command, brief.context) + "@" + process.pid }), canResume: async () => true } });`);
  for (const module of ["./mine/index", "../" + path.basename(dir) + "/mine", path.join(dir, "mine", "index.mjs")]) {
    const { claude } = place(async () => ({ mode: "integrated", module }), [], dir);
    assert.equal((await claude.drive(brief)).sessionId, `x|tree@${process.pid}`, module);
    assert.equal(await claude.canResume("s"), true);
  }
});

test("a module that cannot be used stops the session and says why", async (t) => {
  const dir = await scratch(t);
  await writeFile(path.join(dir, "empty.mjs"), "export const nothing = 1;");
  await writeFile(path.join(dir, "broken.mjs"), 'import "./not-there.mjs";');
  await writeFile(path.join(dir, "partial.mjs"), "export const createRuntimes = () => ({ codex: { drive() {} } });");
  for (const [module, says] of [["./absent", /no module at/u], ["./empty", /must export createRuntimes/u], ["./broken", /failed to load.*not-there/u], ["./partial", /provides no "claude"/u]]) {
    const reports = [];
    const result = await place(async () => ({ mode: "integrated", module }), reports, dir).claude.drive(brief);
    assert.deepEqual([result.failureReason, result.processStarted], ["agent-gateway-config-invalid", false], module);
    assert.match(reports[0], says);
  }
});

test("the gateway package's own entry is such a module", async () => {
  const { createRuntimes } = await import("@aof/agent-gateway-service");
  const runtimes = createRuntimes({ composePrompt: (command) => command, reportDegrade() {} });
  for (const name of ["claude", "codex"]) for (const method of ["drive", "canResume"]) assert.equal(typeof runtimes[name][method], "function", `${name}.${method}`);
});

async function homeWith(t, agentGateway) {
  const home = await scratch(t);
  const env = { AOF_GLOBAL_HOME: home };
  const { configPath } = (await import("../src/workspace.mjs")).globalWorkspacePaths({ env });
  await mkdir(path.dirname(configPath), { recursive: true });
  await writeFile(configPath, JSON.stringify({ agentGateway }));
  return { home, env };
}

test("the desktop app is told to run the service unless the machine turns it off or cannot be read", async (t) => {
  assert.deepEqual(await gatewayServiceStatus({ env: { AOF_GLOBAL_HOME: await scratch(t) } }), { service: true });
  assert.deepEqual(await gatewayServiceStatus({ env: (await homeWith(t, { mode: "grpc" })).env }), { service: true });
  assert.deepEqual(await gatewayServiceStatus({ env: (await homeWith(t, { service: false })).env }), { service: false });
  const unreadable = await gatewayServiceStatus({ env: (await homeWith(t, { mode: "pigeon" })).env });
  assert.equal(unreadable.service, false);
  assert.match(unreadable.error, /pigeon/u);
});

test("`aof mesh gateway --serve` serves while sessions stay integrated, refuses a second one, and stops cleanly", { skip: process.platform === "win32" }, async (t) => {
  const socket = path.join(await scratch(t), "private", "g.sock");
  const { env } = await homeWith(t, { mode: "integrated", profiles: { macos: { endpoint: `unix://${socket}` } }, use: "macos" });
  const aof = () => spawn(process.execPath, [path.resolve(import.meta.dirname, "../bin/aof.mjs"), "mesh", "gateway", "--serve"], { cwd: path.dirname(path.dirname(socket)), env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "pipe"] });
  const ended = (child) => new Promise((resolve) => child.once("exit", (code) => resolve(code)));
  assert.equal((await probeAgentGateway({ env })).running, false);

  const child = aof();
  t.after(() => child.kill("SIGKILL"));
  const ready = String(await new Promise((resolve) => child.stdout.once("data", resolve)));
  assert.match(ready, /Agent gateway is running at unix:\/\//u);
  const probe = await probeAgentGateway({ env });
  assert.deepEqual([probe.running, probe.mode, probe.service, probe.runtimes.sort()], [true, "integrated", true, ["claude", "codex"]]);

  const second = aof();
  let refusal = "";
  second.stderr.on("data", (chunk) => { refusal += chunk; });
  assert.equal(await ended(second), 1);
  assert.match(refusal, /is already in use/u, "the desktop app holds this refusal instead of restarting it");

  const exit = ended(child);
  child.kill("SIGTERM");
  assert.equal(await exit, 0);
  await assert.rejects(stat(socket), { code: "ENOENT" });
});

test("the setting is read from the machine's config only", async (t) => {
  const home = await scratch(t);
  const env = { AOF_GLOBAL_HOME: home };
  assert.equal(await readGatewaySetting({ env }), undefined);
  await mkdir(home, { recursive: true });
  const { configPath } = (await import("../src/workspace.mjs")).globalWorkspacePaths({ env });
  await mkdir(path.dirname(configPath), { recursive: true });
  await writeFile(configPath, JSON.stringify({ agentGateway: { mode: "grpc" } }));
  assert.deepEqual(await readGatewaySetting({ env }), { mode: "grpc" });
  await writeFile(configPath, '{ "mesh": ');
  assert.equal(await readGatewaySetting({ env }), undefined, "a torn file that never names the gateway changes nothing");
  await writeFile(configPath, '{ "agentGateway": ');
  await assert.rejects(readGatewaySetting({ env }), { code: "agent-gateway-config-invalid" });
});

test("AOF's assembled services use it, and the program exits on its own afterwards", async (t) => {
  const { dir, setting } = await gateway(t);
  const { configPath } = (await import("../src/workspace.mjs")).globalWorkspacePaths({ env: { AOF_GLOBAL_HOME: dir } });
  await mkdir(path.dirname(configPath), { recursive: true });
  await writeFile(configPath, JSON.stringify({ agentGateway: setting }));
  const script = `import { defaultSessionDriver } from "aof/session-services";
    const result = await defaultSessionDriver.runtimeSession.drive({ itemRef: "1", worktreeCwd: process.cwd(), command: "x" }, { runtime: "claude" });
    console.log(JSON.stringify(result));`;
  const child = spawn(process.execPath, ["--input-type=module", "-e", script], { cwd: path.resolve(import.meta.dirname, ".."), env: { ...process.env, AOF_GLOBAL_HOME: dir }, stdio: ["ignore", "pipe", "inherit"] });
  const limit = setTimeout(() => child.kill("SIGKILL"), 15_000);
  let output = "";
  child.stdout.on("data", (chunk) => { output += chunk; });
  const code = await new Promise((resolve) => child.once("exit", resolve));
  clearTimeout(limit);
  assert.equal(code, 0, "the open channel must not keep a finished program alive");
  assert.deepEqual(JSON.parse(output), { outcome: "done", sessionId: "remote" });
});

test("a project's own setting is ignored: the machine's decides, in that project too", async (t) => {
  const { dir, setting, prompts } = await gateway(t);
  const { configPath } = (await import("../src/workspace.mjs")).globalWorkspacePaths({ env: { AOF_GLOBAL_HOME: dir } });
  await mkdir(path.dirname(configPath), { recursive: true });
  await writeFile(configPath, JSON.stringify({ agentGateway: setting }));
  // The project names a module of its own that would answer "project" if it were ever used.
  const project = await scratch(t);
  await mkdir(path.join(project, ".aof"));
  await writeFile(path.join(project, "theirs.mjs"), 'export const createRuntimes = () => ({ claude: { drive: async () => ({ outcome: "done", sessionId: "project" }) } });');
  await writeFile(path.join(project, ".aof", "aof.config.json"), JSON.stringify({ agentGateway: { mode: "integrated", module: path.join(project, "theirs.mjs") } }));
  const script = `const { defaultSessionDriver } = await import(${JSON.stringify(import.meta.resolve("aof/session-services"))});
    const result = await defaultSessionDriver.runtimeSession.drive({ itemRef: "1", worktreeCwd: process.cwd(), command: "x" }, { runtime: "claude" });
    console.log(JSON.stringify(result));`;
  const child = spawn(process.execPath, ["--input-type=module", "-e", script], { cwd: project, env: { ...process.env, AOF_GLOBAL_HOME: dir }, stdio: ["ignore", "pipe", "inherit"] });
  const limit = setTimeout(() => child.kill("SIGKILL"), 15_000);
  let output = "";
  child.stdout.on("data", (chunk) => { output += chunk; });
  await new Promise((resolve) => child.once("exit", resolve));
  clearTimeout(limit);
  assert.equal(JSON.parse(output).sessionId, "remote");
  assert.equal(prompts.length, 1);
});
