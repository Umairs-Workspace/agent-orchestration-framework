import assert from "node:assert/strict";
import { rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, test } from "node:test";
import { ENDED, git, operator, RUN, TOKEN } from "./support/operator.mjs";

const input = { run: RUN };
const BRANCH = `aof/cloud/01-${RUN}`;

describe("status", { concurrency: 4 }, () => {
  test("it says what a run is doing, and never calls it lost while its VM is there or the pool is silent", async (t) => {
    const at = await operator(t, { pool: "with-vm" });
    const vm = await at.started();
    await vm.save();
    await vm.report({ doing: "building 01" });
    const { runs: [row], text } = await at.verb("status");
    assert.deepEqual([row.state, row.result, row.doing], ["running", null, "building 01"]);
    assert.match(text, /1227-1542-k3f9\s+01\s+running[\s\S]*building 01/u);
    assert.deepEqual((await at.verb("logs", { run: RUN, lines: 1 })).lines, ["line two"]);

    const silent = await operator(t, { pool: { signedOut: true } });
    const quiet = await silent.started();
    await quiet.report({ heartbeatAt: "2026-12-27T00:00:00.000Z" });
    const answer = await silent.verb("status", input);
    assert.deepEqual([answer.runs[0].state, answer.runs[0].result], ["unknown", null]);
    assert.match(answer.text, /sso login/u);
  });

  test("a VM that went away mid-run is a lost run, and its work is collected", async (t) => {
    const at = await operator(t);
    const vm = await at.started();
    await vm.write("built.txt", "half\n");
    await vm.save();
    await vm.report();
    const { runs: [row], leftoverKeys } = await at.verb("status", input);
    assert.deepEqual([row.state, row.result, leftoverKeys.map((key) => key.run)], ["ended", "lost", [RUN]]);
    const result = await at.verb("collect", input);
    assert.equal(await git(at.project, "show", `${result.branch}:built.txt`), "half");
    assert.deepEqual(await at.keys(), []);
  });
});

describe("collect", { concurrency: 4 }, () => {
  test("it brings the loop's own commits and one for what it left, then removes the VM and the key", async (t) => {
    const at = await operator(t, { pool: "with-vm" });
    const vm = await at.started();
    await vm.write("b.txt", "half\n"); await vm.save();
    await vm.write("b.txt", "whole\n"); await vm.commit("01: b"); await vm.save();
    await vm.write("c.txt", "extra\n"); await vm.save();
    await vm.report(ENDED);
    const head = await git(at.project, "rev-parse", "HEAD");
    const result = await at.verb("collect", input);
    assert.deepEqual([result.branch, result.commits, result.files, result.result], [BRANCH, 2, 2, "done"]);
    assert.equal(await git(at.project, "log", "--format=%s", `${at.base}..${BRANCH}`), `01: work cloud run ${RUN} left uncommitted\n01: b`);
    assert.equal(await git(at.project, "show", `${BRANCH}:c.txt`), "extra");
    assert.deepEqual([await git(at.project, "rev-parse", "HEAD"), await git(at.project, "status", "--porcelain")], [head, ""]);
    assert.deepEqual([(await at.pool()).vms, await at.keys()], [[], []]);
    // Again: the same answer, and nothing more to remove. A collected run is off the list.
    const again = await at.verb("collect", input);
    assert.deepEqual([again.commit, again.commits], [result.commit, 2]);
    assert.deepEqual((await at.verb("status")).runs, []);
  });

  test("once the work is here, the run's branches leave the work repository, and nobody else's do", async (t) => {
    const at = await operator(t, { pool: "with-vm" });
    const vm = await at.started();
    await vm.write("b.txt", "b\n"); await vm.save(); await vm.report(ENDED);
    await git(at.project, "push", "-q", at.remote, `${at.base}:refs/heads/main`, `${at.base}:refs/heads/aof/cloud/another-run/main`);
    await at.verb("collect", input);
    assert.equal(await git(at.remote, "for-each-ref", "--format=%(refname:short)"), "aof/cloud/another-run/main\nmain");
    // What they held is still here: the saves, and the log.
    assert.match(await git(at.project, "for-each-ref", "--format=%(refname)", `refs/aof/cloud/${RUN}/`), /\/log\n.*\/main$/u);
    assert.deepEqual((await at.verb("logs", { run: RUN, lines: 1 })).lines, ["line two"]);
  });

  test("a branch that moved on after it was fetched is not removed", async (t) => {
    const at = await operator(t, { pool: "with-vm" });
    const vm = await at.started();
    await vm.write("b.txt", "b\n"); await vm.save(); await vm.report(ENDED);
    // The last thing before the branches go is the VM. Something pushes just then.
    at.onDestroy(async () => { await vm.write("late.txt", "late\n"); await vm.save(); });
    const result = await at.verb("collect", input);
    assert.match(result.text, /branches were not removed[\s\S]*Run this again/u);
    assert.match(await git(at.remote, "for-each-ref", "--format=%(refname:short)"), /aof\/cloud\/1227-1542-k3f9\/main/u);
    assert.equal((await at.verb("status")).runs.length, 1);
    // Again: it fetches what was late, and then they go.
    at.onDestroy(null);
    await at.verb("collect", input);
    assert.equal(await git(at.remote, "for-each-ref", "--format=%(refname:short)"), "");
    assert.equal(await git(at.project, "show", `refs/aof/cloud/${RUN}/main:late.txt`), "late");
  });

  test("a run that is still going is not collected", async (t) => {
    const at = await operator(t, { pool: "with-vm" });
    const vm = await at.started();
    await vm.save(); await vm.report();
    await assert.rejects(at.verb("collect", input), { code: "cloud-run-not-ended" });
    assert.equal((await at.pool()).vms.length, 1);
  });

  test("while the last work is only on a VM that cannot be reached, the VM and its key stay", async (t) => {
    const at = await operator(t, { pool: "with-vm" });
    const vm = await at.started();
    await vm.write("b.txt", "b\n"); await vm.save();
    await vm.report({ ...ENDED, work: { savedAt: null, confirmed: false, problems: ["main could not be pushed"], fetchBy: "2099-01-01T00:00:00.000Z" } });
    const result = await at.verb("collect", input);
    assert.match(result.text, /never left the VM: main could not be pushed[\s\S]*left as they are/u);
    assert.deepEqual([(await at.pool()).vms.length, (await at.keys()).length, (await at.verb("status")).runs.length], [1, 1, 1]);
    assert.match(await git(at.remote, "for-each-ref", "--format=%(refname:short)"), /\/main$/u);
  });

  test("a branch that no longer holds what was seen there is refused, and nothing is removed", async (t) => {
    const at = await operator(t, { pool: "with-vm" });
    const vm = await at.started();
    await vm.write("b.txt", "b\n"); await vm.save(); await vm.report(ENDED);
    await at.verb("status");
    await git(at.project, "push", "-q", "--force", at.remote, `${at.base}:refs/heads/aof/cloud/${RUN}/main`);
    await assert.rejects(at.verb("collect", input), { code: "cloud-branch-rewritten" });
    assert.deepEqual([(await at.pool()).vms.length, (await at.keys()).length], [1, 1]);
  });

  test("files that run by themselves are named, and so is a lane that was not merged", async (t) => {
    const at = await operator(t, { pool: "with-vm" });
    const vm = await at.started();
    for (const file of [".github/workflows/ci.yml", ".githooks/pre-commit", "package.json", ".aof/controls/x.mjs", "src/plain.js"]) await vm.write(file, "x\n");
    await vm.commit("01: all of it");
    for (const lane of ["merged", "left"]) {
      await git(vm.dir, "worktree", "add", "-q", "-b", lane, path.join(vm.dir, `../${lane}`));
      await writeFile(path.join(vm.dir, `../${lane}/${lane}.txt`), "x\n");
    }
    await git(path.join(vm.dir, "../merged"), "add", "-A");
    await git(path.join(vm.dir, "../merged"), "commit", "-qm", "lane");
    await git(vm.dir, "merge", "-q", "merged");
    await vm.save(); await vm.report(ENDED);
    const result = await at.verb("collect", input);
    assert.deepEqual(result.risky.map((row) => row.kind), ["CI", "hooks", "controls", "install scripts"]);
    assert.ok(!result.text.includes("plain.js"));
    assert.deepEqual(result.lanes.map((lane) => lane.name), ["left"]);
    assert.equal(await git(at.project, "show", `${result.lanes[0].ref}:left.txt`), "x");
  });

  test("a token that got through is found here, and that branch is not published", async (t) => {
    const at = await operator(t, { pool: "with-vm" });
    const vm = await at.started({ token: "not-the-one-it-should-look-for" });
    await vm.write("b.txt", TOKEN); await vm.commit("oops"); await rm(path.join(vm.dir, "b.txt")); await vm.commit("undo");
    await vm.save(); await vm.report(ENDED);
    await assert.rejects(at.verb("collect", { ...input, pr: true }), (error) => error.code === "cloud-not-published" && !error.message.includes(TOKEN));
    assert.equal(await git(at.origin, "branch", "--list", "aof/*"), "");
  });

  test("--pr pushes the branch and opens a draft that says nobody has reviewed it", async (t) => {
    const at = await operator(t, { pool: "with-vm" });
    const vm = await at.started();
    await vm.write("package.json", "{}\n"); await vm.save(); await vm.report(ENDED);
    const result = await at.verb("collect", { ...input, pr: true });
    assert.equal(result.pr, "https://github.com/o/app/pull/7");
    assert.equal(await git(at.origin, "rev-parse", BRANCH), result.commit);
    assert.match(await at.ghSaid(), /^pr\ncreate\n--draft\n--repo\no\/app\n--head\n\S+\n--base\nmain\n--title\n01: Tidy up\n[\s\S]*not been reviewed[\s\S]*package\.json/u);
  });
});
