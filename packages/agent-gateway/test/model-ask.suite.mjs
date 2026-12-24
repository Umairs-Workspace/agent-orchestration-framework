// milestone 201 / story 01 — the one-shot model ask (ADR-004 §2–§4).
//   task 00 · the launch: one builder for the argv, the environment scrubbed of the calling
//             session, and a working directory that is never the caller's.
//   task 01 · every way a `claude` goes wrong comes back as an outcome, never a throw, and a child
//             that does not answer in time is ended.
// The module against `fixtures/claude-stand-in.mjs`, a node script that prints what
// `claude -p --output-format json` prints. No case starts the real one.
import assert from "node:assert/strict";
import { chmod, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MODEL_ASK, askClaudeAdvisor, askCodexAdvisor, askEvaluator, askModel, modelAskArgs, modelAskEnvironment, modelAskInput, readClaudeAdvice, readModelAnswer } from "../src/model-ask.mjs";

const STAND_IN = fileURLToPath(new URL("./fixtures/claude-stand-in.mjs", import.meta.url));
const EXECUTABLE = { command: process.execPath, args: [STAND_IN] };

// The default limit only bounds a case that answers. Under the regression gate on macOS, a neighbouring
// suite that writes and runs fresh executables keeps syspolicyd busy, and every `node` launch stalls
// at `_dyld_start` for up to ~15 s (measured at 222's gate, 2026-12-07): a 10 s limit read that stall
// as a timeout. A case about the limit passes its own.
const ANSWER_LIMIT_MS = 60_000;

// One ask against the stand-in. Answers the outcome and what the stand-in logged.
async function ask({ env = {}, timeoutMs = ANSWER_LIMIT_MS, input = "Query: q\n", model = "haiku", instruction = "Pick.", executable = EXECUTABLE } = {}) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "aof-model-ask-suite-"));
  const logFile = path.join(dir, "stand-in.log");
  try {
    const started = Date.now();
    const outcome = await askModel({ executable, model, instruction, input, timeoutMs, env: { ...process.env, STAND_IN_LOG: logFile, ...env } });
    const log = (await readFile(logFile, "utf8").catch(() => "")).split("\n").filter(Boolean).map((line) => JSON.parse(line));
    return { outcome, log, start: log.find((entry) => entry.start)?.start ?? null, stdin: log.find((entry) => "stdin" in entry)?.stdin ?? null, elapsedMs: Date.now() - started };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}


// One Claude advisor request against the stand-in. Answers the envelope and what the stand-in logged.
async function advise({ env = {}, timeoutMs = ANSWER_LIMIT_MS, input = "Question: which?\nEvidence: SPEC 2.\n", executable = EXECUTABLE } = {}) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "aof-advisor-suite-"));
  const logFile = path.join(dir, "stand-in.log");
  try {
    const result = await askClaudeAdvisor({ executable, model: "sonnet", effort: "low", input, timeoutMs, env: { ...process.env, STAND_IN_LOG: logFile, ...env } });
    const log = (await readFile(logFile, "utf8").catch(() => "")).split("\n").filter(Boolean).map((line) => JSON.parse(line));
    return { result, log, start: log.find((entry) => entry.start)?.start ?? null, stdin: log.find((entry) => "stdin" in entry)?.stdin ?? null };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
const structured = (kind, advice = "See SPEC section 2.") => JSON.stringify({ kind, advice });

const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const within = (parent, child) => { const relative = path.relative(parent, child); return relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative)); };

const evaluate = (runtime, script, options = {}) => askEvaluator({
  runtime, executable: { command: process.execPath, args: ["--input-type=module", "-e", script, "--"] },
  instruction: "Use observations.", input: '{"incident":"private evidence"}',
  schema: { type: "object", properties: { summary: { type: "string" } }, required: ["summary"], additionalProperties: false },
  ...options,
});

export const modelAskTests = [
  { name: "234/01 E1 · each evaluator receives the criteria and packet on stdin and its strict schema through the provider", run: async () => {
    const script = `
      import fs from "node:fs";
      const args = process.argv.slice(1);
      const value = flag => args[args.indexOf(flag) + 1];
      const codex = args[0] === "exec";
      const schema = JSON.parse(codex ? fs.readFileSync(value("--output-schema")) : value("--json-schema"));
      const answer = { args, schema, stdin: fs.readFileSync(0, "utf8"), cwd: process.cwd(), files: fs.readdirSync(".") };
      console.log(JSON.stringify(codex ? answer : { type: "result", result: "summary only", structured_output: answer }));
    `;
    for (const runtime of ["claude", "codex"]) {
      const { outcome, answer, elapsedMs } = await evaluate(runtime, script);
      assert.equal(outcome, "answered");
      assert.ok(elapsedMs >= 0);
      assert.equal(answer.stdin, 'Use observations.\n\n{"incident":"private evidence"}');
      assert.ok(!answer.args.some(arg => /private evidence|Use observations|model_reasoning_effort|--model|--effort/u.test(arg)));
      assert.deepEqual(answer.schema, { type: "object", properties: { summary: { type: "string" } }, required: ["summary"], additionalProperties: false });
      assert.deepEqual(answer.files, runtime === "codex" ? ["evaluation.json"] : []);
      assert.ok(within(await realTmp(), answer.cwd));
      assert.equal(await exists(answer.cwd), false);
      if (runtime === "codex") assert.equal(answer.args.at(-1), "-");
      else assert.ok(answer.args.includes("-p"));
    }
  } },
  { name: "234/01 E3 · a summary alone, malformed output, a non-object, excessive bytes or a provider error cannot yield a report or diagnostics", run: async () => {
    for (const runtime of ["claude", "codex"]) {
      const reject = async (script, outcome, extra) => {
        const { elapsedMs, ...result } = await evaluate(runtime, script, extra);
        assert.ok(elapsedMs >= 0);
        assert.deepEqual(result, { outcome });
      };
      await reject('console.log("private evidence")', "unreadable");
      const wrongShape = runtime === "claude" ? { result: "{}" } : [];
      await reject(`console.log(JSON.stringify(${JSON.stringify(wrongShape)}))`, "unreadable");
      await reject('import fs from "node:fs"; console.error(fs.readFileSync(0, "utf8")); process.exitCode = 1;', "failed");
      await reject("", "failed", { executable: null });
      await reject("", "failed", { timeoutMs: 0 });
      const bytes = size => `
        const answer = { summary: "é".repeat(32000) };
        const json = JSON.stringify(${runtime === "codex" ? "answer" : '{ result: "ok", structured_output: answer }'});
        process.stdout.write(json + " ".repeat(${size} - Buffer.byteLength(json)));
      `;
      assert.equal((await evaluate(runtime, bytes(65536))).outcome, "answered");
      await reject(bytes(65537), "unreadable");
    }
  } },
  { name: "234/01 E3 · both evaluators kill the child at the deadline", run: async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "aof-evaluator-timeout-"));
    try {
      for (const runtime of ["claude", "codex"]) {
        const pidFile = path.join(dir, runtime);
        const script = `import fs from "node:fs"; fs.writeFileSync(${JSON.stringify(pidFile)}, String(process.pid)); setTimeout(() => {}, 30000);`;
        const { outcome } = await evaluate(runtime, script, { timeoutMs: 1000 });
        assert.equal(outcome, "timeout");
        const pid = Number(await readFile(pidFile, "utf8"));
        for (let waited = 0; alive(pid) && waited < 3000; waited += 50) await new Promise(resolve => setTimeout(resolve, 50));
        assert.equal(alive(pid), false);
      }
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  } },
  { name: "221/00 task01 E5 · a Claude advisor request returns the structured advice with the requested model, effort and elapsed time", run: async () => {
    const { result, log, start, stdin } = await advise({ env: { STAND_IN_STRUCTURED: structured("check", "Verify the lockfile."), STAND_IN_ANSWER: "a summary string" } });
    assert.equal(result.outcome, MODEL_ASK.answered);
    assert.deepEqual([result.kind, result.advice, result.runtime, result.model, result.effort], ["check", "Verify the lockfile.", "claude", "sonnet", "low"]);
    assert.ok(result.elapsedMs >= 0);
    assert.equal(log.filter((entry) => entry.start).length, 1, "one child");
    assert.ok(stdin.includes("Question: which?"), "the brief rides stdin");
    assert.ok(!start.argv.some((arg) => arg.includes("Question: which?")), "…and never argv");
  } },
  { name: "221/00 task01 outline · every answer kind a Claude child can return is read, and the Codex child reports its runtime", run: async () => {
    for (const kind of ["supported", "operator"]) {
      const { result } = await advise({ env: { STAND_IN_STRUCTURED: structured(kind) } });
      assert.deepEqual([result.outcome, result.kind, result.advice], [MODEL_ASK.answered, kind, "See SPEC section 2."]);
    }
    const codex = await askCodexAdvisor({ executable: { command: process.execPath, args: ["-e", `process.stdout.write(${JSON.stringify(structured("operator"))})`, "--"] }, model: "astra", effort: "high", input: "q" });
    assert.deepEqual([codex.outcome, codex.kind, codex.runtime], ["answered", "operator", "codex"]);
  } },
  { name: "221/00 task02 E7 · the Claude advisor child has no parent identity, the advisor guard, its native advisor off, no tools or session, a schema and the selected effort", run: async () => {
    const parent = { CLAUDECODE: "1", CLAUDE_CODE_ENTRYPOINT: "cli", CLAUDE_CODE_SSE_PORT: "4711", CODEX_THREAD_ID: "t", CODEX_SESSION_ID: "s", CLAUDE_CODE_DISABLE_ADVISOR_TOOL: "0", STAND_IN_STRUCTURED: structured("supported") };
    const { start } = await advise({ env: parent });
    for (const key of ["CLAUDECODE", "CLAUDE_CODE_ENTRYPOINT", "CLAUDE_CODE_SSE_PORT", "CODEX_THREAD_ID", "CODEX_SESSION_ID"]) assert.ok(!start.env.includes(key), `${key} is removed`);
    assert.ok(start.env.includes("AOF_ADVISOR_ACTIVE") && start.env.includes("CLAUDE_CODE_DISABLE_ADVISOR_TOOL"));
    const flag = (name) => start.argv[start.argv.indexOf(name) + 1];
    assert.equal(flag("--tools"), "");
    assert.ok(start.argv.includes("--no-session-persistence"));
    assert.equal(flag("--effort"), "low");
    assert.deepEqual(JSON.parse(flag("--json-schema")).properties.kind.enum, ["supported", "check", "operator"]);
    const env = await advisorEnvValues({ CLAUDE_CODE_DISABLE_ADVISOR_TOOL: "0" });
    assert.deepEqual(env, { AOF_ADVISOR_ACTIVE: "1", CLAUDE_CODE_DISABLE_ADVISOR_TOOL: "1" }, "the override value is the launch's, never the caller's");
  } },
  { name: "221/00 task02 E8 · a Claude sign-in failure that echoes the brief returns a failure with no diagnostic and no second launch", run: async () => {
    const { result, log } = await advise({ input: "SECRET-BRIEF-TEXT", env: { STAND_IN_MODE: "echo-failure" } });
    assert.equal(result.outcome, MODEL_ASK.failed);
    assert.ok(!JSON.stringify(result).includes("SECRET-BRIEF-TEXT") && !("reason" in result), "no diagnostic reaches the parent");
    assert.equal(log.filter((entry) => entry.start).length, 1, "one attempt");
    const errored = await advise({ env: { STAND_IN_MODE: "error-result" } });
    assert.ok(errored.result.outcome === MODEL_ASK.failed && !("reason" in errored.result));
    assert.equal((await advise({ executable: null })).result.outcome, MODEL_ASK.failed, "no claude on the machine is a failure, not a throw");
  } },
  { name: "221/00 task02 outline · each bound: stdout over 64 KiB | deadline | invalid kind or blank advice | summary without structured_output", run: async () => {
    const big = { command: process.execPath, args: ["-e", "process.stdout.write('x'.repeat(70000))", "--"] };
    assert.equal((await advise({ executable: big })).result.outcome, MODEL_ASK.unreadable);
    const slow = await advise({ timeoutMs: 800, env: { STAND_IN_DELAY_MS: "30000", STAND_IN_STRUCTURED: structured("supported") } });
    assert.equal(slow.result.outcome, MODEL_ASK.timeout);
    for (let waited = 0; alive(slow.start.pid) && waited < 3000; waited += 50) await new Promise((resolve) => setTimeout(resolve, 50));
    assert.equal(alive(slow.start.pid), false, "the child is terminated at the deadline");
    for (const structuredOutput of ['{"kind":"grant","advice":"approved"}', '{"kind":"check","advice":"  "}', '{"advice":"x"}', '"text"']) {
      assert.equal((await advise({ env: { STAND_IN_STRUCTURED: structuredOutput } })).result.outcome, MODEL_ASK.unreadable, structuredOutput);
    }
    assert.equal((await advise({ env: { STAND_IN_ANSWER: structured("supported") } })).result.outcome, MODEL_ASK.unreadable, "a summary string alone is not an answer");
    assert.deepEqual(readClaudeAdvice(JSON.stringify([{ type: "system" }, { type: "result", subtype: "success", result: "s", structured_output: { kind: "check", advice: "ok" } }])), { outcome: "answered", kind: "check", advice: "ok" });
  } },
  { name: "221/00 task02 · the memory pick's string answer path is unchanged by the advisor schema flags", run: () => {
    const args = modelAskArgs({ model: "haiku" });
    assert.ok(!args.includes("--json-schema") && !args.includes("--effort"), "an ordinary ask carries neither");
    assert.deepEqual(readModelAnswer('{"type":"result","subtype":"success","result":"[2]","structured_output":{"kind":"check","advice":"x"}}'), { outcome: "answered", text: "[2]" });
  } },
  { name: "220 advisor asks the selected Codex model once and reads a bounded, typed answer", run: async () => {
    const script = `
      import fs from "node:fs";
      import assert from "node:assert/strict";
      const [command, ...args] = process.argv.slice(1);
      assert.equal(command, "exec");
      const value = flag => args[args.indexOf(flag) + 1];
      assert.equal(value("--model"), "astra");
      assert.equal(value("--sandbox"), "read-only");
      assert.ok(args.includes('model_reasoning_effort="high"'));
      assert.ok(args.includes("--ephemeral") && args.includes("--ignore-user-config"));
      assert.ok(!args.some(arg => arg.includes("uncertain choice")));
      assert.ok(fs.readFileSync(0, "utf8").includes("uncertain choice"));
      assert.equal(process.env.AOF_ADVISOR_ACTIVE, "1");
      assert.equal(process.env.CODEX_THREAD_ID, undefined);
      assert.equal(fs.readdirSync(".").length, 1);
      const schema = JSON.parse(fs.readFileSync(value("--output-schema")));
      assert.deepEqual(schema.properties.kind.enum, ["supported", "check", "operator"]);
      process.stdout.write(process.env.REPLY);
    `;
    const ask = (reply, extra = {}) => askCodexAdvisor({
      executable: { command: process.execPath, args: ["--input-type=module", "-e", script, "--"] },
      model: "astra", effort: "high", input: "uncertain choice", env: { ...process.env, REPLY: reply }, ...extra,
    });
    for (const kind of ["supported", "check", "operator"]) {
      const reply = await ask(JSON.stringify({ kind, advice: "See SPEC section 2." }));
      assert.equal(reply.outcome, "answered"); assert.equal(reply.kind, kind);
      assert.equal(reply.model, "astra"); assert.ok(reply.elapsedMs >= 0);
    }
    for (const text of ["bad", "{}", '{"kind":"grant","advice":"approved"}', "x".repeat(70000)]) {
      // Generate the large answer inside the child so Windows' environment size limit is immaterial.
      const overflow = text.length > 65536;
      const extra = overflow ? { executable: { command: process.execPath, args: ["-e", "process.stdout.write('x'.repeat(70000))", "--"] } } : {};
      assert.equal((await ask(overflow ? "" : text, extra)).outcome, "unreadable");
    }
    assert.equal((await ask("", { executable: { command: "aof-missing-codex-binary" } })).outcome, "failed");
    assert.equal((await ask("", { executable: { command: process.execPath, args: ["-e", "setTimeout(() => {}, 30000)", "--"] }, timeoutMs: 100 })).outcome, "timeout");
  } },
  { name: "201/01 task00 · the launch argv is print mode, JSON output, no tools, no session, no MCP, no slash commands and no permission prompt, at the caller's model", run: () => {
    const args = modelAskArgs({ model: "haiku" });
    for (const flag of ["-p", "--no-session-persistence", "--strict-mcp-config", "--disable-slash-commands"]) assert.ok(args.includes(flag), `${flag} is in the launch`);
    assert.equal(args[args.indexOf("--output-format") + 1], "json");
    assert.equal(args[args.indexOf("--tools") + 1], "", "it is given no tools");
    assert.equal(args[args.indexOf("--permission-prompts") + 1], "none");
    assert.equal(args[args.indexOf("--model") + 1], "haiku");
    for (const never of ["--bare", "--dangerously-skip-permissions", "--allow-dangerously-skip-permissions", "--system-prompt", "--append-system-prompt"]) assert.ok(!args.includes(never), `${never} is never in the launch`);
    assert.equal(modelAskInput({ instruction: "Pick the cards.", input: "Query: q\n" }), "Pick the cards.\n\nQuery: q\n", "the instruction goes in on stdin, ahead of the question");
    assert.equal(modelAskInput({ input: "Query: q\n" }), "Query: q\n");
    assert.ok(!modelAskArgs({}).includes("--model"), "no model flag without a model");
    assert.ok(!modelAskArgs({ model: " " }).includes("--model"), "a blank model is no model");
  } },
  { name: "201/01 task00 E2 · the environment keeps HOME and PATH and drops every key that would attach the child to the calling session", run: () => {
    const env = modelAskEnvironment({ HOME: "/h", PATH: "/bin", CLAUDECODE: "1", CLAUDE_CODE_SSE_PORT: "4711", CLAUDE_CODE_ENTRYPOINT: "cli", VSCODE_PID: "9", CLAUDE_EFFORT: "max", TERM_PROGRAM: "vscode", ANTHROPIC_MODEL: "x" });
    assert.deepEqual(Object.keys(env).sort(), ["ANTHROPIC_MODEL", "CLAUDE_CODE_DISABLE_AUTO_MEMORY", "HOME", "PATH"]);
    assert.equal(env.CLAUDE_CODE_DISABLE_AUTO_MEMORY, "1", "auto-memory is off, so the child creates no project directory for its working directory");
    assert.equal(modelAskEnvironment({ CLAUDE_CODE_DISABLE_AUTO_MEMORY: "0" }).CLAUDE_CODE_DISABLE_AUTO_MEMORY, "1", "the caller's own value never reaches the child");
  } },
  { name: "201/01 task00 E1 · one process is started with the question on stdin, never in its arguments, in a fresh directory outside the caller's that is gone afterwards", run: async () => {
    const input = "Query: worktree junction\nPick at most 5 of the 1 cards below, or none.\n\n[1] a card line\nthe card's text\n";
    const { outcome, log, start, stdin } = await ask({ input, env: { STAND_IN_ANSWER: "[3, 1]", CLAUDECODE: "1", CLAUDE_CODE_SSE_PORT: "4711" } });
    assert.deepEqual(outcome, { outcome: MODEL_ASK.answered, text: "[3, 1]" });
    assert.equal(log.filter((entry) => entry.start).length, 1, "the stand-in was started exactly once");
    assert.equal(stdin, `Pick.\n\n${input}`, "stdin held the instruction, then the whole question");
    assert.ok(!start.argv.some((arg) => arg.includes("worktree junction") || arg.includes("the card's text") || arg.includes("Pick.")), "no argument holds the instruction, the query or a card's text");
    assert.ok(!within(process.cwd(), start.cwd), "its working directory is not the caller's and not inside it");
    assert.ok(within(await realTmp(), start.cwd), "…it is a directory under the OS temp directory");
    assert.equal(await exists(start.cwd), false, "…and it is removed once the ask is over");
    assert.ok(start.env.includes("HOME") && start.env.includes("PATH"));
    assert.ok(!start.env.includes("CLAUDECODE") && !start.env.includes("CLAUDE_CODE_SSE_PORT"), "nothing of the calling session reaches the child");
    assert.ok(start.env.includes("CLAUDE_CODE_DISABLE_AUTO_MEMORY"), "the child is started with its auto-memory off");
  } },
  { name: "201/01 task01 outline · what the model sends back: an answer | a fenced answer | prose | not JSON | a result marked as an error | no output | not signed in | ended by a signal", run: async () => {
    const rows = [
      { label: "answers [2]", env: { STAND_IN_ANSWER: "[2]" }, outcome: { outcome: "answered", text: "[2]" } },
      { label: "answers a fenced array", env: { STAND_IN_ANSWER: "```json\n[4, 2]\n```" }, outcome: { outcome: "answered", text: "```json\n[4, 2]\n```" } },
      { label: "answers prose", env: { STAND_IN_ANSWER: "none of these apply" }, outcome: { outcome: "answered", text: "none of these apply" } },
      { label: "exits 0 with output that is not JSON", env: { STAND_IN_MODE: "not-json" }, outcome: { outcome: "unreadable" } },
      { label: "exits 0 with a JSON result marked as an error", env: { STAND_IN_MODE: "error-result" }, outcome: { outcome: "failed", reason: "API Error: overloaded" } },
      { label: "exits 0 with no output", env: { STAND_IN_MODE: "no-output" }, outcome: { outcome: "unreadable" } },
      { label: "is not signed in", env: { STAND_IN_MODE: "not-logged-in" }, outcome: { outcome: "failed", reason: "Not logged in · Please run /login" } },
      { label: "is ended by a signal before it answers", env: { STAND_IN_MODE: "signal" }, outcome: { outcome: "failed", reason: "ended by SIGKILL" } },
    ];
    for (const row of rows) {
      const { outcome, log } = await ask({ env: row.env });
      assert.deepEqual(outcome, row.outcome, `[${row.label}]`);
      assert.equal(log.filter((entry) => entry.start).length, 1, `[${row.label}] a miss costs one attempt`);
    }
  } },
  { name: "201/01 task01 · a program that cannot be started is a failure, never a throw: a file that is not executable, a path that names nothing, and no executable at all", run: async () => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "aof-model-ask-noexec-"));
    try {
      const plain = path.join(dir, "claude");
      await writeFile(plain, "#!/bin/sh\necho '{}'\n", "utf8");
      await chmod(plain, 0o644);
      for (const executable of [{ command: plain, args: [] }, { command: path.join(dir, "absent"), args: [] }]) {
        const { outcome, log } = await ask({ executable });
        assert.equal(outcome.outcome, MODEL_ASK.failed, `${executable.command} cannot be started`);
        assert.equal(typeof outcome.reason, "string");
        assert.equal(log.length, 0, "nothing ran");
      }
      assert.deepEqual(await askModel({ executable: null, timeoutMs: 1000 }), { outcome: MODEL_ASK.failed, reason: "no executable to launch" });
      for (const timeoutMs of [undefined, 0, -1, Number.NaN, "1000"]) {
        assert.deepEqual(await askModel({ executable: EXECUTABLE, timeoutMs }), { outcome: MODEL_ASK.failed, reason: "no time limit" }, `a limit of ${String(timeoutMs)} starts nothing`);
      }
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  } },
  { name: "201/01 task01 E5 · a claude that does not answer in time is ended: the ask returns at the limit as a timeout and the process is no longer running", run: async () => {
    const { outcome, start, log, elapsedMs } = await ask({ timeoutMs: 1000, env: { STAND_IN_DELAY_MS: "30000" } });
    assert.deepEqual(outcome, { outcome: MODEL_ASK.timeout });
    assert.ok(elapsedMs < 5000, `the ask returned in ${elapsedMs} ms, well inside the stand-in's 30 s`);
    assert.ok(Number.isInteger(start.pid), "the stand-in had started");
    for (let waited = 0; alive(start.pid) && waited < 3000; waited += 50) await new Promise((resolve) => setTimeout(resolve, 50));
    assert.equal(alive(start.pid), false, "the stand-in process is no longer running");
    assert.ok(!log.some((entry) => "answered" in entry), "it never answered");
  } },
  { name: "201/01 task01 · a longer limit waits for a slow answer: an answer after 300 ms is read under a 5 s limit", run: async () => {
    const { outcome } = await ask({ timeoutMs: 5000, env: { STAND_IN_DELAY_MS: "300", STAND_IN_ANSWER: "[2]" } });
    assert.deepEqual(outcome, { outcome: MODEL_ASK.answered, text: "[2]" });
  } },
  { name: "201/01 task01 · the answer reader takes the result document's text, the last result of an array, and nothing else", run: () => {
    assert.deepEqual(readModelAnswer('{"type":"result","subtype":"success","is_error":false,"result":"[1]"}\n'), { outcome: "answered", text: "[1]" });
    assert.deepEqual(readModelAnswer(JSON.stringify([{ type: "system" }, { type: "result", subtype: "success", result: "[]" }])), { outcome: "answered", text: "[]" });
    assert.deepEqual(readModelAnswer('{"type":"result","subtype":"success","result":""}'), { outcome: "answered", text: "" }, "an empty answer is the caller's to judge");
    assert.equal(readModelAnswer('{"type":"result","subtype":"error_max_turns","result":"x"}').outcome, "failed");
    for (const stdout of ["", "   ", "null", "[]", '"[1]"', '{"type":"result","subtype":"success"}', "[1, 2]"]) {
      assert.deepEqual(readModelAnswer(stdout), { outcome: "unreadable" }, JSON.stringify(stdout));
    }
  } },
];

async function realTmp() { const { realpath } = await import("node:fs/promises"); return realpath(os.tmpdir()); }
async function exists(target) { const { access } = await import("node:fs/promises"); return access(target).then(() => true, () => false); }

// The advisor-owned environment values the stand-in saw, through a log of the actual launch.
async function advisorEnvValues(extra) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "aof-advisor-env-"));
  const script = path.join(dir, "env.mjs");
  await writeFile(script, 'import fs from "node:fs"; fs.readFileSync(0); process.stdout.write(JSON.stringify({ type: "result", subtype: "success", result: "s", structured_output: { kind: "check", advice: JSON.stringify({ AOF_ADVISOR_ACTIVE: process.env.AOF_ADVISOR_ACTIVE, CLAUDE_CODE_DISABLE_ADVISOR_TOOL: process.env.CLAUDE_CODE_DISABLE_ADVISOR_TOOL }) } }));\n');
  try {
    const result = await askClaudeAdvisor({ executable: { command: process.execPath, args: [script] }, model: "sonnet", effort: "low", input: "q", timeoutMs: ANSWER_LIMIT_MS, env: { ...process.env, ...extra } });
    return JSON.parse(result.advice);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
