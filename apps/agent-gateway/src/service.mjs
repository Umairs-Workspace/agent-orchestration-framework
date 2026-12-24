import { timingSafeEqual, createHash } from "node:crypto";
import { AgentGateway, CHANNEL_OPTIONS, CONTRACT, decodeJson, encodeJson, grpc } from "@aof/agent-gateway-client/contract";
import { createSessionRuntimes } from "./runtimes.mjs";
import { openSession } from "./session.mjs";

const digest = (value) => createHash("sha256").update(value).digest();

function statusError(error) {
  const { code } = error ?? {};
  const metadata = new grpc.Metadata();
  metadata.set("gateway-code", typeof code === "string" && /^[\w-]+$/u.test(code) ? code : "agent_error");
  return { code: grpc.status.FAILED_PRECONDITION, details: String(error?.message ?? error), metadata };
}

// createGatewayService({ token }) → the gRPC server, unbound. `token` null means the endpoint itself
// admits only this user (a socket in a private folder); otherwise every call must carry it.
export function createGatewayService({ token = null, build = "dev", createRuntimes = createSessionRuntimes, log = () => {} } = {}) {
  const sessions = new Set();
  let stopping = false;
  const expected = token == null ? null : digest(`Bearer ${token}`);
  const admitted = (call) => expected == null || timingSafeEqual(expected, digest(String(call.metadata.get("authorization")[0] ?? "")));
  const denied = () => ({ code: grpc.status.UNAUTHENTICATED, details: "a valid token is required" });

  const unary = (work) => async (call, callback) => {
    if (!admitted(call)) return callback(denied());
    try { callback(null, await work(call.request)); } catch (error) { callback(statusError(error)); }
  };
  const reportDegrade = (code, error) => log({ level: "warn", code, label: "", message: String(error?.message ?? error) });
  const runtimeFor = (name) => {
    const runtimes = createRuntimes({ reportDegrade });
    if (!Object.hasOwn(runtimes, name)) throw Object.assign(new Error(`This gateway cannot start "${name}"`), { code: "unsupported_runtime" });
    return runtimes[name];
  };

  const server = new grpc.Server(CHANNEL_OPTIONS);
  server.addService(AgentGateway.service, {
    getInfo: unary(() => ({ contractMajor: CONTRACT.major, contractMinor: CONTRACT.minor, build,
      runtimes: Object.entries(createRuntimes({ reportDegrade })).map(([runtime, adapter]) => ({ runtime, capabilitiesJson: encodeJson(adapter.capabilities ?? {}) })) })),
    inspectRuntime: unary(async ({ runtime, cwd, env, runtimeOptionsJson }) => {
      const adapter = runtimeFor(runtime);
      const value = adapter.inspectCapabilities ? await adapter.inspectCapabilities({ ...decodeJson(runtimeOptionsJson), cwd, env }) : adapter.capabilities;
      return { capabilitiesJson: encodeJson(value) };
    }),
    canResume: unary(async ({ runtime, sessionId, cwd, env, runtimeOptionsJson }) => ({
      resumable: await runtimeFor(runtime).canResume(sessionId, { ...decodeJson(runtimeOptionsJson), cwd, env }) === true,
    })),
    runSession(call) {
      const fail = (error) => call.emit("error", statusError(error));
      if (!admitted(call)) return call.emit("error", denied());
      if (stopping) return fail(Object.assign(new Error("the gateway is stopping"), { code: "gateway_unavailable" }));
      const session = openSession(call, { createRuntimes, log, fail });
      sessions.add(session);
      session.done.then(() => sessions.delete(session));
    },
  });

  return {
    server,
    get sessions() { return sessions.size; },
    // Stops every session and waits for each to end before the server goes, so no agent is left behind.
    async stop({ graceMs = 10_000 } = {}) {
      stopping = true;
      const running = [...sessions];
      for (const session of running) session.stop();
      let timer;
      await Promise.race([Promise.all(running.map((session) => session.done)), new Promise((resolve) => { timer = setTimeout(resolve, graceMs); })]);
      clearTimeout(timer);
      const left = sessions.size;
      server.forceShutdown();
      return { left };
    },
  };
}
