// The one process that owns a run on its VM (ADR-006): it starts the item, saves, keeps the VM awake, keeps
// time, and reports a result. It holds the run's two secrets in memory and nowhere else (ADR-007).
import { spawn } from "node:child_process";
import { closeSync, existsSync, openSync } from "node:fs";
import { cp, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { exec, said } from "../exec.mjs";
import { fill } from "../pool.mjs";
import { createSaver } from "./save.mjs";

const MINUTE = 60_000;
const SIGN_IN_WORD = "AOF_CLOUD_OK";
// A hold outlives its renewals by enough to ride out a slow hour, and no more: a dead supervisor must not keep a VM.
const HOLD_MINUTES = 90;
const PACE = Object.freeze({ tickMs: 2_000, saveMs: 2 * MINUTE, sessionsMs: 10 * MINUTE, holdMs: 10 * MINUTE, stopMs: 5 * MINUTE, retryMs: 2 * MINUTE, goMs: 5 * MINUTE, keepMs: 12 * 60 * MINUTE });

const chunks = [];
for await (const chunk of process.stdin) chunks.push(chunk);
const { token, pushKey, ...run } = JSON.parse(Buffer.concat(chunks));
const pace = { ...PACE, ...run.pace };
const logDir = path.join(run.runDir, "log");
const loopLog = path.join(logDir, "loop.txt");
const agentSocket = path.join(run.runDir, "agent.sock");
const jobPath = [`${run.home}/.aof-cloud/bin`, `${run.home}/.aof-cloud/project-node/bin`, process.env.PATH].join(":");
const withoutToken = (text) => String(text).replaceAll(token, "[token removed]");
const log = (line) => process.stdout.write(`${new Date().toISOString()} ${withoutToken(line)}\n`);

const startedAt = Date.now();
const at = (ms) => new Date(ms).toISOString();
const status = { job: null, heldToken: false, run: run.run, ref: run.ref, project: run.project, state: "starting", result: null, reason: null, startedAt: at(startedAt), until: at(startedAt + run.hours * 60 * MINUTE), work: { savedAt: null, confirmed: false, problems: [], unsaved: [] } };

// The job is given the Claude token and not the push key. It runs as the same user, so it could find the key's
// agent if it went looking (ADR-007).
const gitEnv = { ...process.env, SSH_AUTH_SOCK: agentSocket, GIT_SSH_COMMAND: `ssh -a -x -o BatchMode=yes -o ConnectTimeout=20 -o ServerAliveInterval=15 -o ServerAliveCountMax=8 -o UserKnownHostsFile=${path.join(run.runDir, "known_hosts")} -o StrictHostKeyChecking=${run.hostKeys.length ? "yes" : "accept-new"}` };
const jobEnv = { ...process.env, PATH: jobPath, CLAUDE_CODE_OAUTH_TOKEN: token };
const saver = createSaver({ projectDir: run.projectDir, run: run.run, remote: run.remote, token, base: run.base, env: gitEnv });
const aof = (...args) => exec(["aof", ...args], { cwd: run.projectDir, env: { ...process.env, PATH: jobPath } });

async function keepAwake(minutes) {
  const result = await exec(fill(run.keepAwake, { minutes: String(minutes) }));
  if (result.code !== 0) log(`the VM could not be kept awake: ${said(result)}`);
}

// A disk that is full, or a log folder that has gone, must not end the run: the work still has to be saved.
async function writeStatus(fields = {}) {
  Object.assign(status, fields, { heartbeatAt: at(Date.now()) });
  const file = path.join(logDir, "status.json");
  try {
    await mkdir(logDir, { recursive: true });
    await writeFile(`${file}.new`, withoutToken(JSON.stringify(status, null, 2)));
    await rename(`${file}.new`, file);
  } catch (error) { log(`the status could not be written: ${error.message}`); }
}

async function lastLine() {
  const text = await readFile(loopLog, "utf8").catch(() => "");
  // The token goes before the line is cut: half a token would pass every search for it.
  return withoutToken(text.trimEnd().split("\n").at(-1) ?? "").slice(0, 300);
}

let sessionsAt = 0;
async function saveAll({ sessions = false } = {}) {
  const work = await saver.save();
  if (work.problems.length) log(work.problems.join("\n"));
  if (sessions || Date.now() - sessionsAt >= pace.sessionsMs) {
    sessionsAt = Date.now();
    await cp(path.join(os.homedir(), ".claude", "projects"), path.join(logDir, "transcripts"), { recursive: true, force: true }).catch((error) => { if (error.code !== "ENOENT") log(error.message); });
  }
  // This outlives the token: once that has been replaced, nobody could search the work for the old one.
  if (work.secret) status.heldToken = true;
  await writeStatus({ doing: await lastLine(), work: { savedAt: work.ok ? at(Date.now()) : status.work.savedAt, confirmed: false, problems: work.problems, unsaved: work.unsaved } });
  const logged = await saver.saveLog(logDir);
  if (logged.problems.length) log(logged.problems.join("\n"));
  return { ok: work.ok && logged.ok, secret: work.secret || logged.redacted };
}

async function openAgent() {
  await rm(agentSocket, { force: true });
  await writeFile(path.join(run.runDir, "known_hosts"), run.hostKeys.map((line) => `${line}\n`).join(""));
  const agent = spawn("ssh-agent", ["-D", "-a", agentSocket], { stdio: "ignore" });
  agent.on("error", (error) => log(`ssh-agent: ${error.message}`));
  // The key lives exactly as long as this process does.
  process.once("exit", () => agent.kill());
  for (let wait = 0; !existsSync(agentSocket) && wait < 50; wait += 1) await sleep(100);
  const added = await exec(["ssh-add", "-q", "-"], { env: gitEnv, input: pushKey });
  if (added.code !== 0) throw new Error(`the push key was not accepted: ${said(added)}`);
}

// Two things only a real try can show: that the token signs in, and that this VM can push.
async function prove() {
  let step = "claude-sign-in";
  try {
    const answer = await exec(["claude", "-p", `Reply with exactly: ${SIGN_IN_WORD}`], { cwd: run.runDir, env: jobEnv, timeoutMs: 3 * MINUTE });
    if (answer.code !== 0 || !answer.stdout.includes(SIGN_IN_WORD)) throw new Error(said(answer) || "Claude did not answer");
    step = "first-push";
    await writeStatus();
    const saved = await saver.save();
    const logged = await saver.saveLog(logDir);
    const confirmed = await saver.confirm();
    if (!saved.ok || !logged.ok || !confirmed.ok) throw new Error([...saved.problems, ...logged.problems, ...confirmed.problems][0]);
    return { ok: true };
  } catch (error) { return { ok: false, step, error: withoutToken(error.message) }; }
}

// What the item itself says, never an exit code: `aof work start` exits 0 when it halts.
async function verdict({ stoppedBy, secret }) {
  const rows = JSON.parse((await aof("work", "find", run.ref, "--json")).stdout || "[]");
  const item = rows.find((row) => row.ref === run.ref);
  const questions = JSON.parse((await aof("work", "questions", "--json")).stdout || "[]").filter((row) => row.ref === run.ref || row.ref?.startsWith(`${run.ref}/`));
  const itemStatus = item?.status ?? null;
  if (secret) return { itemStatus, result: "needs-you", reason: "The Claude token turned up in the work or its logs. Cancel that token. What held it was not pushed." };
  if (itemStatus === "done") return { itemStatus, result: "done", reason: null };
  if (stoppedBy) return { itemStatus, result: "stopped", reason: stoppedBy };
  if (questions.length) return { itemStatus, result: "needs-you", reason: `${questions.length} question${questions.length === 1 ? " is" : "s are"} waiting: ${questions[0].question ?? "aof work questions shows it"}` };
  return { itemStatus, result: "needs-you", reason: `The loop ended with the item ${itemStatus ?? "missing"}. Its last line: ${await lastLine()}` };
}

function startJob() {
  const out = openSync(loopLog, "a");
  const [program, ...args] = ["aof", "work", "start", run.ref, "--autonomous"];
  const child = spawn(program, args, { cwd: run.projectDir, env: jobEnv, detached: true, stdio: ["ignore", out, out] });
  closeSync(out);
  const started = { ended: false, pid: child.pid ?? null, kill: (signal) => { try { process.kill(-child.pid, signal); } catch (error) { if (error.code !== "ESRCH") log(error.message); } } };
  // Work that nobody saves any more must not go on.
  process.once("exit", () => started.kill("SIGKILL"));
  child.on("error", (error) => { log(`the item could not be started: ${error.message}`); started.ended = true; });
  child.on("exit", (code, signal) => { log(`the loop ended (${signal ?? code})`); started.ended = true; });
  return started;
}

let job = null;
async function main() {
  await mkdir(logDir, { recursive: true });
  await keepAwake(HOLD_MINUTES);
  let ready;
  try { await openAgent(); ready = await prove(); } catch (error) { ready = { ok: false, step: "first-push", error: error.message }; }
  if (!ready.ok) log(`${ready.step}: ${ready.error}`);
  const answer = ready.ok ? { ok: true, pid: process.pid } : ready;
  if (process.connected) process.send(answer, () => {});
  if (!ready.ok) return;
  // The operator's machine says go once it has the answer. If the connection broke instead, that machine has
  // reported a set-up that failed, and work that nobody knows of must not start.
  const go = path.join(run.runDir, "go");
  for (const until = Date.now() + pace.goMs; !existsSync(go) && Date.now() < until;) await sleep(Math.min(pace.tickMs, 500));
  // Making the file itself is how it gives up: from then on the other side cannot, and hears that it was too late.
  if (await writeFile(go, "", { flag: "wx" }).then(() => true, (error) => error.code !== "EEXIST")) { log("nobody said go, so the item was not started"); await keepAwake(0); return; }

  job = startJob();
  await writeStatus({ state: "running", job: job.pid });
  const limitAt = startedAt + run.hours * 60 * MINUTE;
  const due = { save: Date.now() + pace.saveMs, hold: Date.now() + pace.holdMs, press: 0 };
  // Stopping escalates: ask the loop to finish its step, ask again to end it now, then end its processes.
  const press = [() => aof("work", "stop", run.ref), () => aof("work", "stop", run.ref), () => job.kill("SIGTERM"), () => job.kill("SIGKILL")];
  let stoppedBy = null;
  let secret = false;
  while (!job.ended) {
    await sleep(pace.tickMs);
    const now = Date.now();
    if (stoppedBy == null) {
      if (existsSync(path.join(run.runDir, "stop"))) stoppedBy = "You asked it to stop.";
      else if (now >= limitAt) stoppedBy = `It reached its limit of ${run.hours} hours.`;
      else if (secret) stoppedBy = "The Claude token turned up in the work.";
      if (stoppedBy) { log(stoppedBy); await writeStatus({ state: "stopping" }); }
    }
    if (stoppedBy && now >= due.press && press.length) { due.press = now + pace.stopMs; await press.shift()(); }
    if (now >= due.hold) { due.hold = now + pace.holdMs; await keepAwake(HOLD_MINUTES); }
    if (now >= due.save) { secret = (await saveAll()).secret || secret; due.save = Date.now() + pace.saveMs; }
  }
  // Whatever the loop started and left behind would go on changing the tree under the last save.
  job.kill("SIGTERM");

  secret = (await saveAll({ sessions: true })).secret || secret;
  const outcome = await verdict({ stoppedBy, secret }).catch((error) => ({ itemStatus: null, result: "needs-you", reason: `The item could not be read: ${error.message}` }));
  // Past the lease the pool may give the VM to someone else, so nothing later than that is promised.
  const keepUntil = Math.min(Date.now() + pace.keepMs, Date.parse(run.leaseUntil));
  for (;;) {
    const saved = await saver.save();
    if (saved.secret) status.heldToken = true;
    const confirmed = await saver.confirm();
    await writeStatus({ state: "ended", endedAt: status.endedAt ?? at(Date.now()), ...outcome, work: { savedAt: saved.ok ? at(Date.now()) : status.work.savedAt, confirmed: confirmed.ok, problems: [...new Set([...saved.problems, ...confirmed.problems])], unsaved: saved.unsaved, ...(confirmed.ok ? {} : { fetchBy: at(keepUntil) }) } });
    const logged = await saver.saveLog(logDir);
    if (confirmed.ok && logged.ok) { log(`ended: ${outcome.result}`); break; }
    // Work that cannot be pushed, because it holds the token or for any other reason, waits here to be fetched.
    if (Date.now() >= keepUntil) break;
    log("the last push is not confirmed; trying again");
    await keepAwake(HOLD_MINUTES);
    await sleep(pace.retryMs);
  }
  // Nothing is left to do here: with the hold gone, the VM stops itself when it has been quiet.
  await keepAwake(0);
}

for (const signal of ["SIGTERM", "SIGINT"]) process.once(signal, () => process.exit(1));
let code = 0;
await main().catch(async (error) => {
  log(error.stack);
  code = 1;
  job?.kill("SIGKILL");
  await saveAll();
  await writeStatus({ state: "ended", endedAt: at(Date.now()), result: "needs-you", reason: `The supervisor failed: ${error.message}` });
  await saver.saveLog(logDir);
});
process.exit(code);
