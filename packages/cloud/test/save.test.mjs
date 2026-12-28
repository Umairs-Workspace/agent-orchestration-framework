// Saving is what a lost VM's work depends on, so every case here ends by reading the work repository
// and nothing else.
import assert from "node:assert/strict";
import { chmod, readFile, rm, stat, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { describe, test } from "node:test";
import { exec } from "../src/exec.mjs";
import { createSaver } from "../src/vm/save.mjs";
import { scratch } from "./support/fixtures.mjs";

const TOKEN = "dummy-token-for-tests-only";
const RUN = "1227-1542-k3f9";
const identity = { GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t.invalid", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t.invalid" };

async function git(cwd, ...args) {
  const result = await exec(["git", ...args], { cwd, env: { ...process.env, ...identity } });
  if (result.code !== 0) throw new Error(`git ${args.join(" ")}: ${result.stderr}`);
  return result.stdout.trim();
}
const put = async (dir, file, text) => { await mkdir(path.dirname(path.join(dir, file)), { recursive: true }); await writeFile(path.join(dir, file), text); };

async function project(t) {
  const dir = await scratch(t);
  const root = path.join(dir, "app");
  const remote = path.join(dir, "work.git");
  await git(dir, "init", "-q", "--bare", remote);
  await git(dir, "init", "-q", "-b", "main", root);
  await put(root, "a.txt", "one\n");
  await put(root, ".gitignore", "ignored/\n.lanes/\n");
  await git(root, "add", "-A");
  await git(root, "commit", "-qm", "first");
  const base = await git(root, "rev-parse", "HEAD");
  const saver = createSaver({ projectDir: root, run: RUN, remote, token: TOKEN, base });
  const pushed = async (name) => git(remote, "rev-parse", "--verify", `refs/heads/aof/cloud/${RUN}/${name}`);
  const show = async (name, file) => git(remote, "show", `refs/heads/aof/cloud/${RUN}/${name}:${file}`);
  const branches = async () => (await git(remote, "for-each-ref", "--format=%(refname:lstrip=5)", `refs/heads/aof/cloud/${RUN}/`)).split("\n").filter(Boolean);
  const lane = async (name) => { const at = path.join(root, ".lanes", name); await git(root, "worktree", "add", "-q", "-b", `item/${name}`, at, "HEAD"); return at; };
  return { dir, root, remote, base, saver, pushed, show, branches, lane };
}

// Each case has its own repositories, so they run side by side.
describe("saving", { concurrency: 4 }, () => {
test("a save pushes uncommitted and new files, and leaves HEAD, the index and the branches alone", async (t) => {
  const { root, saver, show, pushed, base } = await project(t);
  await put(root, "a.txt", "two\n");
  await put(root, "new/b.txt", "b\n");
  await put(root, "ignored/c.txt", "c\n");
  await put(root, "staged.txt", "s\n");
  await git(root, "add", "staged.txt");
  const look = async () => [await git(root, "status", "--porcelain"), await git(root, "for-each-ref", "refs/heads"), await git(root, "symbolic-ref", "HEAD"), (await readFile(path.join(root, ".git/index"))).toString("hex")];
  const before = await look();
  const outcome = await saver.save();
  assert.deepEqual([outcome.ok, outcome.pushed], [true, ["main"]]);
  assert.deepEqual(await look(), before);
  assert.equal(await show("main", "a.txt"), "two");
  assert.equal(await show("main", "new/b.txt"), "b");
  await assert.rejects(show("main", "ignored/c.txt"));
  await git(root, "merge-base", "--is-ancestor", base, await pushed("main"));
});

test("nothing changed means nothing pushed", async (t) => {
  const { root, saver, pushed } = await project(t);
  await put(root, "a.txt", "two\n");
  await saver.save();
  const tip = await pushed("main");
  assert.deepEqual((await saver.save()).pushed, []);
  assert.equal(await pushed("main"), tip);
});

test("commits the loop makes between two saves are in the history, which only ever grows", async (t) => {
  const { root, saver, pushed, remote } = await project(t);
  await put(root, "a.txt", "two\n");
  await saver.save();
  const first = await pushed("main");
  await git(root, "commit", "-qam", "the loop's own commit");
  const own = await git(root, "rev-parse", "HEAD");
  await saver.save();
  const second = await pushed("main");
  for (const commit of [first, own]) await git(remote, "merge-base", "--is-ancestor", commit, second);
  // The loop may also drop a commit; what was pushed stays.
  await git(root, "reset", "-q", "--hard", "HEAD~1");
  await saver.save();
  for (const commit of [first, own, second]) await git(remote, "merge-base", "--is-ancestor", commit, await pushed("main"));
});

test("a lane is saved while it lives, and its last save stays when it goes", async (t) => {
  const { root, saver, show, branches, lane } = await project(t);
  const at = await lane("253-01");
  await put(at, "built.txt", "half done\n");
  await saver.save();
  assert.deepEqual(await branches(), ["lane-253-01", "main"]);
  assert.equal(await show("lane-253-01", "built.txt"), "half done");
  await git(root, "worktree", "remove", "--force", at);
  assert.equal((await saver.save()).ok, true);
  assert.equal(await show("lane-253-01", "built.txt"), "half done");
  // The same lane again, from an older commit: it carries on, without a forced push.
  await git(root, "branch", "-qD", "item/253-01");
  await put(await lane("253-01"), "built.txt", "again\n");
  assert.equal((await saver.save()).ok, true);
  assert.equal(await show("lane-253-01", "built.txt"), "again");
});

test("commits left on a branch whose worktree went between two saves are kept too", async (t) => {
  const { root, saver, branches, lane, remote } = await project(t);
  const at = await lane("253-02");
  await put(at, "x.txt", "x\n");
  await git(at, "add", "-A");
  await git(at, "commit", "-qm", "lane work");
  const own = await git(at, "rev-parse", "HEAD");
  await git(root, "worktree", "remove", at);
  await saver.save();
  assert.ok((await branches()).some((name) => name.startsWith("lane-")), "the unmerged branch was pushed");
  await git(remote, "cat-file", "-e", own);
  await git(root, "merge", "-q", "item/253-02");
  assert.equal((await saver.save()).ok, true);
});

test("two lanes with one folder name are both kept", async (t) => {
  const { root, saver, branches } = await project(t);
  for (const parent of ["x", "y"]) {
    const at = path.join(root, ".lanes", parent, "same");
    await git(root, "worktree", "add", "-q", "--detach", at, "HEAD");
    await put(at, "which.txt", `${parent}\n`);
  }
  await saver.save();
  assert.equal((await branches()).filter((name) => name.startsWith("lane-same")).length, 2);
});

test("a push that fails is reported, and the next save sends everything", async (t) => {
  const { dir, root, remote, saver, show } = await project(t);
  await put(root, "a.txt", "two\n");
  await exec(["mv", remote, `${remote}.away`]);
  const failed = await saver.save();
  assert.deepEqual([failed.ok, failed.pushed], [false, []]);
  assert.match(failed.problems[0], /main/u);
  await put(root, "a.txt", "three\n");
  await exec(["mv", `${remote}.away`, remote], { cwd: dir });
  assert.equal((await saver.save()).ok, true);
  assert.equal(await show("main", "a.txt"), "three");
});

test("one worktree that cannot be read does not stop the others", async (t) => {
  const { root, saver, show, lane } = await project(t);
  const at = await lane("253-03");
  await rm(path.join(at, ".git"));
  await put(root, "a.txt", "two\n");
  await saver.save();
  assert.equal(await show("main", "a.txt"), "two");
});

test("the token is never pushed: not from a file, a commit message, a file name or a commit since undone", async (t) => {
  const plants = {
    file: async (root) => put(root, "notes.txt", `key=${TOKEN}\n`),
    binary: async (root) => put(root, "blob.bin", `\0\0${TOKEN}\0`),
    message: async (root) => { await put(root, "a.txt", "2\n"); await git(root, "commit", "-qam", `use ${TOKEN}`); },
    name: async (root) => put(root, `${TOKEN}.txt`, "x\n"),
    undone: async (root) => { await put(root, "n.txt", TOKEN); await git(root, "add", "-A"); await git(root, "commit", "-qm", "add"); await git(root, "rm", "-q", "n.txt"); await git(root, "commit", "-qm", "remove"); },
  };
  await Promise.all(Object.entries(plants).map(async ([name, plant]) => {
    const { root, saver, branches, remote } = await project(t);
    await plant(root);
    const outcome = await saver.save();
    assert.deepEqual([outcome.ok, outcome.secret, await branches()], [false, true, []], name);
    assert.ok(!JSON.stringify(outcome).includes(TOKEN), name);
    const { stdout } = await exec(["git", "log", "--all", "-p", "--text"], { cwd: remote });
    assert.ok(!stdout.includes(TOKEN), name);
  }));
});

test("a saver that starts again carries on from what was pushed", async (t) => {
  const { root, remote, base, saver, pushed } = await project(t);
  await put(root, "a.txt", "two\n");
  await saver.save();
  const first = await pushed("main");
  await put(root, "a.txt", "three\n");
  const again = createSaver({ projectDir: root, run: RUN, remote, token: TOKEN, base });
  assert.equal((await again.save()).ok, true);
  await git(remote, "merge-base", "--is-ancestor", first, await pushed("main"));
});

test("the log is pushed beside the work, with the token taken out", async (t) => {
  const { dir, saver, show, root } = await project(t);
  const log = path.join(dir, "log");
  await put(log, "status.json", "{\"state\":\"running\"}");
  await put(log, "transcripts/s.jsonl", `it printed ${TOKEN} here\n`);
  const outcome = await saver.saveLog(log);
  assert.deepEqual([outcome.ok, outcome.redacted], [true, true]);
  assert.equal(await show("log", "status.json"), "{\"state\":\"running\"}");
  assert.equal(await show("log", "transcripts/s.jsonl"), "it printed [token removed] here");
  assert.equal(await git(root, "status", "--porcelain"), "");
  assert.ok((await stat(path.join(log, "transcripts/s.jsonl"))).isFile());
});

test("confirmed only when the work repository holds exactly what is here now", async (t) => {
  const { root, saver, remote } = await project(t);
  await put(root, "a.txt", "two\n");
  await saver.save();
  assert.equal((await saver.confirm()).ok, true);
  await git(remote, "update-ref", "-d", `refs/heads/aof/cloud/${RUN}/main`);
  assert.equal((await saver.confirm()).ok, false);
});

test("a repository inside the work is named, for as long as a save would lose what is in it", async (t) => {
  const { root, saver, show } = await project(t);
  await put(root, "gen/x.txt", "x\n");
  await git(path.join(root, "gen"), "init", "-q");
  await put(root, "hours.txt", "hours\n");
  const empty = await saver.save();
  assert.match(empty.unsaved.join(), /gen/u);
  assert.equal(await show("main", "hours.txt"), "hours", "the rest is saved");
  await git(path.join(root, "gen"), "add", "-A"); await git(path.join(root, "gen"), "commit", "-qm", "inner");
  const committed = await saver.save();
  assert.equal(committed.ok, false);
  assert.match(committed.unsaved.join(), /gen is a git repository of its own/u);
  assert.equal((await saver.confirm()).ok, false);
});

test("a submodule that was sent and not touched is no problem, and one that was changed is", async (t) => {
  const { root, remote } = await project(t);
  await put(root, "dep/x.txt", "x\n");
  const dep = path.join(root, "dep");
  await git(dep, "init", "-q"); await git(dep, "add", "-A"); await git(dep, "commit", "-qm", "dep");
  await git(root, "add", "dep"); await git(root, "commit", "-qm", "with a submodule");
  const saver = createSaver({ projectDir: root, run: RUN, remote, token: TOKEN, base: await git(root, "rev-parse", "HEAD") });
  assert.deepEqual((await saver.save()).unsaved, []);
  await put(root, "dep/x.txt", "changed\n");
  assert.match((await saver.save()).unsaved.join(), /dep is a submodule with changes/u);
});

test("one file that cannot be read does not stop the rest", async (t) => {
  const { root, saver, show } = await project(t);
  await put(root, "locked.txt", "x\n"); await chmod(path.join(root, "locked.txt"), 0o000);
  await put(root, "a.txt", "two\n");
  assert.match((await saver.save()).unsaved.join(), /locked\.txt/u);
  assert.equal(await show("main", "a.txt"), "two");
});

test("work that is saved here and could not be sent is not called unsaved", async (t) => {
  const { root, saver, remote } = await project(t);
  await put(root, "a.txt", "two\n");
  await exec(["mv", remote, `${remote}.away`]);
  const outcome = await saver.save();
  assert.deepEqual([outcome.ok, outcome.unsaved], [false, []]);
});

test("a folder git cannot open is named", async (t) => {
  const { root, saver, show } = await project(t);
  await put(root, "data/x.txt", "x\n"); await chmod(path.join(root, "data"), 0o000);
  await put(root, "a.txt", "two\n");
  const { unsaved } = await saver.save();
  await chmod(path.join(root, "data"), 0o755);
  assert.match(unsaved.join(), /data/u);
  assert.equal(await show("main", "a.txt"), "two");
});

test("work that was put aside with git stash is saved, every time it was", async (t) => {
  const { root, saver, branches, show } = await project(t);
  for (const text of ["first", "second"]) { await put(root, "a.txt", `${text}\n`); await put(root, "new.txt", `${text}\n`); await git(root, "stash", "push", "-q", "--include-untracked"); }
  const outcome = await saver.save();
  assert.deepEqual([outcome.ok, outcome.unsaved], [true, []]);
  const stashes = (await branches()).filter((name) => name.startsWith("lane-stash-"));
  assert.deepEqual((await Promise.all(stashes.map((name) => show(name, "a.txt")))).sort(), ["first", "second"]);
  assert.deepEqual((await saver.save()).pushed, []);
});

const POINTER = "version https://git-lfs.github.com/spec/v1\noid sha256:0000\nsize 5\n";
test("a file kept by Git LFS is named by every saver, wherever this run left it", async (t) => {
  const { root, remote, lane } = await project(t);
  await put(root, "sent.bin", POINTER);
  await git(root, "add", "-A"); await git(root, "commit", "-qm", "lfs");
  const base = await git(root, "rev-parse", "HEAD");
  const saver = createSaver({ projectDir: root, run: RUN, remote, token: TOKEN, base });
  // One that was sent is the operator's own, and a file with its content in it is not a pointer.
  await put(root, ".gitattributes", "*.bin filter=lfs\n"); await put(root, "whole.bin", "content\n");
  assert.deepEqual((await saver.save()).unsaved, []);
  await put(root, "stashed.bin", POINTER.replace("0000", "1111")); await git(root, "stash", "push", "-q", "--include-untracked");
  const at = await lane("253-09");
  await put(at, "laned.bin", POINTER.replace("0000", "2222")); await git(at, "add", "-A"); await git(at, "commit", "-qm", "lane");
  await saver.save();
  await git(root, "worktree", "remove", "--force", at);
  for (const who of [saver, createSaver({ projectDir: root, run: RUN, remote, token: TOKEN, base })]) {
    const { unsaved } = await who.save();
    assert.equal(unsaved.length, 2, unsaved.join("\n"));
    assert.match(unsaved.join("\n"), /laned\.bin is kept by Git LFS[\s\S]*stashed\.bin is kept by Git LFS/u);
  }
});

test("a pointer that was sent and only moved is still the operator's own", async (t) => {
  const { root, remote } = await project(t);
  await put(root, "sent.bin", POINTER);
  await git(root, "add", "-A"); await git(root, "commit", "-qm", "lfs");
  const saver = createSaver({ projectDir: root, run: RUN, remote, token: TOKEN, base: await git(root, "rev-parse", "HEAD") });
  await git(root, "mv", "sent.bin", "moved.bin");
  assert.deepEqual((await saver.save()).unsaved, []);
});

test("a repository inside a lane is named for as long as the lane is there to copy it from", async (t) => {
  const { root, saver, lane } = await project(t);
  const at = await lane("253-09");
  await put(at, "inner/x.txt", "x\n"); await git(path.join(at, "inner"), "init", "-q"); await git(path.join(at, "inner"), "add", "-A"); await git(path.join(at, "inner"), "commit", "-qm", "inner");
  assert.match((await saver.save()).unsaved.join(), /inner is a git repository of its own/u);
  await git(root, "worktree", "remove", "--force", at);
  assert.deepEqual((await saver.save()).unsaved, []);
});

test("many small files are read together", async (t) => {
  const { root, remote, base } = await project(t);
  let reads = 0;
  const saver = createSaver({ projectDir: root, run: RUN, remote, token: TOKEN, base, exec: (argv, options) => { reads += argv.includes("cat-file") ? 1 : 0; return exec(argv, options); } });
  await Promise.all(Array.from({ length: 60 }, (_, at) => put(root, `many/${at}.txt`, `${at}\n`)));
  await put(root, "many/kept.bin", POINTER);
  assert.match((await saver.save()).unsaved.join("\n"), /^main: many\/kept\.bin is kept by Git LFS[^\n]*$/u);
  assert.ok(reads <= 2, `${reads} reads`);
});

test("two savers at once cannot drop each other's save", async (t) => {
  const { root, saver, base, remote } = await project(t);
  await saver.save();
  const other = createSaver({ projectDir: root, run: RUN, remote, token: TOKEN, base });
  await put(root, "a.txt", "two\n");
  await Promise.all([saver.save({ send: false }), other.save({ send: false })]);
  const kept = (await saver.heads()).main;
  await put(root, "a.txt", "three\n");
  await saver.save();
  await git(root, "merge-base", "--is-ancestor", kept, (await saver.heads()).main);
  assert.equal((await saver.confirm()).ok, true);
});
});
