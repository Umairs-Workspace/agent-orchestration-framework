// The one place this package starts a process. A program that cannot start answers like one that
// failed, so every caller reads a result and none needs a second path for a missing program.
// `onStdout` takes the output as it comes, for one too large to hold.
import { execFile, spawn } from "node:child_process";

const DEFAULT_TIMEOUT_MS = 120_000;
const LET_GO_MS = 5_000;

// A program that ran out of time goes with everything it started: a script runner's child would carry on
// creating a VM after its caller had given up on it. Windows ends the program alone.
function endTree(child) {
  if (process.platform === "win32") { child.kill("SIGKILL"); return; }
  execFile("ps", ["-Ao", "pid=,ppid="], { timeout: 10_000 }, (error, stdout = "") => {
    const rows = stdout.split("\n").map((line) => line.trim().split(/\s+/u).map(Number));
    // Its number may belong to a stranger once it has ended.
    const tree = child.exitCode == null && child.signalCode == null ? [child.pid] : [];
    for (const pid of tree) for (const [own, parent] of rows) if (parent === pid) tree.push(own);
    for (const pid of tree) { try { process.kill(pid, "SIGKILL"); } catch { /* it has ended */ } }
  });
}

// Hands this terminal to a program until it ends. → { code, signal }, and one that a signal ended has no code.
export function lendTerminal([program, ...args], { cwd, env = process.env } = {}) {
  return new Promise((resolve) => {
    const child = spawn(program, args, { cwd, env, stdio: "inherit" });
    child.on("error", () => resolve({ code: 127, signal: null }));
    child.on("close", (code, signal) => resolve({ code, signal }));
  });
}

export function exec([program, ...args], { cwd, env = process.env, input = "", timeoutMs = DEFAULT_TIMEOUT_MS, onStdout = null } = {}) {
  return new Promise((resolve) => {
    const child = spawn(program, args, { cwd, env, stdio: ["pipe", "pipe", "pipe"], windowsHide: true });
    const out = { stdout: [], stderr: [] };
    let timedOut = false;
    const late = () => finish(1, `\n${program} did not finish in ${Math.round(timeoutMs / 1000)} seconds`);
    let timer = setTimeout(() => {
      timedOut = true;
      endTree(child);
      // Something that left the tree may still hold the pipes. The caller is not made to wait for it.
      timer = setTimeout(() => { late(); child.stdout.destroy(); child.stderr.destroy(); }, LET_GO_MS);
    }, timeoutMs);
    const finish = (code, extra = "") => {
      clearTimeout(timer);
      const text = (name) => Buffer.concat(out[name]).toString("utf8");
      resolve({ code, timedOut, stdout: text("stdout"), stderr: `${text("stderr")}${extra}` });
    };
    child.stdout.on("data", onStdout ?? ((chunk) => out.stdout.push(chunk)));
    child.stderr.on("data", (chunk) => out.stderr.push(chunk));
    child.on("error", (error) => finish(127, error.code === "ENOENT" ? `${program} is not installed, or not on the PATH` : error.message));
    child.on("close", (code) => (timedOut ? late() : finish(code ?? 1)));
    // A program that never reads its input closes the pipe; its exit code is the answer.
    child.stdin.on("error", () => {});
    child.stdin.end(input);
  });
}

// The last lines of what a program said, for a message to a person.
export const said = ({ stdout = "", stderr = "" }, lines = 4) =>
  (stderr.trim() || stdout.trim()).split(/\r?\n/u).slice(-lines).join("\n");
