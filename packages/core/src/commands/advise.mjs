import path from "node:path";
import { commandError } from "@aof/contracts/error";
import { refinementAdvisor } from "@aof/execution/runtime-selection";

const limit = 32 * 1024;
const invalid = message => commandError(message, "invalid-input", 400);

// Stand-ins for the two CLIs, named by an environment key like the recall pick's (201/ADR-004).
const STAND_IN = Object.freeze({ claude: "AOF_ADVISOR_CLAUDE_EXECUTABLE", codex: "AOF_ADVISOR_CODEX_EXECUTABLE" });
const SHELL_SHIM = /\.(?:cmd|bat)$/iu;

// The parent is the runtime whose session markers are present. An advisor child, an unrecognised
// shell, and a shell carrying both runtimes' markers (so naming neither) cannot consult.
function parentRuntime(env) {
  if (env.AOF_ADVISOR_ACTIVE) return null;
  const codex = Boolean(env.CODEX_THREAD_ID);
  const claude = Boolean(env.CLAUDECODE || env.CLAUDE_CODE_ENTRYPOINT);
  return codex === claude ? null : codex ? "codex" : "claude";
}

// Claude parent + Claude advisor is the session's own advisor tool: no child is started.
const routeOf = (parent, advisor) => parent === "claude" && advisor.runtime === "claude" ? "native" : "one-shot";

async function executableFor(runtime, env, allowStandIn = true) {
  const standIn = allowStandIn && env[STAND_IN[runtime]];
  if (standIn) return /\.m?js$/u.test(standIn) ? { command: process.execPath, args: [path.resolve(standIn)] } : { command: standIn, args: [] };
  if (runtime === "codex") return undefined; // askCodexAdvisor discovers its own executable
  const { createTerminalProviders } = await import("@aof/agent-gateway/providers");
  const bin = createTerminalProviders({ reportDegrade: () => {} }).resolveProvider("claude").resolveBinaryPath(env);
  return bin && !SHELL_SHIM.test(bin) ? { command: bin, args: [] } : null;
}

// A retrospective always needs an independent process, even on the same runtime.
// Only provider discovery is shared with the interactive advisor.
export async function evaluateRetrospective(request) {
  const { askEvaluator } = await import("@aof/agent-gateway/model-ask");
  const executable = await executableFor(request.runtime, request.env, false);
  return askEvaluator({ ...request, executable });
}

async function readBrief(stream) {
  if (stream.isTTY) return "";
  const chunks = [];
  let size = 0;
  for await (const chunk of stream) {
    size += Buffer.byteLength(chunk);
    if (size > limit) throw invalid("The advisor brief exceeds 32 KiB.");
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks).toString("utf8");
}

export const workAdviseCommand = {
  id: "work:advise",
  input: {
    type: "object", properties: { brief: { type: "string" }, show: { type: "boolean" }, stdin: { type: "boolean" } }, additionalProperties: false,
  },
  async run(input, ctx) {
    const env = ctx.env ?? process.env;
    const parent = parentRuntime(env);
    if (!parent) return { outcome: "ignored" };
    const advisor = refinementAdvisor(ctx.workspace.config);
    if (!advisor) return { outcome: "disabled" };
    const route = routeOf(parent, advisor);
    if (input.show) return { outcome: "configured", route, ...advisor };
    // Native advice takes no brief: the parent puts its question to the tool in its own session.
    if (route === "native") return { outcome: "native", ...advisor };
    // The brief is read here, once the route is known, so discovery and native advice never wait on stdin.
    const brief = input.brief ?? (input.stdin ? await readBrief(ctx.stdin ?? process.stdin) : "");
    if (!brief.trim() || Buffer.byteLength(brief) > limit) {
      throw invalid("Supply the question, competing readings and evidence on stdin (up to 32 KiB).");
    }
    const { askClaudeAdvisor, askCodexAdvisor } = await import("@aof/agent-gateway/model-ask");
    const executable = await executableFor(advisor.runtime, env);
    return (advisor.runtime === "claude" ? askClaudeAdvisor : askCodexAdvisor)({ ...advisor, input: brief, env, executable });
  },
  cli: {
    route: ["work", "advise"],
    spec: {
      usage: "aof work advise [--show] [--json]",
      flags: { show: { type: "boolean", description: "show advisor availability in this session without consulting" } },
    },
    async argv(positionals, options) {
      if (positionals.length) throw invalid("Pipe the advisor brief on stdin.");
      if (options.show || !parentRuntime(process.env)) return { show: true };
      return { stdin: true };
    },
    json: result => result,
    render: result => result.outcome === "native"
      ? `Ask this session's native advisor tool (${result.model}, effort ${result.effort}); aof starts no process. If no such tool is visible, decide locally.`
      : result.advice ?? [result.outcome, result.runtime, result.model, result.effort].filter(Boolean).join(" "),
  },
};
