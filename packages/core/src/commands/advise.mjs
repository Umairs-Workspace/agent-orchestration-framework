import { commandError } from "@aof/contracts/error";
import { refinementAdvisor } from "@aof/execution/runtime-selection";

const limit = 32 * 1024;
const invalid = message => commandError(message, "invalid-input", 400);

function isAdvisorCaller(env) {
  return Boolean(env.CODEX_THREAD_ID) && !env.CLAUDECODE && !env.CLAUDE_CODE_ENTRYPOINT && !env.AOF_ADVISOR_ACTIVE;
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
    type: "object", properties: { brief: { type: "string" }, show: { type: "boolean" } }, additionalProperties: false,
  },
  async run(input, ctx) {
    const env = ctx.env ?? process.env;
    if (!isAdvisorCaller(env)) return { outcome: "ignored" };
    const advisor = refinementAdvisor(ctx.workspace.config);
    if (!advisor) return { outcome: "disabled" };
    if (input.show) return { outcome: "configured", ...advisor };
    if (!input.brief?.trim() || Buffer.byteLength(input.brief) > limit) {
      throw invalid("Supply the question, competing readings and evidence on stdin (up to 32 KiB).");
    }
    const { askCodexAdvisor } = await import("@aof/execution/model-ask");
    return askCodexAdvisor({ ...advisor, input: input.brief, env });
  },
  cli: {
    route: ["work", "advise"],
    spec: {
      usage: "aof work advise [--show] [--json]",
      flags: { show: { type: "boolean", description: "show advisor availability in this session without consulting" } },
    },
    async argv(positionals, options) {
      if (positionals.length) throw invalid("Pipe the advisor brief on stdin.");
      if (options.show || !isAdvisorCaller(process.env)) return { show: true };
      return { brief: await readBrief(process.stdin) };
    },
    json: result => result,
    render: result => result.advice ?? [result.outcome, result.model, result.effort].filter(Boolean).join(" "),
  },
};
