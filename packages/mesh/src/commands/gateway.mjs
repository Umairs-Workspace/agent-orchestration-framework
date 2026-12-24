import { MESH_WORKSPACE_FLAG, guardMeshPositionals } from "./face-shared.mjs";

// The desktop app gives a child five seconds between asking it to stop and ending it. The service's
// own sessions have to be gone inside that.
const STOP_GRACE_MS = 4_000;

// Core supplies configured services; constructing command definitions performs no I/O.
export function createMeshGatewayCommands({ probeAgentGateway, startAgentGateway, createMeshLogSink, readBuildInfo, buildInfoString }) {
// `aof mesh gateway --serve` — the agent gateway service in the foreground: it starts and drives claude
// and codex for programs on this machine. The desktop app runs it beside `mesh ui` on every node.
async function runMeshGatewayService() {
  const logSink = createMeshLogSink("mesh-gateway", { env: process.env });
  const build = buildInfoString(readBuildInfo());
  const running = await startAgentGateway({
    build,
    log: ({ level, code, label, message }) => {
      console.error(`[gateway ${new Date().toISOString()}] ${code}${label ? ` (${label})` : ""}: ${message}`);
      logSink.write({ level, code, message, label });
    },
  });
  console.log(`Agent gateway is running at ${running.endpoint}.`);
  console.log(`Build: ${build}`);
  console.log(`Log: ${logSink.path}`);
  console.log("Press Ctrl+C to stop it and every session it started.");
  logSink.write({ level: "info", code: "daemon-started", message: `mesh gateway running at ${running.endpoint} (build ${build})` });
  await new Promise((resolve) => {
    for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.once(signal, resolve);
  });
  const { left } = await running.stop({ graceMs: STOP_GRACE_MS });
  if (left > 0) {
    logSink.write({ level: "warn", code: "gateway-sessions-left", message: `${left} session(s) did not confirm that they ended` });
    console.error(`${left} session(s) did not confirm that they ended.`);
  }
  // The server is closed. Leaving here keeps an unconfirmed session's handles from holding the process.
  process.exit(left > 0 ? 1 : 0);
}

const meshGatewayCommand = {
  id: "mesh:gateway",
  input: { type: "object", properties: {}, additionalProperties: false },

  // The probe: where the service listens, whether it answers, and where this machine's sessions run.
  async run() {
    return await probeAgentGateway();
  },

  cli: {
    route: ["mesh", "gateway"],
    spec: {
      usage: "aof mesh gateway [--serve] [--workspace <path|id>] [--json]",
      flags: {
        serve: { type: "boolean", description: "run the agent gateway service in the foreground" },
        ...MESH_WORKSPACE_FLAG,
      },
    },
    argv: (positionals) => {
      guardMeshPositionals("gateway", positionals);
      return {};
    },
    launch: (options) => (options.serve === true ? () => runMeshGatewayService() : null),
    render(result) {
      const service = result.running ? `running at ${result.endpoint} (build ${result.build})`
        : `not running at ${result.endpoint} (${result.reason})${result.service ? "" : "; turned off for the desktop app"}`;
      const sessions = result.mode === "grpc" ? "in the service" : result.module ? `in aof, through ${result.module}` : "in aof";
      return `Agent gateway ${service}\nThis machine's sessions run ${sessions} (mode: ${result.mode})`;
    },
    json: (result) => result,
  },
};

return { meshGatewayCommand };
}
