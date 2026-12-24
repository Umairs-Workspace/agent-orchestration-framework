// One-shot model calls share directory isolation, deadlines, process cleanup and stdin transport.
// The memory pick (201), refinement advisor (220, 221) and evaluator (234) share a single launch.
//
// The caller hands over an executable, a model, an instruction, the text for stdin and a time
// limit. This module builds the launch, starts the child in a fresh empty directory under the OS
// temp directory, writes stdin, reads the one JSON document `--output-format json` prints, ends the
// child at the limit, and answers what happened. It knows nothing of memory: the recall pick is its
// first caller (core composes it), and the request and the reading of the answer are that caller's.
//
// - `modelAskArgs` is the ONE builder of the launch argv (FF-20103): print mode, JSON output, no
//   tools, no MCP servers, no slash commands, no session saved, no permission prompt. It never
//   passes `--bare`, which refuses the subscription sign-in, and never a permission bypass.
// - The instruction goes in on STDIN, ahead of the question, and the launch carries no
//   system-prompt flag of either form: aof never replaces a `claude` system prompt (70/FF-7004),
//   and the append form belongs to the loop's one launch seam (70/FF-7005).
// - `modelAskEnvironment` is the child's environment: the caller's, minus the keys that would
//   attach the child to the session that spawned it, plus the one that turns its auto-memory off.
// - The working directory is never the caller's. A `claude` started inside a project fires that
//   project's hooks, reads its CLAUDE.md, and leaves a transcript `aof work observe` would count as
//   an agent session.
//
// This is a different subject from `conversation-session.mjs`, which holds a long-lived
// stream-json session with tools. The two share only the session-attachment predicate.
import { execFile, spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { codexExecutables } from "./codex-executable.mjs";
import { codexProcessEnvironment } from "./codex-process-environment.mjs";
import { isSessionAttachmentKey } from "./session-attachment.mjs";

// What an ask can come to. `answered` carries `text`; `failed` carries a `reason`.
export const MODEL_ASK = Object.freeze({ answered: "answered", timeout: "timeout", failed: "failed", unreadable: "unreadable" });

const nonBlank = (value) => typeof value === "string" && value.trim() !== "";

// modelAskArgs({ model, effort, schema }) -> the argv after the executable. Neither the instruction
// nor the question is ever here: both go in on stdin, so neither can be read from a process listing.
// The advisor adds its effort and the JSON schema its answer must satisfy (221/ADR-001).
export function modelAskArgs({ model, effort, schema } = {}) {
  const args = ["-p", "--output-format", "json", "--tools", "", "--no-session-persistence", "--strict-mcp-config", "--disable-slash-commands", "--permission-prompts", "none"];
  if (nonBlank(model)) args.push("--model", model);
  if (nonBlank(effort)) args.push("--effort", effort);
  if (schema !== undefined) args.push("--json-schema", JSON.stringify(schema));
  return args;
}

// What the child reads on stdin: the instruction, a blank line, then the question.
export function modelAskInput({ instruction, input = "" } = {}) {
  return nonBlank(instruction) ? `${instruction}\n\n${input}` : input;
}

// What the launch sets for itself, after the scrub. Auto-memory is off because a `claude` with it
// on creates `~/.claude/projects/<working directory>/memory` as it starts, and every ask has a
// working directory of its own: measured 2026-11-17 on 2.1.326, one empty directory per ask
// without this key and none with it.
const OWN_ENVIRONMENT = Object.freeze({ CLAUDE_CODE_DISABLE_AUTO_MEMORY: "1" });

// The child's environment: the caller's minus the session-attachment keys, then the launch's own.
export function modelAskEnvironment(env = process.env) {
  return { ...Object.fromEntries(Object.entries(env).filter(([key]) => !isSessionAttachmentKey(key))), ...OWN_ENVIRONMENT };
}

// readModelAnswer(stdout) -> what the one JSON document says. A result marked as an error is a
// failure; anything that is not the document, or holds no text, is unreadable.
function readClaudeResult(stdout, decode) {
  let message;
  try {
    message = JSON.parse(String(stdout ?? "").trim());
  } catch {
    return { outcome: MODEL_ASK.unreadable };
  }
  // A later claude may print the turn's messages as an array; the result is the last of its kind.
  if (Array.isArray(message)) message = message.findLast((entry) => entry?.type === "result");
  if (message === null || typeof message !== "object") return { outcome: MODEL_ASK.unreadable };
  if (message.is_error === true || (typeof message.subtype === "string" && message.subtype !== "success")) {
    return { outcome: MODEL_ASK.failed, reason: typeof message.result === "string" ? message.result : `the result is marked ${message.subtype ?? "an error"}` };
  }
  if (typeof message.result !== "string") return { outcome: MODEL_ASK.unreadable };
  return decode(message);
}

export function readModelAnswer(stdout) {
  return readClaudeResult(stdout, message => ({ outcome: MODEL_ASK.answered, text: message.result }));
}

// End the child and everything it started: `taskkill /T` on Windows, the process group elsewhere
// (the child is spawned detached, so it leads one). A child left running holds a subscription slot.
async function terminateTree(child) {
  if (child.exitCode !== null && child.exitCode !== undefined) return;
  const pid = Number.isSafeInteger(child.pid) && child.pid > 0 ? child.pid : null;
  if (process.platform === "win32" && pid !== null) {
    await new Promise((resolve) => execFile("taskkill.exe", ["/PID", String(pid), "/T", "/F"], { timeout: 2000, windowsHide: true }, (error) => { if (error) child.kill("SIGKILL"); resolve(); }));
  } else if (pid !== null) {
    try { process.kill(-pid, "SIGKILL"); } catch { child.kill("SIGKILL"); }
  } else child.kill("SIGKILL");
}

// askModel({ executable, model, instruction, input, timeoutMs, env }) -> one of
//   { outcome: "answered", text }   the model's answer
//   { outcome: "timeout" }          no answer inside `timeoutMs`; the child was ended
//   { outcome: "failed", reason }   it could not start, exited non-zero, was ended by a signal, or
//                                   reported an error
//   { outcome: "unreadable" }       it exited 0 and printed no result document
// `executable` is `{ command, args }`: the program and any argv before the launch flags. It never
// throws: a caller's fallback is the answer to every one of these.
export async function askModel({ executable, model, instruction, input = "", timeoutMs, env = process.env, reportDegrade = () => {} } = {}) {
  if (!nonBlank(executable?.command)) return { outcome: MODEL_ASK.failed, reason: "no executable to launch" };
  return isolatedAsk(timeoutMs, reportDegrade, cwd => launch({ executable, args: modelAskArgs({ model }), input: modelAskInput({ instruction, input }), timeoutMs, cwd, env: modelAskEnvironment(env) }));
}

async function isolatedAsk(timeoutMs, reportDegrade, run) {
  // A missing limit would be a timer of zero: an ask that times out before it is asked.
  if (!(Number.isFinite(timeoutMs) && timeoutMs > 0)) return { outcome: MODEL_ASK.failed, reason: "no time limit" };
  let cwd;
  try {
    cwd = await mkdtemp(path.join(os.tmpdir(), "aof-model-ask-"));
  } catch (error) {
    return { outcome: MODEL_ASK.failed, reason: `no working directory: ${error.message}` };
  }
  try {
    return await run(cwd);
  } finally {
    try { await rm(cwd, { recursive: true, force: true }); } catch (error) { reportDegrade("model-ask", error); }
  }
}

const adviceKinds = ["supported", "check", "operator"];
const adviceSchema = {
  type: "object", additionalProperties: false, required: ["kind", "advice"],
  properties: { kind: { type: "string", enum: adviceKinds }, advice: { type: "string" } },
};

function adviceFrom(answer) {
  if (adviceKinds.includes(answer?.kind) && nonBlank(answer.advice)) return { outcome: MODEL_ASK.answered, kind: answer.kind, advice: answer.advice };
  return { outcome: MODEL_ASK.unreadable };
}

// Claude prints its answer's summary in `result` and the schema-checked object in `structured_output`.
// The advisor reads only the object: a summary alone is not an answer.
export function readClaudeAdvice(stdout) {
  return readClaudeResult(stdout, message => adviceFrom(message.structured_output));
}

const advisorInstructions = `Advise the parent on one autonomous decision using only its supplied evidence.
Choose supported when a cited source settles the question, check for a specific fact the parent should verify,
or operator for the smallest unresolved operator-owned question. Explain your reasoning and cite the supplied
evidence when applicable. Return the schema answer directly. Do not use tools, execute work or grant approval.`;

// The child of an advisor consults nothing and answers as nobody's session: the parent's identity is
// removed and the guard `aof work advise` honours is set. Claude's own advisor tool is switched off.
export function advisorEnvironment(env = process.env) {
  const { CODEX_THREAD_ID, CODEX_SESSION_ID, ...kept } = env;
  return { ...kept, AOF_ADVISOR_ACTIVE: "1" };
}

// Structured calls share the provider restrictions and caps. Their callers own the schema
// and must check the reply locally before acting on it.
const codexDisabled = ["shell_tool", "unified_exec", "multi_agent", "multi_agent_v2", "apps", "plugins", "hooks", "image_generation"];
const evaluationDisabled = ["browser_use", "computer_use", "view_image", "goals", "memories", "sleep_tool", "code_mode", "skill_mcp_dependency_install"];

async function structuredAsk({ runtime, executable, model, effort, instruction, input, schema, env = process.env, timeoutMs, evaluation = false, decode }) {
  return isolatedAsk(timeoutMs, () => {}, async cwd => {
    const request = { cwd, timeoutMs, input: modelAskInput({ instruction, input }), maxOutputBytes: 65536 };
    if (runtime === "claude") {
      if (!nonBlank(executable?.command)) return { outcome: MODEL_ASK.failed };
      const args = modelAskArgs({ model, effort, schema });
      // Empty tools and strict MCP alone do not turn off user hooks, plugins or instructions.
      if (evaluation) args.push("--safe-mode", "--restricted");
      return launch({ ...request, executable, args,
        env: { ...advisorEnvironment(modelAskEnvironment(env)), CLAUDE_CODE_DISABLE_ADVISOR_TOOL: "1" },
        readAnswer: stdout => readClaudeResult(stdout, message => decode(message.structured_output)) });
    }
    if (runtime !== "codex") return { outcome: MODEL_ASK.failed };
    const command = executable === undefined ? { command: (await codexExecutables({ env }).next()).value } : executable;
    if (!nonBlank(command?.command)) return { outcome: MODEL_ASK.failed };
    const schemaPath = path.join(cwd, evaluation ? "evaluation.json" : "advice.json");
    await writeFile(schemaPath, JSON.stringify(schema));
    const disabled = evaluation ? [...codexDisabled, ...evaluationDisabled] : codexDisabled;
    const args = ["exec", "--ephemeral", "--skip-git-repo-check", "--ignore-user-config",
      "--sandbox", "read-only", "-c", 'approval_policy="never"', "-c", 'web_search="disabled"',
      ...disabled.flatMap(feature => ["--disable", feature])];
    if (evaluation) args.push("-c", "mcp_servers={}", "-c", "project_doc_max_bytes=0");
    if (nonBlank(model)) args.push("--model", model);
    if (nonBlank(effort)) args.push("-c", `model_reasoning_effort=${JSON.stringify(effort)}`);
    args.push("--output-schema", schemaPath, "-");
    const childEnv = advisorEnvironment(codexProcessEnvironment(evaluation ? modelAskEnvironment(env) : env));
    return launch({ ...request, executable: command, args, env: childEnv, readAnswer: stdout => {
      try { return decode(JSON.parse(stdout)); } catch { return { outcome: MODEL_ASK.unreadable }; }
    } });
  }).catch(() => ({ outcome: MODEL_ASK.failed }));
}

// Native diagnostics can contain the prompt. Keep them out of both public envelopes.
async function askAdvisor(runtime, { model, effort, input, timeoutMs = 60_000, env, executable }) {
  const started = Date.now();
  const { reason, ...result } = await structuredAsk({ runtime, model, effort, input, timeoutMs, env, executable,
    instruction: advisorInstructions, schema: adviceSchema, decode: adviceFrom });
  return { ...result, runtime, model, effort, elapsedMs: Date.now() - started };
}

export async function askCodexAdvisor(options) {
  return askAdvisor("codex", options);
}

export async function askClaudeAdvisor(options) {
  return askAdvisor("claude", options);
}

function evaluationFrom(answer) {
  return answer && typeof answer === "object" && !Array.isArray(answer)
    ? { outcome: MODEL_ASK.answered, answer } : { outcome: MODEL_ASK.unreadable };
}

export async function askEvaluator({ runtime, executable, input, instruction, schema, env, timeoutMs = 90_000 } = {}) {
  const started = Date.now();
  const { reason, ...result } = nonBlank(input) && nonBlank(instruction) && schema?.type === "object"
    ? await structuredAsk({ runtime, executable, input, instruction, schema, env, timeoutMs, evaluation: true, decode: evaluationFrom })
    : { outcome: MODEL_ASK.failed };
  return { ...result, elapsedMs: Date.now() - started };
}

function launch({ executable, args, input, timeoutMs, cwd, env, readAnswer = readModelAnswer, maxOutputBytes = Infinity }) {
  return new Promise((resolve) => {
    let settled = false;
    let timer = null;
    const settle = (outcome) => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      resolve(outcome);
    };
    let child;
    try {
      child = spawn(executable.command, [...(executable.args ?? []), ...args], { cwd, env, stdio: ["pipe", "pipe", "pipe"], windowsHide: true, detached: process.platform !== "win32", shell: false });
    } catch (error) {
      settle({ outcome: MODEL_ASK.failed, reason: error.message });
      return;
    }
    let stdout = "";
    let stderr = "";
    child.stdout?.setEncoding("utf8");
    let bytes = 0;
    child.stdout?.on("data", (chunk) => {
      if (settled) return;
      bytes += Buffer.byteLength(chunk);
      if (bytes > maxOutputBytes) {
        settle({ outcome: MODEL_ASK.unreadable });
        void terminateTree(child);
      } else stdout += chunk;
    });
    child.stderr?.setEncoding("utf8");
    child.stderr?.on("data", (chunk) => { if (stderr.length < 2000) stderr += chunk; });
    // A child that could not start, or that exits before it reads, breaks the pipe. Its `error`
    // or `close` event is what settles the ask; the pipe's own error only has to be heard.
    child.stdin?.on("error", (error) => { if (!stderr) stderr = error.message; });
    child.on("error", (error) => settle({ outcome: MODEL_ASK.failed, reason: error.message }));
    // `close`, not `exit`: the last of stdout is read before the answer is.
    child.on("close", (code, signal) => {
      if (signal) settle({ outcome: MODEL_ASK.failed, reason: `ended by ${signal}` });
      else if (code !== 0) settle({ outcome: MODEL_ASK.failed, reason: stderr.trim().split("\n")[0] || `exit code ${code}` });
      else settle(readAnswer(stdout));
    });
    // The limit ends the child, not only the wait. The outcome is settled first, so the `close`
    // the kill causes is not read as a failure.
    timer = setTimeout(() => {
      settle({ outcome: MODEL_ASK.timeout });
      void terminateTree(child);
    }, timeoutMs);
    child.stdin?.end(input);
  });
}
