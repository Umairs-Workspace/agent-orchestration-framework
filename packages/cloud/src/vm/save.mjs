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

  const call = (args, options = {}) => exec(["git", "--no-optional-locks", "-c", "core.hooksPath=/dev/null", "-c", "gc.auto=0", "-c", "add.ignoreErrors=true", ...args], { cwd: projectDir, timeoutMs: GIT_TIMEOUT_MS, ...options, env: { ...env, GIT_TERMINAL_PROMPT: "0", LC_ALL: "C", ...IDENTITY, ...options.env } });
  async function git(args, options) {
    const result = await call(args, options);
    if (result.code !== 0) throw new Error(`git ${args[0]}: ${said(result)}`);
    return result.stdout.trim();
  }
  // One file that git cannot read must not cost the rest of the tree: git adds what it can and exits 1. A folder it
  // cannot open is only a warning to it, and it exits 0.
  let skipped = [];
  const { treeKey } = createTestRecord({
    runBounded: async ({ args, cwd, env: extra }) => {
      const { code, stdout, stderr } = await call(args, { cwd, env: extra });
      const partly = args[0] === "add" && code === 1;
      if (args[0] === "add") skipped = stderr.split("\n").filter((line) => /^error: |could not open directory/u.test(line)).map((line) => line.replace(/^(error|warning): /u, ""));
      if (partly && skipped.length === 0) skipped = [stderr.trim() || "git could not add everything"];
      return { outcome: "exited", exitCode: partly ? 0 : code, stdout };
    },
  });
  // → { tree, skipped }: what git would commit now, and what it could not take in.
  async function treeOf(dir, extra = {}) {
    skipped = [];
    const answer = await treeKey({ projectRoot: dir, env: { ...env, ...extra } });
    if (!answer.ok) throw new Error(answer.reason);
    return { tree: answer.key, skipped };
  }
  // What a save has only a pointer to: a commit of a repository inside the work, and a file kept by Git LFS. Neither
  // is sent from here. It is read from the save itself, so it is said again by whoever looks next. What the operator
  // sent holds its own pointers, and those are theirs. → [{ inside, problem }]; `inside` is a repository's.
  const pointers = new Map();
  async function pointersIn(commit) {
    if (pointers.has(commit)) return pointers.get(commit);
    const found = [];
    const small = [];
    // A stash keeps new files in a commit beside its own.
    const beside = (await call(["rev-parse", "--verify", "--quiet", `${commit}^3`])).stdout.trim();
    for (const at of [commit, beside].filter(Boolean)) {
      const rows = (await git(["diff", "--raw", "--no-abbrev", "--no-renames", "--diff-filter=d", "-z", base, at])).split("\0");
      for (let row = 0; row + 1 < rows.length; row += 2) {
        const [, mode, , blob] = rows[row].split(" ");
        if (mode === "160000") found.push({ inside: true, problem: `${rows[row + 1]} is a git repository of its own, and a save has only the name of its commit` });
        else small.push([blob, rows[row + 1]]);
      }
    }
    // A pointer is a few lines long. Only what is that short is read, and all of it by one git.
    const sizes = small.length ? (await git(["cat-file", "--batch-check=%(objectsize)"], { input: small.map(([blob]) => `${blob}\n`).join("") })).split("\n") : [];
    const short = small.filter((_, at) => Number(sizes[at]) < 1024);
    const texts = short.length ? await git(["cat-file", "--batch"], { input: short.map(([blob]) => `${blob}\n`).join("") }) : "";
    const lfs = new Set([...texts.matchAll(/^([0-9a-f]{40,64}) blob \d+\nversion https:\/\/git-lfs\.github\.com\/spec\//gmu)].map(([, blob]) => blob));
    // One that was sent and has only moved is still the operator's.
    const sent = lfs.size ? await git(["ls-tree", "-r", base]) : "";
    for (const [blob, name] of short) if (lfs.has(blob) && !sent.includes(` ${blob}\t`)) found.push({ inside: false, problem: `${name} is kept by Git LFS, and a save has only a pointer to it` });
    pointers.set(commit, found);
    return found;
  }
  // A submodule that was sent is fine for as long as nothing in it has changed. A commit in it changes its pointer.
  async function changedInside(dir) {
    const changed = [];
    for (const row of (await git(["ls-tree", "-r", "-z", base])).split("\0")) {
      const inside = row.startsWith("160000 ") ? path.join(dir, row.slice(row.indexOf("\t") + 1)) : null;
      if (inside == null || !await stat(path.join(inside, ".git")).then(() => true, () => false)) continue;
      if (await git(["status", "--porcelain"], { cwd: inside }) !== "") changed.push(`${inside} is a submodule with changes, and a save cannot carry them`);
    }
    return changed;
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

  // What there is to save now: the main checkout, each linked worktree, each stash, and any branch whose worktree has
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
    // Work that was put aside is on no branch and in no worktree. The newest is refs/stash, and its log has the others.
    if ((await call(["rev-parse", "--verify", "--quiet", "refs/stash"])).code === 0) {
      for (const commit of (await git(["log", "--walk-reflogs", "--format=%H", "refs/stash", "--"])).split("\n").filter(Boolean)) {
        if (await git(["rev-list", "--max-count=1", commit, "--not", ...known]) !== "") found.push({ name: `lane-stash-${commit.slice(0, 10)}`, commit });
      }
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
    // Only from what it was built on. Two savers would otherwise leave a save that does not hold the other's.
    await git(["update-ref", `${SAVED}${name}`, commit, previous ?? ""]);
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
    // → { ok, pushed: [names], problems: [text], unsaved: [text], secret }. It never throws: the work carries on.
    // `unsaved` is the part of `problems` that no commit holds. The rest is saved here and has only not been sent.
    async save({ send = true } = {}) {
      const unsaved = [];
      const unsent = [];
      let secret = false;
      let pushed = [];
      try {
        const found = await sources(unsaved);
        for (const { name, dir, commit } of found) {
          try {
            const head = commit ?? await git(["rev-parse", "--verify", "HEAD"], { cwd: dir });
            const { tree, skipped: left } = commit ? { tree: await git(["rev-parse", `${commit}^{tree}`]), skipped: [] } : await treeOf(dir);
            const saved = await record(name, tree, head);
            for (const problem of left) unsaved.push(`${name}: ${problem}`);
            if (dir) unsaved.push(...await changedInside(dir));
            if (saved?.secret) { secret = true; unsaved.push(`${name === "main" ? name : "a lane"} holds the Claude token, so nothing in it since its last save has left the VM`); }
          } catch (error) { unsaved.push(`${name} could not be saved: ${error.message}`); }
        }
        // A repository inside a lane went with that lane's folder. Git LFS keeps its files elsewhere, so they are still here.
        const gone = (name) => !name.startsWith("lane-stash-") && !found.some((source) => source.name === name && source.dir);
        for (const [name, commit] of await savedRefs()) if (name !== "log") for (const { inside, problem } of await pointersIn(commit)) if (!(inside && gone(name))) unsaved.push(`${name}: ${problem}`);
      } catch (error) { unsaved.push(`nothing could be saved: ${error.message}`); }
      try { if (send) pushed = await push([...(await savedRefs()).keys()].filter((name) => name !== "log"), unsent); } catch (error) { unsent.push(`nothing could be pushed: ${error.message}`); }
      const clean = (problems) => problems.map((problem) => problem.replaceAll(token, REMOVED));
      last = { ok: unsaved.length + unsent.length === 0, pushed, problems: clean([...unsaved, ...unsent]), unsaved: clean(unsaved), secret };
      return last;
    },

    // Push the folder as the `log` branch. A log is worth more with the token cut out than not at all.
    async saveLog(dir) {
      const problems = [];
      let redacted = false;
      let pushed = [];
      let copy = null;
      try {
        copy = await mkdtemp(path.join(os.tmpdir(), "aof-cloud-log-"));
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
        await record("log", (await treeOf(copy, { GIT_DIR: gitDir, GIT_WORK_TREE: copy })).tree, null);
        pushed = await push(["log"], problems);
      } catch (error) { problems.push(`the log could not be saved: ${error.message}`); } finally { if (copy) await rm(copy, { recursive: true, force: true }).catch(() => {}); }
      return { ok: problems.length === 0, pushed, problems: problems.map((problem) => problem.replaceAll(token, REMOVED)), redacted };
    },

    // Every commit this VM has saved, by branch name.
    heads: async () => Object.fromEntries(await savedRefs()),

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
