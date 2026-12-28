// `aof cloud vm check`: is this machine ready to start a run on a pool VM? It creates nothing.
import { access, constants } from "node:fs/promises";
import path from "node:path";
import { commandError } from "@aof/contracts/error";
import { exec as defaultExec } from "./exec.mjs";

async function onPath(program, env = process.env) {
  const candidates = program.includes(path.sep) ? [program] : (env.PATH ?? "").split(path.delimiter).filter(Boolean).map((dir) => path.join(dir, program));
  for (const file of candidates) if (await access(file, constants.X_OK).then(() => true, () => false)) return true;
  return false;
}

export async function readToken(command, { exec = defaultExec } = {}) {
  const result = await exec(command);
  const token = result.stdout.trim();
  // What the command printed is never repeated, whatever it was.
  if (result.code !== 0 || token === "") throw commandError(`The command in cloud.claudeToken printed no token (exit ${result.code}).`, "cloud-no-token", 409);
  if (/\s/u.test(token)) throw commandError("The command in cloud.claudeToken printed more than a token.", "cloud-no-token", 409);
  return token;
}

// The aof this machine runs, as a commit that can be sent (ADR-005).
export async function aofCommit(aofSource, { exec = defaultExec } = {}) {
  const git = async (...args) => exec(["git", "-C", aofSource, ...args]);
  const head = await git("rev-parse", "--verify", "HEAD^{commit}");
  if (aofSource == null || head.code !== 0) throw commandError("A cloud run sends this machine's aof to the VM, so aof must run from its git checkout. This one does not.", "cloud-aof-not-a-checkout", 409);
  const changed = (await git("status", "--porcelain", "--", "packages", "scripts", "package.json", "yarn.lock")).stdout.trim();
  return { commit: head.stdout.trim(), uncommitted: changed === "" ? 0 : changed.split("\n").length };
}

export async function runCheck({ setting, pool, workRepository, aofSource, exec = defaultExec }) {
  const row = async (id, look) => {
    try { return { id, ok: true, detail: await look() }; } catch (error) { return { id, ok: false, detail: error.message }; }
  };
  const fail = (message) => { throw new Error(message); };
  const checks = await Promise.all([
    row("programs", async () => {
      const wanted = [...new Set(["git", "ssh", ...(typeof setting.workRepo === "string" ? ["gh"] : []), setting.pool.list[0], ...setting.pool.requires])];
      const absent = [];
      for (const program of wanted) if (!await onPath(program)) absent.push(program);
      return absent.length ? fail(`not on the PATH: ${absent.join(", ")}`) : wanted.join(", ");
    }),
    row("pool", async () => {
      const { vms, caps } = await pool.list();
      return `it answers: ${vms.length}${caps?.maxVms ? ` of ${caps.maxVms}` : ""} VMs exist`;
    }),
    row("work-repository", async () => {
      const problems = await workRepository.problems();
      return problems.length ? fail(`${workRepository.label}: ${problems.join("; ")}`) : workRepository.label;
    }),
    row("claude-token", async () => { await readToken(setting.claudeToken, { exec }); return "the command prints one. Only a real call on a VM proves it works"; }),
    row("aof-source", async () => {
      const { commit, uncommitted } = await aofCommit(aofSource, { exec });
      return `${commit.slice(0, 10)}${uncommitted ? `, without ${uncommitted} uncommitted change${uncommitted === 1 ? "" : "s"}` : ""}`;
    }),
  ]);
  return { ok: checks.every((check) => check.ok), checks };
}

