import { readFile } from "node:fs/promises";
import { AgentGateway, CHANNEL_OPTIONS, CONTRACT, decodeJson, grpc } from "./contract.mjs";
import { describeEndpoint } from "./connection.mjs";

function failure(code, message, cause) {
  return Object.assign(new Error(message, cause == null ? {} : { cause }), { code });
}

// openGateway(connection) → a client over one channel. It connects on first use, checks the contract
// version once, and never falls back: a caller that asked for the gateway gets it or a coded error.
export function openGateway(connection) {
  const { endpoint, tokenFile, connectTimeoutMs } = connection;
  const where = describeEndpoint(endpoint);
  let opening = null;

  async function open() {
    const metadata = new grpc.Metadata();
    if (tokenFile != null) {
      let token;
      try {
        token = (await readFile(tokenFile, "utf8")).trim();
      } catch (error) {
        throw failure("gateway_unavailable", `The agent gateway's token file ${tokenFile} cannot be read. The gateway writes it when it starts; is it running?`, error);
      }
      metadata.set("authorization", `Bearer ${token}`);
    }
    const target = endpoint.kind === "unix" ? `unix:${endpoint.path}` : `${endpoint.host}:${endpoint.port}`;
    // A socket path has no host name, so the default authority would be the encoded path.
    const stub = new AgentGateway(target, grpc.credentials.createInsecure(), { ...CHANNEL_OPTIONS, "grpc.default_authority": "localhost", "grpc.enable_http_proxy": 0 });
    try {
      await new Promise((resolve, reject) => stub.waitForReady(Date.now() + connectTimeoutMs, (error) => error ? reject(error) : resolve()));
    } catch (error) {
      stub.close();
      throw failure("gateway_unavailable", `The agent gateway is not answering at ${where}. Start the AOF desktop app, or run: aof mesh gateway --serve`, error);
    }
    const call = (method, request, timeoutMs = 60_000) => new Promise((resolve, reject) => {
      stub[method](request, metadata, { deadline: Date.now() + timeoutMs }, (error, response) => error ? reject(refusal(error, where)) : resolve(response));
    });
    try {
      const info = await call("getInfo", {}, connectTimeoutMs);
      if (info.contractMajor !== CONTRACT.major) {
        throw failure("gateway_incompatible", `The agent gateway at ${where} speaks contract ${info.contractMajor}.${info.contractMinor}; this program needs ${CONTRACT.major}.x`);
      }
      return { stub, metadata, call, info };
    } catch (error) {
      stub.close();
      throw error;
    }
  }

  // One connection for the client's life. A failed attempt is not kept, so the next use tries again.
  const connected = () => opening ??= open().catch((error) => { opening = null; throw error; });

  return Object.freeze({
    endpoint: where,
    async info() {
      const { info } = await connected();
      return { contract: { major: info.contractMajor, minor: info.contractMinor }, build: info.build,
        runtimes: Object.fromEntries(info.runtimes.map((entry) => [entry.runtime, decodeJson(entry.capabilitiesJson)])) };
    },
    async inspectRuntime(request) {
      const { call } = await connected();
      return decodeJson((await call("inspectRuntime", request)).capabilitiesJson);
    },
    async canResume(request) {
      const { call } = await connected();
      return (await call("canResume", request)).resumable;
    },
    // The raw session stream. `runtime-adapter.mjs` is the caller-facing form.
    async session() {
      const { stub, metadata } = await connected();
      return stub.runSession(metadata);
    },
    async close() {
      const current = opening;
      opening = null;
      (await current?.catch(() => null))?.stub.close();
    },
  });
}

// A gateway's own refusal keeps its code (the `gateway-code` trailer); anything else is the transport's.
export function refusal(error, where) {
  const named = error?.metadata?.get?.("gateway-code")?.[0];
  if (named) return failure(String(named), error.details || String(named), error);
  if (error?.code === grpc.status.UNAUTHENTICATED) return failure("gateway_unauthenticated", `The agent gateway at ${where} refused this program's token`, error);
  return failure("gateway_lost", `The connection to the agent gateway at ${where} failed: ${error?.details || error?.message || error}`, error);
}
