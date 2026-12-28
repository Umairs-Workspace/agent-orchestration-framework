// Everything a cloud run touches, on this machine: a pool of containers, a container that keeps the work
// repository, a project, and this working tree's aof, uncommitted changes included. Run in its own process:
// it sets PATH and git's SSH command for everything below it.
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { createCloudCommands } from "../../src/commands.mjs";
import { exec as realExec, said } from "../../src/exec.mjs";
import { askPool } from "./docker-pool.mjs";
import { askKeys } from "./git-host-keys.mjs";

export const IMAGE = "aof-cloud-test-vm";
export const TOKEN = "dummy-token-for-tests-only";
export const CLAUDE_VERSION = "9.9.9";
const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../../../..");

// One tree is one commit, so a machine prepared for it is still prepared for it next time.
const WHEN = "2026-01-01T00:00:00Z";

// The pool and the key commands answer in this process. Everything else is a real program.
let keyHost = null;
function exec(argv, options) {
  if (argv[0] === "docker-pool") return askPool(argv.slice(1));
  if (argv[0] === "git-host-keys") return askKeys(keyHost, argv.slice(1));
  return realExec(argv, options);
}

export async function must(argv, options) {
  const result = await exec(argv, { timeoutMs: 15 * 60_000, ...options });
  if (result.code !== 0) throw new Error(`${argv.slice(0, 4).join(" ")}: ${said(result, 12)}`);
  return result.stdout.trim();
}

// This tree as a commit of a repository of its own; the real one's index and branches are not touched.
async function snapshotAof(dir) {
  await must(["git", "clone", "-q", "--shared", "--no-checkout", repo, dir]);
  const git = (...args) => must(["git", `--git-dir=${dir}/.git`, `--work-tree=${repo}`, "-c", "user.name=t", "-c", "user.email=t@t.invalid", ...args], { cwd: repo, env: { ...process.env, GIT_AUTHOR_DATE: WHEN, GIT_COMMITTER_DATE: WHEN } });
  await git("add", "-A");
  if (await git("status", "--porcelain", "--untracked-files=no")) await git("commit", "-q", "--no-verify", "-m", "this working tree");
  await must(["git", "-C", dir, "reset", "-q", "--hard"]);
}

export async function createWorld({ project: fill = async () => {}, pace = {} } = {}) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "acw-"));
  const at = (...names) => path.join(dir, ...names);
  const label = path.basename(dir);
  await must(["docker", "build", "-q", "-t", IMAGE, here]);
  await must(["ssh-keygen", "-q", "-t", "ed25519", "-N", "", "-f", at("id")]);
  const authorizedKey = (await readFile(at("id.pub"), "utf8")).trim();
  const box = await must(["docker", "run", "-d", "--init", "--label", `aof.cloud.pool=${label}-host`, "-e", "GIT_HOST=1", "-e", `AUTHORIZED_KEY=${authorizedKey}`, "-p", "127.0.0.1::22", IMAGE]);
  const port = (await must(["docker", "port", box, "22/tcp"])).split("\n")[0].split(":").at(-1);
  const sshWords = ["-i", at("id"), "-o", "IdentitiesOnly=yes", "-o", "BatchMode=yes", "-o", "LogLevel=ERROR"];
  const hostWords = [...sshWords, "-o", "StrictHostKeyChecking=no", "-o", "UserKnownHostsFile=/dev/null"];
  process.env.GIT_SSH_COMMAND = ["ssh", ...hostWords].join(" ");
  // The operator's `claude` answers its version and nothing else, so no test can spend a real token.
  await mkdir(at("bin"));
  await writeFile(at("bin/claude"), `#!/bin/bash\n[ "$1" = --version ] && echo "${CLAUDE_VERSION} (Claude Code)"\n`);
  await chmod(at("bin/claude"), 0o755);
  process.env.PATH = `${at("bin")}${path.delimiter}${process.env.PATH}`;
  process.env.AOF_GLOBAL_HOME = at("aof-home");

  const project = at("app");
  await mkdir(project);
  const git = (...args) => must(["git", "-c", "user.name=t", "-c", "user.email=t@t.invalid", ...args], { cwd: project });
  await git("init", "-q", "-b", "main");
  await must([process.execPath, path.join(repo, "packages/core/bin/aof.mjs"), "work", "init", ".", "--runtime", "claude"], { cwd: project });
  await fill(project);
  await git("add", "-A");
  await git("commit", "-q", "--no-verify", "-m", "first");
  await snapshotAof(at("aof"));

  const poolConfig = at("pool.json");
  const writePool = (fields = {}) => writeFile(poolConfig, JSON.stringify({ pool: label, image: IMAGE, authorizedKey, identity: at("id"), gitHostPort: port, claudeVersion: CLAUDE_VERSION, ...fields }));
  await writePool();
  const pool = (...words) => ["docker-pool", poolConfig, ...words];
  keyHost = [...hostWords, `ssh://ubuntu@127.0.0.1:${port}`];
  const keys = (...words) => ["git-host-keys", ...words];
  await writeFile(at("aof.config.json"), JSON.stringify({ cloud: {
    workRepo: { url: `ssh://ubuntu@127.0.0.1:${port}/home/ubuntu/work.git`, addKey: keys("add", "{title}", "{key}"), listKeys: keys("list"), removeKey: keys("remove", "{id}") },
    claudeToken: ["echo", TOKEN],
    pool: { create: pool("create", "-Holder", "{holder}", "-Vcpu", "{vcpu}", "-Hours", "{hours}"), list: pool("list"), destroy: pool("destroy", "{id}", "-Holder", "{holder}"), ssh: [...sshWords, "ssh://ubuntu@{name}"], keepAwake: ["runner-hold", "{minutes}m"] },
  } }));

  const steps = [];
  let last = Date.now();
  const log = (line) => { steps.push([line, Date.now() - last]); last = Date.now(); if (process.env.SHOW_STEPS) console.error(`${new Date().toISOString().slice(11, 19)} ${line}`); };
  const commands = createCloudCommands({ configPath: at("aof.config.json"), cloudRoot: at("cloud"), aofSource: at("aof"), exec, log, pace });
  const containers = async () => (await must(["docker", "ps", "-aq", "--filter", `label=aof.cloud.pool=${label}`])).split("\n").filter(Boolean);
  return {
    dir, project, aof: at("aof"), git, steps, writePool, containers, sshWords, host: (command) => must(["docker", "exec", "-u", "ubuntu", "-e", "HOME=/home/ubuntu", box, "bash", "-c", `cd ~ && ${command}`]), poolCommand: async (...words) => JSON.parse(await must(pool(...words))),
    ready: async () => { for (let wait = 0; (await exec(keys("list"))).code !== 0; wait += 1) { if (wait > 60) throw new Error("the git host never answered"); await sleep(500); } },
    keys: async () => JSON.parse(await must(keys("list"))),
    container: async (vm) => must(["docker", "ps", "-aq", "--filter", `label=aof.cloud.pool=${label}`, "--filter", `label=aof.cloud.vm=${vm.id}`]),
    async verb(name, input = {}, override = null) {
      const command = commands.find((entry) => entry.id === `cloud:${name.replace(" ", "-")}`);
      const config = override ?? {};
      const result = await command.run(input, { workspace: { projectRoot: project, workDir: path.join(project, "wiki/work"), config } });
      return Object.assign(result, { text: command.cli.render(result) });
    },
    async close() {
      const mine = [...await containers(), box];
      await exec(["docker", "rm", "-f", ...mine]);
      await rm(dir, { recursive: true, force: true });
    },
  };
}
