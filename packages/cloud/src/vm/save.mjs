// Saving the work (ADR-004). A save turns each working tree into a commit and pushes it to the run's own
// branches: `main`, one `lane-<name>` per linked worktree, and `log`. It never moves HEAD, the index or a
// branch the loop uses, and it never rewrites what it pushed: each save descends from the one before.
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, open, readdir, realpath, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createTestRecord } from "@aof/work/testing/record";
import { exec as defaultExec, said } from "../exec.mjs";
import { commitsHoldToken } from "../find-token.mjs";

export const SAVED = "refs/aof/cloud/saved/";
// A save names the commit the working tree stood on, so what the loop committed can be told from what it had not.
export const HEAD_TRAILER = "Aof-Head";
const GIT_TIMEOUT_MS = 5 * 60_000;
// A log file is for reading later. GitHub refuses a file over 100 MB, and the end is the part that matters.
const LOG_FILE_LIMIT = 5 * 1024 * 1024;
const REMOVED = "[token removed]";
// Nobody at a keyboard made these commits, and they should not say that somebody did.
export const IDENTITY = Object.freeze({ GIT_AUTHOR_NAME: "aof cloud", GIT_AUTHOR_EMAIL: "aof-cloud@localhost", GIT_COMMITTER_NAME: "aof cloud", GIT_COMMITTER_EMAIL: "aof-cloud@localhost" });

export const branchPrefix = (run) => `aof/cloud/${run}/`;
const slug = (text) => text.replace(/[^A-Za-z0-9_-]+/gu, "-").replace(/^-+|-+$/gu, "") || "unnamed";

export function createSaver({ projectDir, run, remote, token, base, env = process.env, exec = defaultExec }) {
  const lanes = new Map();
  // What the operator sent holds no VM secret, and what was pushed has been searched already.
  const searched = new Set([base]);
  let last = { ok: false };

  const call = (args, options = {}) => exec(["git", "-c", "core.hooksPath=/dev/null", "-c", "gc.auto=0", ...args], { cwd: projectDir, timeoutMs: GIT_TIMEOUT_MS, ...options, env: { ...env, GIT_TERMINAL_PROMPT: "0", ...IDENTITY, ...options.env } });
  async function git(args, options) {
    const result = await call(args, options);
    if (result.code !== 0) throw new Error(`git ${args[0]}: ${said(result)}`);
    return result.stdout.trim();
  }
  const { treeKey } = createTestRecord({
    runBounded: async ({ args, cwd, env: extra }) => {
      const { code, stdout } = await call(args, { cwd, env: extra });
      return { outcome: "exited", exitCode: code, stdout };
    },
  });
  async function treeOf(dir, extra = {}) {
    const answer = await treeKey({ projectRoot: dir, env: { ...env, ...extra } });
    if (!answer.ok) throw new Error(answer.reason);
    return answer.key;
  }
  const isAncestor = async (older, newer) => (await call(["merge-base", "--is-ancestor", older, newer])).code === 0;

  async function savedRefs() {
    const rows = await git(["for-each-ref", "--format=%(refname) %(objectname)", SAVED]);
    return new Map(rows.split("\n").filter(Boolean).map((row) => { const [name, commit] = row.split(" "); return [name.slice(SAVED.length), commit]; }));
  }
  async function pushedRefs() {
    const rows = await git(["ls-remote", "--heads", remote, `refs/heads/${branchPrefix(run)}*`]);
    return new Map(rows.split("\n").filter(Boolean).map((row) => { const [commit, name] = row.split(/\s+/u); return [name.slice(`refs/heads/${branchPrefix(run)}`.length), commit]; }));
  }

  const holdsToken = (commit) => commitsHoldToken({ git, token, commits: [commit], known: searched });

  function laneName(dir) {
    if (!lanes.has(dir)) {
      const plain = `lane-${slug(path.basename(dir))}`;
      const taken = [...lanes.values()].includes(plain);
      lanes.set(dir, taken ? `${plain}-${createHash("sha256").update(dir).digest("hex").slice(0, 6)}` : plain);
    }
    return lanes.get(dir);
  }

  // What there is to save now: the main checkout, each linked worktree, and any branch whose worktree has
  // gone while it still holds commits that no save has.
  async function sources(problems) {
    const main = await realpath(projectDir);
    const found = [];
    const living = new Set();
    for (const block of (await git(["worktree", "list", "--porcelain"])).split(/\n\n+/u)) {
      const field = (name) => new RegExp(`^${name} (.+)$`, "mu").exec(block)?.[1];
      const dir = field("worktree");
      if (dir == null) continue;
      const here = await realpath(dir).catch(() => null);
      if (here == null || !await stat(path.join(here, ".git")).then(() => true, () => false)) {
        if (here != null) problems.push(`${dir}: its link to the repository is broken, so only its commits are saved`);
        continue;
      }
      if (field("branch")) living.add(field("branch"));
      found.push({ name: here === main ? "main" : laneName(here), dir: here });
    }
    const known = [base, ...(await savedRefs()).values()];
    for (const row of (await git(["for-each-ref", "--format=%(refname) %(objectname)", "refs/heads"])).split("\n").filter(Boolean)) {
      const [ref, commit] = row.split(" ");
      if (living.has(ref)) continue;
      if (await git(["rev-list", "--max-count=1", commit, "--not", ...known]) !== "") found.push({ name: `lane-${slug(ref.slice("refs/heads/".length))}`, commit });
    }
    return found;
  }

  // Record one tree as the next save of `name`. → the commit, or null when nothing changed.
  async function record(name, tree, head) {
    const previous = (await savedRefs()).get(name) ?? null;
    const headTree = head && await git(["rev-parse", `${head}^{tree}`]);
    let commit;
    if (previous && await git(["rev-parse", `${previous}^{tree}`]) === tree && (!head || await isAncestor(head, previous))) return null;
    // A clean tree whose commit follows the last save is that commit, with nothing added.
    if (headTree === tree && (!previous || await isAncestor(previous, head))) commit = head;
    else {
      const parents = [previous, head].filter((parent, index, all) => parent && all.indexOf(parent) === index);
      const kept = previous && head && await isAncestor(head, previous) ? [previous] : parents;
      commit = await git(["commit-tree", tree, ...kept.flatMap((parent) => ["-p", parent]), "-m", `aof cloud: save ${run} ${name}`, ...(head ? ["-m", `${HEAD_TRAILER}: ${head}`] : [])]);
    }
    if (name.includes(token) || await holdsToken(commit)) return { secret: true };
    await git(["update-ref", `${SAVED}${name}`, commit]);
    return { commit };
  }

  // Send every save the work repository does not have. One branch that is refused does not stop the rest.
  async function push(names, problems) {
    const refs = await savedRefs();
    const waiting = [];
    let remoteHas;
    try { remoteHas = await pushedRefs(); } catch (error) { problems.push(`${names.join(", ")} could not be pushed: ${error.message}`); return []; }
    for (const name of names) if (refs.has(name) && refs.get(name) !== remoteHas.get(name)) waiting.push(name);
    if (waiting.length === 0) return [];
    const result = await call(["push", "--porcelain", "--no-verify", remote, ...waiting.map((name) => `${refs.get(name)}:refs/heads/${branchPrefix(run)}${name}`)]);
    const refused = new Set();
    if (result.code !== 0) {
      const answered = result.stdout.split("\n").filter((line) => line.includes("\t"));
      for (const name of waiting) {
        const line = answered.find((entry) => entry.split("\t")[1]?.endsWith(`:refs/heads/${branchPrefix(run)}${name}`));
        if (line == null || line.startsWith("!")) refused.add(name);
      }
      problems.push(`${[...refused].join(", ")} could not be pushed: ${said(result)}`);
    }
    const sent = waiting.filter((name) => !refused.has(name));
    for (const name of sent) searched.add(refs.get(name));
    return sent;
  }

  return Object.freeze({
    // → { ok, pushed: [names], problems: [text], secret }. It never throws: the work carries on.
    async save() {
      const problems = [];
      let secret = false;
      let pushed = [];
      try {
        for (const { name, dir, commit } of await sources(problems)) {
          try {
            const head = commit ?? await git(["rev-parse", "--verify", "HEAD"], { cwd: dir });
            const saved = await record(name, commit ? await git(["rev-parse", `${commit}^{tree}`]) : await treeOf(dir), head);
            if (saved?.secret) { secret = true; problems.push(`${name === "main" ? name : "a lane"} holds the Claude token, so it was not pushed`); }
          } catch (error) { problems.push(`${name} could not be saved: ${error.message}`); }
        }
        pushed = await push([...(await savedRefs()).keys()].filter((name) => name !== "log"), problems);
      } catch (error) { problems.push(`nothing could be saved: ${error.message}`); }
      const clean = problems.map((problem) => problem.replaceAll(token, REMOVED));
      last = { ok: clean.length === 0, pushed, problems: clean, secret };
      return last;
    },

    // Push the folder as the `log` branch. A log is worth more with the token cut out than not at all.
    async saveLog(dir) {
      const problems = [];
      let redacted = false;
      let pushed = [];
      const copy = await mkdtemp(path.join(os.tmpdir(), "aof-cloud-log-"));
      try {
        for (const entry of await readdir(dir, { recursive: true, withFileTypes: true })) {
          if (!entry.isFile()) continue;
          const file = path.join(entry.parentPath, entry.name);
          const target = path.join(copy, path.relative(dir, file).replaceAll(token, REMOVED));
          const text = await tailOf(file);
          const clean = text.replaceAll(token, REMOVED);
          redacted ||= clean !== text;
          await mkdir(path.dirname(target), { recursive: true });
          await writeFile(target, clean);
        }
        const gitDir = await git(["rev-parse", "--path-format=absolute", "--git-dir"]);
        await record("log", await treeOf(copy, { GIT_DIR: gitDir, GIT_WORK_TREE: copy }), null);
        pushed = await push(["log"], problems);
      } catch (error) { problems.push(`the log could not be saved: ${error.message}`); } finally { await rm(copy, { recursive: true, force: true }); }
      return { ok: problems.length === 0, pushed, problems: problems.map((problem) => problem.replaceAll(token, REMOVED)), redacted };
    },

    // Is the last save, whole, in the work repository? Read from there, not remembered.
    async confirm() {
      if (!last.ok) return { ok: false, problems: last.problems ?? [] };
      try {
        const [here, there] = [await savedRefs(), await pushedRefs()];
        const missing = [...here].filter(([name, commit]) => name !== "log" && there.get(name) !== commit).map(([name]) => name);
        return { ok: missing.length === 0 && here.has("main"), problems: missing.map((name) => `${name} is not in the work repository`), branches: Object.fromEntries(there) };
      } catch (error) { return { ok: false, problems: [error.message.replaceAll(token, REMOVED)] }; }
    },
  });
}

async function tailOf(file) {
  const handle = await open(file);
  try {
    const { size } = await handle.stat();
    const length = Math.min(size, LOG_FILE_LIMIT);
    const { buffer, bytesRead } = await handle.read(Buffer.alloc(length), 0, length, size - length);
    const text = buffer.subarray(0, bytesRead).toString("utf8");
    return size > length ? text.slice(text.indexOf("\n") + 1) : text;
  } finally { await handle.close(); }
}
