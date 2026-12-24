// The conformance suite: what a caller sees must not depend on how the session is reached. Every case
// runs through each route, and a new transport is done when it passes them unchanged.
import assert from "node:assert/strict";
import { chmod, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { openRoute, ROUTES, scratch } from "./support.mjs";
import { createSessionRuntimes } from "../src/runtimes.mjs";

const until = async (check, what) => {
  for (const end = Date.now() + 5_000; !check();) {
    if (Date.now() > end) throw new Error(`timed out waiting for ${what}`);
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
};
const scripted = (drive, extra = {}) => () => ({ claude: { capabilities: {}, drive, ...extra }, codex: { capabilities: {}, drive, ...extra } });
const each = (name, run) => { for (const route of ROUTES) test(`${name} [${route}]`, { timeout: 20_000 }, (t) => run(t, route)); };
const brief = (cwd) => ({ itemRef: "work-1", worktreeCwd: cwd, command: "do the work", phase: "build" });

each("a session's inputs arrive intact", async (t, route) => {
  const cwd = await scratch(t);
  let seen;
  const { session } = await openRoute(t, route, scripted(async (given, options) => { seen = { given, options }; return { outcome: "done", sessionId: "s1" }; }));
  const deadlinePolicy = { startToCloseMs: 60_000, startupGraceMs: 0, heartbeatMs: 900_000, scheduleToCloseMs: 120_000, spentMs: 7 };
  const result = await session.drive({ ...brief(cwd), command: "line one\nline two — ünïcode 🚀" }, {
    runtime: "claude", env: { PATH: "/x", EMPTY: "" }, session: { model: "m", effort: "high" }, advisor: { model: "a" }, resumeSessionId: "old",
    autonomous: true, commandDelayMs: 0, deadlinePolicy, heartbeat: { itemDir: "/i", runId: "r" },
  });
  assert.deepEqual(result, { outcome: "done", sessionId: "s1" });
  assert.equal(seen.given.command, "line one\nline two — ünïcode 🚀");
  assert.equal(seen.given.worktreeCwd, cwd);
  assert.equal(seen.given.itemRef, "work-1");
  assert.equal(seen.given.phase, "build");
  assert.deepEqual({ ...seen.options.env }, { PATH: "/x", EMPTY: "" });
  const { session: choice, advisor, resumeSessionId, autonomous, commandDelayMs, deadlinePolicy: bounds, heartbeat } = seen.options;
  assert.deepEqual({ choice, advisor, resumeSessionId, autonomous, commandDelayMs, bounds, heartbeat },
    { choice: { model: "m", effort: "high" }, advisor: { model: "a" }, resumeSessionId: "old", autonomous: true, commandDelayMs: 0, bounds: deadlinePolicy, heartbeat: { itemDir: "/i", runId: "r" } });
});

each("a resume that types nothing sends no prompt, and unset options stay unset", async (t, route) => {
  let seen;
  const { session } = await openRoute(t, route, scripted(async (given, options) => { seen = { given, options }; return { outcome: "done" }; }));
  await session.drive({ ...brief(await scratch(t)), command: null }, { runtime: "claude", resumeSessionId: "old", watchTranscriptSessionId: async () => "old" });
  assert.equal(seen.given.command, null);
  for (const key of ["session", "advisor", "deadlinePolicy", "commandDelayMs", "readHeartbeatAt"]) assert.equal(seen.options[key], undefined, key);
});

each("events reach the caller in order, and the session waits for the ones it must", async (t, route) => {
  const log = [];
  let release;
  const held = new Promise((resolve) => { release = resolve; });
  const question = { token: "q1", text: "Proceed?", choices: [{ label: "yes", description: "" }], questions: [{ id: "q1" }], sessionId: "s1" };
  const { session } = await openRoute(t, route, scripted(async (_given, options) => {
    await options.onIdentity("s1");
    log.push("identity recorded");
    await options.onTurnStarted({ sessionId: "s1", turnId: "t1" });
    await options.onUsage({ total: { inputTokens: 3 } });
    await options.onActivity({ kind: "tool", at: "now" });
    await options.onQuestion(question);
    return { outcome: "needs-input", sessionId: "s1", question, profile: "p", cleanupWarnings: ["w"] };
  }));
  const running = session.drive(brief(await scratch(t)), { runtime: "codex",
    onIdentity: async (id) => { log.push(`identity ${id}`); await held; },
    onTurnStarted: (value) => { log.push(value); }, onUsage: (value) => { log.push(value); }, onActivity: (value) => { log.push(value); }, onQuestion: (value) => { log.push(value); } });
  await until(() => log.length === 1, "the identity");
  await new Promise((resolve) => setTimeout(resolve, 40));
  assert.deepEqual(log, ["identity s1"], "nothing passes an unrecorded identity");
  release();
  assert.deepEqual(await running, { outcome: "needs-input", sessionId: "s1", question, profile: "p", cleanupWarnings: ["w"] });
  assert.deepEqual(log, ["identity s1", "identity recorded", { sessionId: "s1", turnId: "t1" }, { total: { inputTokens: 3 } }, { kind: "tool", at: "now" }, question]);
});

each("a text question stays text", async (t, route) => {
  const asked = [];
  const { session } = await openRoute(t, route, scripted(async (_given, options) => { await options.onQuestion("Which one?"); return { outcome: "needs-input", sessionId: "s1", question: "Which one?" }; }));
  const result = await session.drive(brief(await scratch(t)), { runtime: "claude", onQuestion: (value) => { asked.push(value); } });
  assert.deepEqual([result.question, asked], ["Which one?", ["Which one?"]]);
});

each("a caller that cannot record the identity stops the session", async (t, route) => {
  let stopped = false;
  const { session } = await openRoute(t, route, scripted((_given, options) => new Promise((resolve) => {
    options.signal.addEventListener("abort", () => { stopped = true; resolve({ outcome: "failed", failureReason: "cancelled", sessionId: "s1" }); });
    Promise.resolve(options.onIdentity("s1")).catch(() => {});
  })));
  const result = await session.drive(brief(await scratch(t)), { runtime: "claude", onIdentity: async () => { throw new Error("disk full"); } });
  assert.equal(result.failureReason, "persistence_failed");
  await until(() => stopped, "the session to stop");
});

each("a caller's stop reaches the session and names itself", async (t, route) => {
  const controller = new AbortController();
  const { session } = await openRoute(t, route, scripted((_given, options) => new Promise((resolve) => {
    options.signal.addEventListener("abort", () => resolve({ outcome: "failed", failureReason: "cancelled", sessionId: "s1" }));
    options.onPtyLive(() => {}, () => {});
  })));
  const result = await session.drive(brief(await scratch(t)), { runtime: "claude", signal: controller.signal, onPtyLive: () => controller.abort() });
  assert.deepEqual([result.outcome, result.failureReason], ["failed", "cancelled"]);
});

each("output, input, stop steps and the end of output cross in both directions", async (t, route) => {
  const events = [];
  const { session, diagnostics } = await openRoute(t, route, ({ reportDegrade }) => ({ claude: { drive: (_given, options) => new Promise((resolve) => {
    options.onPtyLive(() => {
      options.onSessionStop({ phase: "exit-confirmed", outcome: "failed" });
      options.onSessionEnd("s1");
      reportDegrade("session-screen", new Error("ended"), { screen: { lines: ["$"] } });
      resolve({ outcome: "failed", failureReason: "agent_error", sessionId: "s1" });
    }, (bytes) => options.onOutputChunk(`echo ${bytes}`, "s1"));
    options.onOutputChunk("héllo \u001b[1m🚀", null);
  }) } }));
  let terminal;
  const result = await session.drive(brief(await scratch(t)), { runtime: "claude",
    onPtyLive: (kill, write) => { terminal = { kill, write }; },
    onOutputChunk: (chunk, id) => { events.push([chunk, id]); if (events.length === 1) terminal.write("né\r"); else terminal.kill(); },
    onSessionStop: (event) => { events.push(event); }, onSessionEnd: (id) => { events.push(id); } });
  assert.deepEqual(events, [["héllo \u001b[1m🚀", null], ["echo né\r", "s1"], { phase: "exit-confirmed", outcome: "failed" }, "s1"]);
  assert.equal(result.failureReason, "agent_error");
  assert.deepEqual(diagnostics, [{ code: "session-screen", message: "ended", context: { screen: { lines: ["$"] } } }]);
});

each("the session can ask when the caller last saw it work", async (t, route) => {
  const answers = [];
  const { session } = await openRoute(t, route, scripted(async (_given, options) => { answers.push(await options.readHeartbeatAt(), await options.readHeartbeatAt()); return { outcome: "done", sessionId: "s1" }; }));
  const beats = ["2026-12-24T10:00:00.000Z", null];
  await session.drive(brief(await scratch(t)), { runtime: "claude", readHeartbeatAt: async () => beats.shift() });
  assert.deepEqual(answers, ["2026-12-24T10:00:00.000Z", null]);
});

each("capabilities, resume checks and their coded errors survive", async (t, route) => {
  const adapters = () => ({ codex: { drive: async () => ({ outcome: "done" }),
    inspectCapabilities: async ({ cwd, env }) => { if (env.BROKEN) throw Object.assign(new Error("Codex could not be started."), { code: "runtime_unavailable" }); return { cwd, models: [{ id: "m" }] }; },
    canResume: async (id) => id === "known" } });
  const { session } = await openRoute(t, route, adapters);
  assert.deepEqual(await session.inspectCapabilities("codex", { cwd: "/w", env: {} }), { cwd: "/w", models: [{ id: "m" }] });
  await assert.rejects(session.inspectCapabilities("codex", { cwd: "/w", env: { BROKEN: "1" } }), { code: "runtime_unavailable", message: "Codex could not be started." });
  assert.equal(await session.canResume("codex", "known", { cwd: "/w", env: {} }), true);
  assert.equal(await session.canResume("codex", "other", { cwd: "/w", env: {} }), false);
});

each("large prompts and output cross whole", async (t, route) => {
  const large = "x".repeat(6 * 1024 * 1024);
  let received = 0, output = 0;
  const { session } = await openRoute(t, route, scripted(async (given, options) => { received = given.command.length; options.onOutputChunk(large, "s1"); return { outcome: "done", sessionId: "s1" }; }));
  await session.drive({ ...brief(await scratch(t)), command: large }, { runtime: "claude", onOutputChunk: (chunk) => { output += chunk.length; } });
  assert.deepEqual([received, output], [large.length, large.length]);
});

// The real Claude driver in a real terminal, against a stand-in `claude`: it waits for the typed
// prompt, writes the transcript the driver watches for, answers, and exits.
const STAND_IN = `#!${process.execPath}
const fs = require("node:fs"), path = require("node:path");
const id = process.argv[process.argv.indexOf("--session-id") + 1];
process.stdin.setRawMode?.(true);
let typed = "";
process.stdin.on("data", (chunk) => {
  typed += chunk;
  if (!/[\\r\\n]$/.test(typed)) return; // an Enter typed before raw mode arrives as a newline
  const dir = path.join(process.env.CLAUDE_CONFIG_DIR, "projects", process.cwd().replace(/[^a-zA-Z0-9]/g, "-"));
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, id + ".jsonl"), JSON.stringify({ type: "user", sessionId: id }) + "\\n");
  process.stdout.write("GOT:" + typed.includes("do the work") + ":" + process.env.MARK + ":" + process.argv.includes("--model"));
  setTimeout(() => process.exit(Number(process.env.EXIT ?? 0)), 1500);
});
`;
each("the real Claude driver runs in a real terminal", async (t, route) => {
  if (process.platform === "win32") return t.skip("the stand-in is a POSIX script");
  const { realpath } = await import("node:fs/promises");
  const dir = await realpath(await scratch(t));
  const bin = path.join(dir, "bin"), cwd = path.join(dir, "work"), home = path.join(dir, "home");
  for (const folder of [bin, cwd, home]) await mkdir(folder);
  await writeFile(path.join(bin, "claude"), STAND_IN);
  await chmod(path.join(bin, "claude"), 0o755);
  const { session } = await openRoute(t, route, createSessionRuntimes);
  let output = "", captured = null, ended = null;
  const result = await session.drive(brief(cwd), { runtime: "claude", env: { PATH: `${bin}:/usr/bin:/bin`, HOME: home, CLAUDE_CONFIG_DIR: path.join(home, ".claude"), MARK: "mine" }, session: { model: "m" }, commandDelayMs: 0,
    onOutputChunk: (chunk) => { output += chunk; }, onSessionIdCaptured: (id) => { captured = id; }, onSessionEnd: (id) => { ended = id; } });
  assert.match(output, /GOT:true:mine:true/u);
  assert.equal(result.outcome, "done", JSON.stringify(result));
  assert.match(result.sessionId, /^[0-9a-f-]{36}$/u);
  assert.deepEqual([captured, ended], [result.sessionId, result.sessionId]);
});
