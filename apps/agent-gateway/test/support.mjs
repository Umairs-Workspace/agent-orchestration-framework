import { mkdtemp, rm } from "node:fs/promises";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { createRuntimeSession } from "@aof/agent-gateway/runtime-session";
import { resolveConnection } from "@aof/agent-gateway-client/connection";
import { createGatewayRuntimes } from "@aof/agent-gateway-client/runtime-adapter";
import { listen } from "../src/listen.mjs";

export async function scratch(t) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "agw-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

const freePort = () => new Promise((resolve) => {
  const server = net.createServer().listen(0, "127.0.0.1", () => { const { port } = server.address(); server.close(() => resolve(port)); });
});

export async function connectionFor(kind, dir) {
  const profile = kind === "socket"
    ? { macos: { endpoint: `unix://${path.join(dir, "private", "g.sock")}` } }
    : { windows: { endpoint: `http://127.0.0.1:${await freePort()}`, tokenFile: path.join(dir, "private", "token") } };
  return resolveConnection({ mode: "grpc", use: Object.keys(profile)[0], profiles: profile });
}

// The three ways to reach the same adapters. `runtimes` builds them with the diagnostics they are given.
export const ROUTES = ["integrated", "socket", "loopback"];
export async function openRoute(t, route, createRuntimes) {
  const diagnostics = [], logs = [];
  const reportDegrade = (code, error, context) => diagnostics.push({ code, message: error.message, ...(context === undefined ? {} : { context }) });
  if (route === "integrated") return { session: createRuntimeSession({ adapters: createRuntimes({ reportDegrade }) }), diagnostics, logs };
  const connection = await connectionFor(route, await scratch(t));
  const running = await listen({ ...connection, createRuntimes, log: (entry) => logs.push(entry) });
  const { claude, codex, close } = createGatewayRuntimes({ connection, reportDegrade });
  t.after(async () => { await close(); await running.stop({ graceMs: 1_000 }); });
  return { session: createRuntimeSession({ adapters: { claude, codex } }), diagnostics, logs, running, connection };
}
