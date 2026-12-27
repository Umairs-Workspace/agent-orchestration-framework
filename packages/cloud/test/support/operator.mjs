// The operator's machine: a project with one work item, a scripted pool, a work repository with its keys,
// and what a VM would have pushed there, pushed by the real saver.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createCloudCommands } from "../../src/commands.mjs";
import { exec as realExec } from "../../src/exec.mjs";
import { holderFor } from "../../src/pool.mjs";
import { createRecords } from "../../src/records.mjs";
import { createSaver } from "../../src/vm/save.mjs";
import { scriptedPool, vm } from "./fixtures.mjs";
import { askScriptedPool } from "./scripted-pool.mjs";

export const TOKEN = "dummy-token-for-tests-only";
export const RUN = "1227-1542-k3f9";
const REF = "01";
const here = (name) => fileURLToPath(new URL(name, import.meta.url));

export async function git(cwd, ...args) {
  const result = await realExec(["git", "-c", "user.name=t", "-c", "user.email=t@t.invalid", ...args], { cwd });
  if (result.code !== 0) throw new Error(`git ${args.join(" ")}: ${result.stderr}`);
  return result.stdout.trim();
}

export async function operator(t, { pool = {}, status = "not-started" } = {}) {
  const holder = holderFor({ project: "app", ref: REF, run: RUN });
  const scripted = await scriptedPool(t, pool === "with-vm" ? { vms: [vm({ leaseHolder: holder })] } : pool);
  const at = (...names) => path.join(scripted.dir, ...names);
  const project = at("app");
  const item = path.join(project, "wiki/work/01_chore_tidy");
  await mkdir(item, { recursive: true });
  await writeFile(path.join(item, "CHORE.md"), `---\ntype: chore\ntitle: Tidy up\nstatus: ${status}\n---\n\n# Tidy up\n`);
  await writeFile(path.join(project, "a.txt"), "one\n");
  await git(project, "init", "-q", "-b", "main");
  await git(project, "add", "-A");
  await git(project, "commit", "-qm", "first");
  await git(project, "remote", "add", "origin", "git@github.com:o/app.git");
  const [remote, origin] = [at("work.git"), at("origin.git")];
  await git(project, "clone", "-q", "--bare", project, origin);
  await git(project, "init", "-q", "--bare", remote);

  // The host's push keys, answering as a key command would.
  let keys = [];
  const askKeys = (verb, title) => {
    if (verb === "add") keys = [...keys, { id: `id-of-${title}`, title }];
    if (verb === "remove") keys = keys.filter((key) => key.id !== title);
    return verb === "add" ? `id-of-${title}\n` : JSON.stringify(keys);
  };
  const configPath = at("aof.config.json");
  await writeFile(configPath, JSON.stringify({ cloud: { workRepo: { url: remote, addKey: ["test-keys", "add", "{title}", "{key}"], listKeys: ["test-keys", "list"], removeKey: ["test-keys", "remove", "{id}"] }, claudeToken: ["echo", TOKEN], pool: scripted.commands } }));
  // GitHub is a folder here, and `gh` and `claude` are stand-ins.
  const world = { PATH: `${here("./bin")}${path.delimiter}${process.env.PATH}`, GH_SAID: at("gh-said"), GIT_CONFIG_COUNT: "1", GIT_CONFIG_KEY_0: `url.${origin}.insteadOf`, GIT_CONFIG_VALUE_0: "https://github.com/o/app.git" };
  const exec = async (argv, options = {}) => {
    if (argv[0] === "test-keys") return { code: 0, stdout: askKeys(...argv.slice(1)), stderr: "" };
    if (argv[1] === here("./scripted-pool.mjs")) {
      if (argv.includes("destroy")) await onDestroy?.();
      return askScriptedPool(argv.slice(2));
    }
    return realExec(argv, { ...options, env: { ...options.env ?? process.env, ...world } });
  };
  const cloudRoot = at("cloud");
  const said = [];
  let onDestroy = null;
  const commands = createCloudCommands({ configPath, cloudRoot, aofSource: project, exec, log: (line) => said.push(line) });
  const records = createRecords(cloudRoot);
  const base = await git(project, "rev-parse", "HEAD");
  const verb = async (name, input = {}, config = {}) => {
    const command = commands.find((entry) => entry.id === `cloud:${name}`);
    const result = await command.run(input, { workspace: { projectRoot: project, workDir: path.join(project, "wiki/work"), config } });
    return Object.assign(result, { text: command.cli.render(result) });
  };

  return {
    project, item, remote, origin, base, holder, records, said, verb, pool: scripted.state, ghSaid: () => readFile(at("gh-said"), "utf8"),
    keys: async () => keys,
    onDestroy: (action) => { onDestroy = action; },
    // A run that this machine started, and the VM side of it.
    async started({ token = TOKEN } = {}) {
      askKeys("add", `aof-cloud:${RUN}`);
      await records.write({ run: RUN, ref: REF, title: "Tidy up", project: "app", projectRoot: project, branch: "main", base, holder, startedAt: "2026-12-27T15:42:00.000Z", hours: 4, state: "started", vm: { id: "aaaaaa", name: "test-vm-aaaaaa" }, keyId: keys[0].id, seen: {} });
      const machine = at("vm");
      await git(scripted.dir, "clone", "-q", project, machine);
      const saver = createSaver({ projectDir: machine, run: RUN, remote, token, base });
      const logDir = at("vm-log");
      await mkdir(logDir, { recursive: true });
      return {
        dir: machine,
        write: (file, text) => mkdir(path.dirname(path.join(machine, file)), { recursive: true }).then(() => writeFile(path.join(machine, file), text)),
        commit: async (message) => { await git(machine, "add", "-A"); await git(machine, "commit", "-qm", message); },
        save: () => saver.save(),
        async report(fields = {}) {
          await writeFile(path.join(logDir, "loop.txt"), "line one\nline two\n");
          await writeFile(path.join(logDir, "status.json"), JSON.stringify({ run: RUN, ref: REF, state: "running", result: null, reason: null, heartbeatAt: new Date().toISOString(), work: { savedAt: new Date().toISOString(), confirmed: false, problems: [] }, ...fields }));
          return saver.saveLog(logDir);
        },
      };
    },
  };
}

export const ENDED = Object.freeze({ state: "ended", result: "done", itemStatus: "done", work: { savedAt: "2026-12-27T16:00:00.000Z", confirmed: true, problems: [] } });
