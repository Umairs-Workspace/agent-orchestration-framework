// The operator's machine: a project with one work item, a scripted pool, a work repository with its keys,
// and what a VM would have pushed there, pushed by the real saver.
import { spawn } from "node:child_process";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createCloudCommands } from "../../src/commands.mjs";
import { exec as realExec, lendTerminal } from "../../src/exec.mjs";
import { holderFor } from "../../src/pool.mjs";
import { createRecords } from "../../src/records.mjs";
import { handOver } from "../../src/vm/hand-over.mjs";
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

// What a session in Claude's cloud does on GitHub: a commit on the run's branch, `ago` minutes old. `onto` rewrites what is there.
export const SESSION = "https://claude.ai/code/session_01AbCdEf";
export async function commitThere(at, branch, message, { files = {}, ago = 0, onto = branch, date = new Date(Date.now() - ago * 60_000).toISOString() } = {}) {
  const env = { ...process.env, GIT_INDEX_FILE: path.join(at.origin, "session-index"), GIT_COMMITTER_DATE: date, GIT_AUTHOR_DATE: date };
  const run = async (args, input) => { const done = await realExec(["git", "-c", "user.name=s", "-c", "user.email=s@t.invalid", ...args], { cwd: at.origin, env, input }); if (done.code !== 0) throw new Error(`git ${args[0]}: ${done.stderr}`); return done.stdout.trim(); };
  let tree = `${onto}^{tree}`;
  if (Object.keys(files).length) {
    await run(["read-tree", onto]);
    for (const [file, text] of Object.entries(files)) {
      if (text == null) await run(["update-index", "--index-info"], `0 ${"0".repeat(40)}\t${file}\n`);
      else await run(["update-index", "--add", "--cacheinfo", `100644,${await run(["hash-object", "-w", "--stdin"], text)},${file}`]);
    }
    tree = await run(["write-tree"]);
  }
  const commit = await run(["commit-tree", await run(["rev-parse", tree]), "-p", onto, "-F", "-"], message);
  await run(["update-ref", `refs/heads/${branch}`, commit]);
  return commit;
}
export const signed = (message) => `${message}\n\nClaude-Session: ${SESSION}`;
export const ITEM = "wiki/work/01_chore_tidy/CHORE.md";
export const itemIs = (status) => `---\ntype: chore\ntitle: Tidy up\nstatus: ${status}\n---\n\n# Tidy up\n`;

export async function operator(t, { pool = {}, status = "not-started" } = {}) {
  const holder = holderFor({ project: "app", ref: REF, run: RUN });
  const scripted = await scriptedPool(t, pool === "with-vm" ? { vms: [vm({ leaseHolder: holder })] } : pool);
  const at = (...names) => path.join(scripted.dir, ...names);
  const project = at("app");
  const item = path.join(project, "wiki/work/01_chore_tidy");
  await mkdir(item, { recursive: true });
  await writeFile(path.join(item, "CHORE.md"), `---\ntype: chore\ntitle: Tidy up\nstatus: ${status}\n---\n\n# Tidy up\n`);
  await writeFile(path.join(project, "a.txt"), "one\n");
  await mkdir(path.join(project, ".claude/commands/aof"), { recursive: true });
  await writeFile(path.join(project, ".claude/commands/aof/start.md"), "Start the item.\n");
  await git(project, "init", "-q", "-b", "main");
  await git(project, "add", "-A");
  await git(project, "commit", "-qm", "first");
  await git(project, "remote", "add", "origin", "git@github.com:o/app.git");
  const [remote, origin] = [at("work.git"), at("origin.git")];
  await git(project, "clone", "-q", "--bare", project, origin);
  await git(project, "init", "-q", "--bare", remote);

  // The host's push keys, answering as a key command would.
  let keys = [];
  let [keyAnswerLost, keyListBroken] = [false, false];
  const askKeys = (verb, title) => {
    if (verb === "list" && keyListBroken) return "Warning: the host is busy\n";
    if (verb === "add") keys = [...keys, { id: `id-of-${title}`, title }];
    if (verb === "remove") keys = keys.filter((key) => key.id !== title);
    return verb === "add" ? `id-of-${title}\n` : JSON.stringify(keys);
  };
  const configPath = at("aof.config.json");
  const configure = (token) => writeFile(configPath, JSON.stringify({ cloud: { workRepo: { url: remote, addKey: ["test-keys", "add", "{title}", "{key}"], listKeys: ["test-keys", "list"], removeKey: ["test-keys", "remove", "{id}"] }, claudeToken: ["echo", token], pool: scripted.commands } }));
  await configure(TOKEN);
  // GitHub is a folder here, and `gh` and `claude` are stand-ins.
  const vmHome = at("vm-home");
  const claudeWorld = at("claude-world");
  await mkdir(path.join(claudeWorld, "home"), { recursive: true });
  const claude = (name, text) => writeFile(path.join(claudeWorld, name), text);
  await Promise.all([claude("help", "  --cloud [description|session_id|url]  Create a cloud session\n"), claude("auth.json", JSON.stringify({ loggedIn: true, authMethod: "claude.ai", email: "someone@example.invalid" })), claude("session.sh", ""), claude("may-push", "true\n"), claude("said", ""), claude("sent", ""), claude("reply.sh", `echo '{"ok":true,"session_id":"session_01AbCdEf","url":"${SESSION}"}'\n`), claude("pulls", "[]\n")]);
  const world = { VM_HOME: vmHome, CLAUDE_WORLD: claudeWorld, PATH: `${here("./bin")}${path.delimiter}${process.env.PATH}`, GH_SAID: at("gh-said"), GIT_CONFIG_COUNT: "1", GIT_CONFIG_KEY_0: `url.${origin}.insteadOf`, GIT_CONFIG_VALUE_0: "https://github.com/o/app.git" };
  const absent = new Set();
  let onLend = null;
  let onAskPulls = null;
  const exec = async (argv, options = {}) => {
    if (absent.has(argv[0])) return { code: 127, stdout: "", stderr: `${argv[0]} is not installed` };
    if (argv[0] === "gh" && argv[2] === "list") await onAskPulls?.();
    if (argv[0] === "test-keys") { const stdout = askKeys(...argv.slice(1)); return keyAnswerLost && argv[1] === "add" ? { code: 1, stdout: "", stderr: "connection reset" } : { code: 0, stdout, stderr: "" }; }
    if (argv[1] === here("./scripted-pool.mjs")) {
      if (argv.includes("destroy")) await onDestroy?.();
      if (poolAway) { poolAway = false; return { code: 3, stdout: "", stderr: "the network is down\n" }; }
      return askScriptedPool(argv.slice(2));
    }
    // The VM's hand-over runs in this process: macOS can take minutes to let a newly linked `node` start. The
    // supervisor's tests run the real script.
    if (argv[0] === "ssh" && argv.at(-1).includes("hand-over.mjs") && await stat(path.join(vmHome, "down")).then(() => false, () => true)) {
      const [runDir, projectDir] = [...argv.at(-1).matchAll(/"\$HOME\/([^"]+)"/gu)].slice(-2).map(([, name]) => path.join(vmHome, name));
      return { code: 0, stdout: JSON.stringify(await handOver(runDir, projectDir, JSON.parse(options.input))), stderr: "" };
    }
    return realExec(argv, { ...options, env: { ...options.env ?? process.env, ...world } });
  };
  const cloudRoot = at("cloud");
  const said = [];
  let onDestroy = null;
  let poolAway = false;
  let atTerminal = true;
  const lend = async (argv, options) => (await onLend?.()) ?? lendTerminal(argv, { ...options, env: { ...process.env, ...world } });
  const commands = createCloudCommands({ configPath, cloudRoot, aofSource: project, exec, lend, hasTerminal: () => atTerminal, claudeHome: path.join(claudeWorld, "home"), log: (line) => said.push(line) });
  const records = createRecords(cloudRoot);
  const base = await git(project, "rev-parse", "HEAD");
  const verb = async (name, input = {}, config = {}) => {
    const command = commands.find((entry) => entry.id === `cloud:${name.replace(" ", "-")}`);
    const result = await command.run(input, { workspace: { projectRoot: project, workDir: path.join(project, "wiki/work"), config } });
    return Object.assign(result, { text: command.cli.render(result) });
  };

  return {
    project, item, remote, origin, base, holder, records, said, verb, pool: scripted.state, ghSaid: () => readFile(at("gh-said"), "utf8"),
    keys: async () => keys,
    // The operator's Claude Code: what it answers, what it does with a session, and how it was started.
    claude, uninstall: (program) => absent.add(program), noTerminal: () => { atTerminal = false; }, onLend: (action) => { onLend = action; }, onAskPulls: (action) => { onAskPulls = action; },
    // What was sent to a session: how `claude` was asked, and the message.
    async sent() { const [, ...calls] = (await readFile(path.join(claudeWorld, "sent"), "utf8")).split(/^send\n/mu); return calls.map((call) => { const [words, ...message] = call.slice(0, -1).split("\n"); return { words, message: message.join("\n") }; }); },
    forgetPool: () => rm(configPath),
    async claudeCalls() { const [, ...calls] = (await readFile(path.join(claudeWorld, "said"), "utf8")).split(/^call\n/mu); return calls.map((call) => { const [cwd, words, ...message] = call.trimEnd().split("\n"); return { cwd, words: Number(words), message: message.join("\n") }; }); },
    branches: async () => (await git(origin, "for-each-ref", "--format=%(refname:short)", "refs/heads/aof/")).split("\n").filter(Boolean),
    onDestroy: (action) => { onDestroy = action; },
    poolIsAwayOnce: () => { poolAway = true; },
    replaceToken: () => configure("dummy-second-token-for-tests"),
    breakKeyList: (broken) => { keyListBroken = broken; },
    loseKeyAnswer: () => { keyAnswerLost = true; },
    // The pool's own view of the VM, and whether it answers.
    vmIs: async (fields) => { const state = await scripted.state(); state.vms[0] = { ...state.vms[0], ...fields }; await writeFile(at("pool.json"), JSON.stringify(state)); },
    unreachable: () => writeFile(path.join(vmHome, "down"), ""),
    reachable: () => rm(path.join(vmHome, "down")),
    // A run that this machine started, and the VM side of it.
    async started({ token = TOKEN } = {}) {
      askKeys("add", `aof-cloud:${RUN}`);
      await records.write({ run: RUN, ref: REF, title: "Tidy up", project: "app", projectRoot: project, branch: "main", base, holder, startedAt: "2026-12-27T15:42:00.000Z", hours: 4, state: "started", vm: { id: "aaaaaa", name: "test-vm-aaaaaa" }, seen: {} });
      const machine = path.join(vmHome, "work/app");
      const runDir = path.join(vmHome, ".aof-cloud/run", RUN);
      await git(scripted.dir, "clone", "-q", project, machine);
      const saver = createSaver({ projectDir: machine, run: RUN, remote, token, base });
      const logDir = path.join(runDir, "log");
      await mkdir(logDir, { recursive: true });
      return {
        dir: machine,
        logDir,
        write: (file, text) => mkdir(path.dirname(path.join(machine, file)), { recursive: true }).then(() => writeFile(path.join(machine, file), text)),
        commit: async (message) => { await git(machine, "add", "-A"); await git(machine, "commit", "-qm", message); },
        save: () => saver.save(),
        // A process that looks like the supervisor of this run, for as long as the test lasts.
        supervised() { const child = spawn("/bin/bash", ["-c", "sleep 120; :", "supervisor.mjs", runDir], { stdio: "ignore" }); t.after(() => child.kill()); return { process: child }; },
        async report(fields = {}, { push = true } = {}) {
          await writeFile(path.join(logDir, "loop.txt"), "line one\nline two\n");
          await writeFile(path.join(logDir, "status.json"), JSON.stringify({ run: RUN, ref: REF, state: "running", result: null, reason: null, heartbeatAt: new Date().toISOString(), work: { savedAt: new Date().toISOString(), confirmed: false, problems: [], unsaved: [] }, ...fields }));
          if (push) await saver.saveLog(logDir);
        },
      };
    },
  };
}

export const ENDED = Object.freeze({ state: "ended", result: "done", itemStatus: "done", work: { savedAt: "2026-12-27T16:00:00.000Z", confirmed: true, problems: [], unsaved: [] } });
