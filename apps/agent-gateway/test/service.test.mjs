import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { chmod, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import net from "node:net";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { createRuntimeSession } from "@aof/agent-gateway/runtime-session";
import { openGateway } from "@aof/agent-gateway-client/client";
import { grpc } from "@aof/agent-gateway-client/contract";
import { createGatewayRuntimes } from "@aof/agent-gateway-client/runtime-adapter";
import { listen } from "../src/listen.mjs";
import { connectionFor, scratch } from "./support.mjs";

const idle = () => ({ claude: { capabilities: { resume: true }, drive: async () => ({ outcome: "done", sessionId: "s1" }) } });
// A session that runs until it is stopped, and records that it was.
const endless = (events) => () => ({ claude: { capabilities: {}, drive: (_brief, options) => new Promise((resolve) => {
  options.signal.addEventListener("abort", () => { events.push("stopped"); resolve({ outcome: "failed", failureReason: "cancelled", sessionId: "s1" }); });
  events.push("started");
  options.onPtyLive(() => {}, () => {});
}) } });
const until = async (check) => { for (const end = Date.now() + 5_000; !check();) { if (Date.now() > end) throw new Error("timed out"); await new Promise((r) => setTimeout(r, 5)); } };
async function start(t, kind, createRuntimes = idle) {
  const connection = await connectionFor(kind, await scratch(t));
  const running = await listen({ ...connection, createRuntimes });
  t.after(() => running.stop({ graceMs: 500 }));
  return { connection, running };
}
const driveOver = (t, connection, diagnostics = []) => {
  const runtimes = createGatewayRuntimes({ connection, reportDegrade: (code, error) => diagnostics.push(`${code}: ${error.message}`) });
  t.after(() => runtimes.close());
  return createRuntimeSession({ adapters: { claude: runtimes.claude } });
};
const posix = { skip: process.platform === "win32" && "POSIX permissions" };

test("the gateway names its contract and runtimes", async (t) => {
  const { connection } = await start(t, "socket");
  const gateway = openGateway(connection);
  t.after(() => gateway.close());
  assert.deepEqual(await gateway.info(), { contract: { major: 1, minor: 0 }, build: "dev", runtimes: { claude: { resume: true } } });
});

test("the socket and its folder admit this user only", posix, async (t) => {
  const { connection } = await start(t, "socket");
  assert.equal((await stat(connection.endpoint.path)).mode & 0o777, 0o600);
  assert.equal((await stat(path.dirname(connection.endpoint.path))).mode & 0o777, 0o700);
});

test("a folder other users can open is refused", posix, async (t) => {
  const connection = await connectionFor("socket", await scratch(t));
  await mkdir(path.dirname(connection.endpoint.path));
  await chmod(path.dirname(connection.endpoint.path), 0o755);
  await assert.rejects(listen({ ...connection, createRuntimes: idle }), { code: "gateway-folder-unsafe" });
});

test("a port admits only the token, which only this user can read and which is gone after a stop", async (t) => {
  const { connection, running } = await start(t, "loopback");
  const token = await readFile(connection.tokenFile, "utf8");
  assert.match(token, /^[0-9a-f]{64}\n$/u);
  if (process.platform !== "win32") assert.equal((await stat(connection.tokenFile)).mode & 0o777, 0o600);
  for (const [name, value] of [["wrong", "0".repeat(64)], ["empty", ""]]) {
    const file = `${connection.tokenFile}-${name}`;
    await writeFile(file, value);
    const gateway = openGateway({ ...connection, tokenFile: file });
    await assert.rejects(gateway.info(), { code: "gateway_unauthenticated" }, name);
    await gateway.close();
  }
  await running.stop();
  await assert.rejects(stat(connection.tokenFile), { code: "ENOENT" });
});

test("a session call without the token starts nothing", async (t) => {
  const events = [];
  const { connection } = await start(t, "loopback", endless(events));
  const { AgentGateway } = await import("@aof/agent-gateway-client/contract");
  const stub = new AgentGateway(`${connection.endpoint.host}:${connection.endpoint.port}`, grpc.credentials.createInsecure());
  t.after(() => stub.close());
  const call = stub.runSession(new grpc.Metadata());
  const error = await new Promise((resolve) => { call.on("error", resolve); call.on("data", () => {}); call.write({ start: { runtime: "claude", cwd: process.cwd() } }); });
  assert.equal(error.code, grpc.status.UNAUTHENTICATED);
  assert.deepEqual(events, []);
});

test("a second gateway is refused and leaves the first one working", async (t) => {
  for (const [kind, code] of [["socket", "gateway-already-running"], ["loopback", "gateway-already-running"]]) {
    const { connection } = await start(t, kind);
    await assert.rejects(listen({ ...connection, createRuntimes: idle }), { code }, kind);
    const gateway = openGateway(connection);
    assert.equal((await gateway.info()).build, "dev", kind);
    await gateway.close();
  }
});

test("a socket left by a crash is replaced, and any other file is left alone", posix, async (t) => {
  const connection = await connectionFor("socket", await scratch(t));
  const file = connection.endpoint.path;
  await mkdir(path.dirname(file), { mode: 0o700 });
  // A killed process leaves its socket file behind, with nothing answering on it.
  const child = spawn(process.execPath, ["-e", `require("node:net").createServer().listen(${JSON.stringify(file)}, () => console.log("up"))`], { stdio: ["ignore", "pipe", "inherit"] });
  await new Promise((resolve) => child.stdout.once("data", resolve));
  child.kill("SIGKILL");
  await new Promise((resolve) => child.once("exit", resolve));
  assert.ok((await stat(file)).isSocket());
  const running = await listen({ ...connection, createRuntimes: idle });
  await running.stop();
  await writeFile(file, "mine");
  await assert.rejects(listen({ ...connection, createRuntimes: idle }), { code: "gateway-socket-occupied" });
  assert.equal(await readFile(file, "utf8"), "mine");
});

test("with no gateway the run fails by name, starts nothing and does not fall back", async (t) => {
  for (const kind of ["socket", "loopback"]) {
    const diagnostics = [];
    const connection = { ...await connectionFor(kind, await scratch(t)), connectTimeoutMs: 300 };
    const result = await driveOver(t, connection, diagnostics).drive({ worktreeCwd: process.cwd(), command: "x" }, { runtime: "claude" });
    assert.deepEqual(result, { outcome: "failed", failureReason: "gateway_unavailable", sessionId: null, processStarted: false }, kind);
    assert.match(diagnostics[0], /agent gateway/u, kind);
  }
});

test("a gateway that goes away mid-session is a runtime that went offline", async (t) => {
  const events = [];
  const { connection, running } = await start(t, "socket", endless(events));
  const pending = driveOver(t, connection).drive({ worktreeCwd: process.cwd(), command: "x" }, { runtime: "claude" });
  await until(() => events.includes("started"));
  running.gateway.server.forceShutdown();
  const result = await pending;
  assert.deepEqual([result.outcome, result.failureReason, result.processStarted], ["failed", "runtime_offline", true]);
  await until(() => events.includes("stopped"));
});

test("a client that goes away stops its session", async (t) => {
  const events = [];
  const { connection, running } = await start(t, "socket", endless(events));
  const gateway = openGateway(connection);
  const call = await gateway.session();
  call.on("error", () => {});
  call.on("data", () => {});
  call.write({ start: { runtime: "claude", cwd: process.cwd() } });
  await until(() => events.includes("started"));
  call.cancel();
  await until(() => events.includes("stopped"));
  await until(() => running.gateway.sessions === 0);
  await gateway.close();
});

test("stopping the gateway stops every session first", async (t) => {
  const events = [];
  const { connection, running } = await start(t, "socket", endless(events));
  const session = driveOver(t, connection);
  const runs = [1, 2].map(() => session.drive({ worktreeCwd: process.cwd(), command: "x" }, { runtime: "claude" }));
  await until(() => events.length === 2);
  assert.deepEqual(await running.stop(), { left: 0 });
  assert.deepEqual(events.filter((event) => event === "stopped").length, 2);
  assert.deepEqual((await Promise.all(runs)).map((run) => run.outcome), ["failed", "failed"]);
});

test("a request the gateway cannot serve is refused by name before anything runs", async (t) => {
  const events = [];
  const { connection } = await start(t, "socket", endless(events));
  const session = driveOver(t, connection);
  const missing = await session.drive({ worktreeCwd: "/no/such/folder", command: "x" }, { runtime: "claude" });
  assert.deepEqual([missing.failureReason, missing.processStarted], ["invalid_worktree", false]);
  const option = await session.drive({ worktreeCwd: process.cwd(), command: "x" }, { runtime: "claude", unattended: { program: "aof" } });
  assert.deepEqual([option.failureReason, option.processStarted], ["gateway_unsupported_option", false]);
  assert.deepEqual(events, []);
});
