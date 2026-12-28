// A VM's insides without the VM: a home with stand-in `aof`, `claude` and `runner-hold`, a project, and a
// bare repository to push to. The supervisor under test is the real one, in a process of its own.
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { exec } from "../../src/exec.mjs";
import { createPushKey } from "../../src/push-key.mjs";
import { launch } from "../../src/vm/launch.mjs";

export const TOKEN = "dummy-token-for-tests-only";
const handOverScript = fileURLToPath(new URL("../../src/vm/hand-over.mjs", import.meta.url));
const standIns = fileURLToPath(new URL("./bin/", import.meta.url));

const git = async (cwd, ...args) => {
  const result = await exec(["git", "-c", "user.name=t", "-c", "user.email=t@t.invalid", ...args], { cwd });
  if (result.code !== 0) throw new Error(`git ${args.join(" ")}: ${result.stderr}`);
  return result.stdout.trim();
};

export async function standInVm(t, { job, itemStatus = "in-progress", questions = [], goodToken = TOKEN, pace = {}, hours = 1, leaseUntil = null } = {}) {
  const home = await mkdtemp(path.join(os.tmpdir(), "acv-"));
  const started = [];
  // The supervisor goes first: it is still writing here for a moment after its result is pushed.
  t.after(async () => {
    for (const pid of started.filter(Boolean)) {
      try { process.kill(pid, "SIGTERM"); for (let wait = 0; wait < 100; wait += 1) { process.kill(pid, 0); await sleep(50); } } catch { /* it has ended */ }
    }
    await rm(home, { recursive: true, force: true, maxRetries: 5 });
  });
  const bin = path.join(home, ".aof-cloud", "bin");
  const projectDir = path.join(home, "work", "app");
  const remote = path.join(home, "work.git");
  const runDir = path.join(home, "r");
  await mkdir(path.dirname(bin), { recursive: true });
  await symlink(standIns, bin);
  await mkdir(projectDir, { recursive: true });
  for (const [name, text] of [["job.sh", job], ["item-status", itemStatus], ["questions.json", JSON.stringify(questions)], ["good-token", goodToken]]) await writeFile(path.join(home, name), text);
  await git(home, "init", "-q", "--bare", remote);
  await git(projectDir, "init", "-q", "-b", "main");
  await writeFile(path.join(projectDir, "a.txt"), "one\n");
  await git(projectDir, "add", "-A");
  await git(projectDir, "commit", "-qm", "first");

  const run = "1227-1542-k3f9";
  const payload = { run, ref: "253/01", project: "app", home, runDir, projectDir, remote, base: await git(projectDir, "rev-parse", "HEAD"), hostKeys: [], hours, leaseUntil: leaseUntil ?? new Date(Date.now() + 86_400_000).toISOString(), keepAwake: [path.join(bin, "runner-hold"), "{minutes}m"],
    token: TOKEN, pushKey: createPushKey("test").privateKey, pace: { tickMs: 50, saveMs: 1_500, sessionsMs: 1_500, holdMs: 500, stopMs: 1_000, retryMs: 1_500, keepMs: 60_000, ...pace } };
  const branch = (name) => `refs/heads/aof/cloud/${run}/${name}`;
  const status = async () => { const { code, stdout } = await exec(["git", "show", `${branch("log")}:status.json`], { cwd: remote }); return code === 0 ? JSON.parse(stdout) : null; };
  const read = (name) => readFile(path.join(home, name), "utf8").catch(() => "");
  return {
    home, projectDir, remote, runDir, payload, status, read,
    async launch({ go = true } = {}) {
      const answer = await launch(JSON.stringify(payload), { env: { ...process.env, HOME: home } });
      started.push(answer.pid);
      if (answer.ok && go) await writeFile(path.join(runDir, "go"), "");
      return answer;
    },
    handOver: async (token = null) => JSON.parse((await exec([process.execPath, handOverScript, runDir, projectDir], { input: JSON.stringify({ run, ref: payload.ref, base: payload.base, token }) })).stdout),
    show: async (name, file) => (await exec(["git", "show", `${branch(name)}:${file}`], { cwd: remote })).stdout,
    files: async (name) => (await exec(["git", "ls-tree", "-r", "--name-only", branch(name)], { cwd: remote })).stdout,
    async until(test, what, ms = 40_000) {
      for (const end = Date.now() + ms; Date.now() < end; await sleep(500)) { const value = await test(); if (value) return value; }
      throw new Error(`never happened: ${what}\n${await read("r/log/supervisor.txt")}`);
    },
  };
}
