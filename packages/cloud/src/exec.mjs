// The one place this package starts a process. A program that cannot start answers like one that
// failed, so every caller reads a result and none needs a second path for a missing program.
// `onStdout` takes the output as it comes, for one too large to hold.
import { spawn } from "node:child_process";

const DEFAULT_TIMEOUT_MS = 120_000;

export function exec([program, ...args], { cwd, env = process.env, input = "", timeoutMs = DEFAULT_TIMEOUT_MS, onStdout = null } = {}) {
  return new Promise((resolve) => {
    const child = spawn(program, args, { cwd, env, stdio: ["pipe", "pipe", "pipe"], windowsHide: true });
    const out = { stdout: [], stderr: [] };
    let timedOut = false;
    const timer = setTimeout(() => { timedOut = true; child.kill("SIGKILL"); }, timeoutMs);
    const finish = (code, extra = "") => {
      clearTimeout(timer);
      const text = (name) => Buffer.concat(out[name]).toString("utf8");
      resolve({ code, timedOut, stdout: text("stdout"), stderr: `${text("stderr")}${extra}` });
    };
    child.stdout.on("data", onStdout ?? ((chunk) => out.stdout.push(chunk)));
    child.stderr.on("data", (chunk) => out.stderr.push(chunk));
    child.on("error", (error) => finish(127, error.code === "ENOENT" ? `${program} is not installed, or not on the PATH` : error.message));
    child.on("close", (code) => finish(code ?? 1, timedOut ? `\n${program} did not finish in ${Math.round(timeoutMs / 1000)} seconds` : ""));
    // A program that never reads its input closes the pipe; its exit code is the answer.
    child.stdin.on("error", () => {});
    child.stdin.end(input);
  });
}

// The last lines of what a program said, for a message to a person.
export const said = ({ stdout = "", stderr = "" }, lines = 4) =>
  (stderr.trim() || stdout.trim()).split(/\r?\n/u).slice(-lines).join("\n");
