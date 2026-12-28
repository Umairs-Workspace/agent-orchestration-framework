// The operator's machine drives a VM over SSH (ADR-001). No agent, port or variable of the operator's goes
// with it, and a VM's host key is kept with its run: a new machine must not touch ~/.ssh/known_hosts.
import { commandError } from "@aof/contracts/error";
import { exec as defaultExec, said } from "./exec.mjs";
import { fill } from "./pool.mjs";

export const quote = (word) => `'${String(word).replaceAll("'", "'\\''")}'`;

export function openMachine({ ssh, vm, knownHosts, exec = defaultExec }) {
  const words = fill(ssh, vm);
  const destination = words.pop();
  const options = [...words, "-a", "-x", "-o", "BatchMode=yes", "-o", "ConnectTimeout=20", "-o", "ServerAliveInterval=15", "-o", "ServerAliveCountMax=8",
    "-o", "StrictHostKeyChecking=accept-new", "-o", `UserKnownHostsFile=${knownHosts}`, "-o", "ClearAllForwardings=yes", "-o", "SendEnv=-*"];
  const origin = destination.startsWith("ssh://") ? destination : `ssh://${destination}`;

  const call = (command, settings) => exec(["ssh", ...options, destination, command], settings);
  async function run(script, { args = [], timeoutMs } = {}) {
    const result = await call(`bash -s -- ${args.map(quote).join(" ")}`, { input: script, timeoutMs });
    if (result.code !== 0) throw commandError(said(result, 8) || `it exited ${result.code}`, "cloud-machine", 409);
    return result.stdout.trim();
  }
  async function git(cwd, args, timeoutMs = 15 * 60_000) {
    const result = await exec(["git", "-c", "core.hooksPath=/dev/null", ...args], { cwd, timeoutMs, env: { ...process.env, GIT_SSH_COMMAND: ["ssh", ...options].map(quote).join(" ") } });
    if (result.code !== 0) throw commandError(`git ${args[0]}: ${said(result)}`, "cloud-machine", 409);
    return result.stdout.trim();
  }
  return Object.freeze({
    call,
    run,
    destination,
    // The ref is this machine's mailbox there. An image may come with an older, unrelated one, so it is replaced.
    push: (cwd, commit, dir) => git(cwd, ["push", "--quiet", "--no-verify", `${origin}${dir}`, `+${commit}:refs/aof/cloud/sent`]),
    fetch: (cwd, dir, refspec) => git(cwd, ["-c", "fetch.fsckObjects=true", "fetch", "--quiet", "--no-tags", "--no-write-fetch-head", `${origin}${dir}`, refspec]),
  });
}
