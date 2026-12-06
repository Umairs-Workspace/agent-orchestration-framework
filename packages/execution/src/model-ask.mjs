// One-shot model calls share directory isolation, deadlines, process cleanup and stdin transport.
// The Claude memory pick (201) and the refinement advisor (220, 221) own their respective arguments and response formats.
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
import { isSessionAttachmentKey } from "./session-model.mjs";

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
export function readModelAnswer(stdout) {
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
  return { outcome: MODEL_ASK.answered, text: message.result };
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

function readAdvice(stdout) {
  try { return adviceFrom(JSON.parse(stdout)); } catch { /* An incomplete answer leaves the decision with the parent. */ }
  return { outcome: MODEL_ASK.unreadable };
}

// Claude prints its answer's summary in `result` and the schema-checked object in `structured_output`.
// The advisor reads only the object: a summary alone is not an answer.
export function readClaudeAdvice(stdout) {
  const answer = readModelAnswer(stdout);
  if (answer.outcome !== MODEL_ASK.answered) return answer;
  try {
    let message = JSON.parse(String(stdout).trim());
    if (Array.isArray(message)) message = message.findLast((entry) => entry?.type === "result");
    return adviceFrom(message?.structured_output);
  } catch { return { outcome: MODEL_ASK.unreadable }; }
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

// Native diagnostics can contain the prompt. Keep the public failure envelope small.
const advisorEnvelope = ({ reason, ...answer }, { runtime, model, effort }, started) => ({ ...answer, runtime, model, effort, elapsedMs: Date.now() - started });

export async function askCodexAdvisor({ model, effort, input, timeoutMs = 60_000, env = process.env, executable }) {
  const started = Date.now();
  const result = await isolatedAsk(timeoutMs, () => {}, async cwd => {
    const schemaPath = path.join(cwd, "advice.json");
    await writeFile(schemaPath, JSON.stringify(adviceSchema));
    const args = ["exec", "--ephemeral", "--skip-git-repo-check", "--ignore-user-config",
      "--sandbox", "read-only", "-c", 'approval_policy="never"', "-c", 'web_search="disabled"',
      ...["shell_tool", "unified_exec", "multi_agent", "multi_agent_v2", "apps", "plugins", "hooks", "image_generation"].flatMap(feature => ["--disable", feature]),
      "--model", model, "-c", `model_reasoning_effort=${JSON.stringify(effort)}`, "--output-schema", schemaPath, "-"];
    const childEnv = advisorEnvironment(codexProcessEnvironment(env));
    const command = executable ?? { command: (await codexExecutables({ env }).next()).value };
    if (!command.command) return { outcome: MODEL_ASK.failed };
    return launch({ executable: command, args, cwd, env: childEnv, input: modelAskInput({ instruction: advisorInstructions, input }),
      timeoutMs, readAnswer: readAdvice, maxOutputBytes: 65536 });
  }).catch(() => ({ outcome: MODEL_ASK.failed }));
  return advisorEnvelope(result, { runtime: "codex", model, effort }, started);
}

// A Claude advisor: the print-mode one-shot of the memory pick, with the advice schema, the selected effort
// and Claude's native advisor disabled so a consultation cannot consult. `executable` is `{ command, args }`.
export async function askClaudeAdvisor({ model, effort, input, timeoutMs = 60_000, env = process.env, executable }) {
  const started = Date.now();
  const result = nonBlank(executable?.command)
    ? await isolatedAsk(timeoutMs, () => {}, cwd => launch({ executable, args: modelAskArgs({ model, effort, schema: adviceSchema }), cwd,
      env: { ...advisorEnvironment(modelAskEnvironment(env)), CLAUDE_CODE_DISABLE_ADVISOR_TOOL: "1" },
      input: modelAskInput({ instruction: advisorInstructions, input }), timeoutMs, readAnswer: readClaudeAdvice, maxOutputBytes: 65536 })).catch(() => ({ outcome: MODEL_ASK.failed }))
    : { outcome: MODEL_ASK.failed };
  return advisorEnvelope(result, { runtime: "claude", model, effort }, started);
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
