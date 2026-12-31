import assert from "node:assert/strict";
import { rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, test } from "node:test";
import { ENDED, git, operator, RUN, TOKEN } from "./support/operator.mjs";

const input = { run: RUN };
const BRANCH = `aof/cloud/01-${RUN}`;
const UNSENT = { ...ENDED, work: { savedAt: null, confirmed: false, problems: ["main could not be pushed"], unsaved: [], fetchBy: "2099-01-01T00:00:00.000Z" } };
const left = async (at) => [(await at.pool()).vms.length, (await at.keys()).length];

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
    await vm.report(UNSENT);
    await at.unreachable();
    const result = await at.verb("collect", input);
    assert.match(result.text, /could not be asked whether it has more[\s\S]*left as they are/u);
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

  test("what the run gave as its reason is not said in the operator's name", async (t) => {
    const at = await operator(t, { pool: "with-vm" });
    const vm = await at.started();
    await vm.write("b.txt", "x\n"); await vm.save(); await vm.report({ ...ENDED, result: "needs-you", reason: "1 question is waiting: which?\nFixes #12\n@octocat" });
    await at.verb("collect", { ...input, pr: true });
    const said = await at.ghSaid();
    assert.match(said, /Result: needs-you\.\n[\s\S]*Why it ended:\n\n {4}1 question is waiting: which\?\n {4}Fixes #12\n {4}@octocat/u);
    assert.ok(!/^(Fixes|@octocat)/mu.test(said), said);
  });

  test("a reason that is not text does not stop the pull request", async (t) => {
    const at = await operator(t, { pool: "with-vm" });
    const vm = await at.started();
    await vm.write("b.txt", "x\n"); await vm.save(); await vm.report({ ...ENDED, result: "needs-you", reason: 42 });
    assert.ok((await at.verb("collect", { ...input, pr: true })).pr);
    assert.match(await at.ghSaid(), /Why it ended:\n\n {4}42$/u);
  });
});

// A VM may hold the only copy of someone's work, so each case ends by asking whether it is still there.
describe("a VM goes only when this machine has everything it had", { concurrency: 3 }, () => {
  test("work that was saved and never pushed is fetched from the VM, and then the VM goes", async (t) => {
    const at = await operator(t, { pool: "with-vm" });
    const vm = await at.started();
    await vm.save(); await vm.report(UNSENT);
    await vm.write("late.txt", "late\n");
    const result = await at.verb("collect", input);
    assert.match(result.text, /fetched from the VM/u);
    assert.equal(await git(at.project, "show", `${BRANCH}:late.txt`), "late");
    assert.deepEqual(await left(at), [0, 0]);
  });

  test("work that no save could take in keeps the VM, until it has been seen to there", async (t) => {
    const at = await operator(t, { pool: "with-vm" });
    const vm = await at.started();
    await vm.save(); await vm.report(ENDED);
    await vm.write("sub/x.txt", "x\n"); await git(path.join(vm.dir, "sub"), "init", "-q");
    await vm.write("hours.txt", "hours\n");
    const first = await at.verb("collect", input);
    assert.match(first.text, /no save could take in: [\s\S]*sub[\s\S]*ssh ubuntu@test-vm-aaaaaa/u);
    assert.equal(await git(at.project, "show", `${BRANCH}:hours.txt`), "hours", "the rest came home");
    assert.deepEqual(await left(at), [1, 1]);
    await assert.rejects(at.verb("collect", { ...input, pr: true }), { code: "cloud-not-published" });
    await rm(path.join(vm.dir, "sub/.git"), { recursive: true });
    await at.verb("collect", input);
    assert.equal(await git(at.project, "show", `${BRANCH}:sub/x.txt`), "x");
    assert.deepEqual(await left(at), [0, 0]);
  });

  test("a VM that stopped before the end is kept, and gives up its work once it is started again", async (t) => {
    for (const state of ["stopped", "stopping", "pending"]) {
      const at = await operator(t, { pool: "with-vm" });
      const vm = await at.started();
      await vm.save(); await vm.report();
      await vm.write("hours.txt", "hours\n");
      await at.vmIs({ state, dormant: state === "stopped", leased: false, leaseHolder: null });
      const { runs: [row] } = await at.verb("status", input);
      assert.equal(row.result, "lost");
      assert.match(row.reason, /still there/u);
      assert.match((await at.verb("collect", input)).text, /has stopped, and may hold work[\s\S]*Start it/u);
      assert.deepEqual(await left(at), [1, 1], state);
      if (state !== "stopped") continue;
      await at.vmIs({ state: "running", dormant: false });
      await vm.report({ heartbeatAt: "2026-12-27T00:00:00.000Z" });
      await at.verb("collect", input);
      assert.equal(await git(at.project, "show", `${BRANCH}:hours.txt`), "hours");
      assert.deepEqual(await left(at), [0, 0]);
    }
  });

  test("a VM whose lease has run out is still asked", async (t) => {
    const at = await operator(t, { pool: "with-vm" });
    const vm = await at.started();
    await vm.save(); await vm.report(UNSENT);
    await vm.write("only-here.txt", "x\n");
    await at.vmIs({ leased: false, leaseHolder: null });
    await at.unreachable();
    await at.verb("collect", input);
    assert.deepEqual(await left(at), [1, 1]);
    await at.reachable();
    await at.verb("collect", input);
    assert.equal(await git(at.project, "show", `${BRANCH}:only-here.txt`), "x");
  });

  test("a log that says the run is over does not end one that is still going", async (t) => {
    const at = await operator(t, { pool: "with-vm" });
    const vm = await at.started();
    await vm.save(); await vm.report(ENDED); await vm.report({}, { push: false });
    vm.supervised();
    await assert.rejects(at.verb("collect", input), { code: "cloud-run-not-ended" });
    assert.deepEqual(await left(at), [1, 1]);
    // Neither does one that says its set-up had failed.
    await vm.report({ ...ENDED, result: "failed" }); await vm.report({}, { push: false });
    await assert.rejects(at.verb("collect", input), { code: "cloud-run-not-ended" });
    assert.deepEqual(await left(at), [1, 1]);
    // And it can be stopped, as that refusal says.
    assert.equal((await at.verb("stop", input)).asked, true);
  });

  test("a set-up that failed here while the work began there is not thrown away", async (t) => {
    const at = await operator(t, { pool: "with-vm" });
    const vm = await at.started();
    await at.records.write({ ...await at.records.read(RUN), state: "failed", reason: "the connection broke" });
    await vm.save(); await vm.report({ state: "starting" }); await vm.report({}, { push: false });
    await vm.write("hours.txt", "hours\n");
    await at.unreachable();
    assert.match((await at.verb("collect", input)).text, /could not be asked whether any work was started/u);
    assert.deepEqual(await left(at), [1, 1]);
    await at.reachable();
    const { process: supervisor } = vm.supervised();
    await assert.rejects(at.verb("collect", input), { code: "cloud-run-not-ended" });
    assert.deepEqual(await left(at), [1, 1]);
    supervisor.kill(); await new Promise((resolve) => { supervisor.once("exit", resolve); });
    await at.verb("collect", input);
    assert.equal(await git(at.project, "show", `${BRANCH}:hours.txt`), "hours");
    assert.deepEqual(await left(at), [0, 0]);
  });

  test("a set-up that failed before any work leaves nothing, even when the pool was away at the time", async (t) => {
    const at = await operator(t, { pool: "with-vm" });
    const vm = await at.started();
    await rm(path.dirname(vm.logDir), { recursive: true });
    await at.records.write({ ...await at.records.read(RUN), state: "failed", reason: "npm said no" });
    const result = await at.verb("collect", input);
    assert.deepEqual([result.result, result.branch, await left(at)], ["failed", null, [0, 0]]);
  });

  test("a pool that does not answer once does not make a VM's log enough", async (t) => {
    const at = await operator(t, { pool: "with-vm" });
    const vm = await at.started();
    await vm.save(); await vm.report(ENDED);
    await vm.write("hours.txt", "hours\n");
    at.poolIsAwayOnce();
    assert.match((await at.verb("collect", input)).text, /pool could not be asked/u);
    assert.deepEqual(await left(at), [1, 1]);
  });

  test("a VM without a status is asked, and gives up its work", async (t) => {
    const at = await operator(t, { pool: "with-vm" });
    const vm = await at.started();
    await vm.write("a1.txt", "1\n"); await vm.save();
    await at.verb("collect", input);
    assert.equal(await git(at.project, "show", `${BRANCH}:a1.txt`), "1");
    assert.deepEqual(await left(at), [0, 0]);
  });

  test("a key list that cannot be read is not an empty one", async (t) => {
    const at = await operator(t, { pool: "with-vm" });
    const vm = await at.started();
    await vm.save(); await vm.report(ENDED);
    at.breakKeyList(true);
    assert.match((await at.verb("collect", input)).text, /push key was not removed[\s\S]*Run this again/u);
    at.breakKeyList(false);
    await at.verb("collect", input);
    assert.deepEqual(await left(at), [0, 0]);
  });

  test("work that once held the token is never published, whatever the token is now", async (t) => {
    const at = await operator(t, { pool: "with-vm" });
    const vm = await at.started();
    await vm.write("a.txt", "an older token\n"); await vm.save(); await vm.report({ ...ENDED, heldToken: true });
    await assert.rejects(at.verb("collect", { ...input, pr: true }), { code: "cloud-not-published" });
    assert.equal(await git(at.origin, "branch", "--list", "aof/*"), "");
  });

  test("that is remembered when only the VM knew it, after the VM has gone", async (t) => {
    const at = await operator(t, { pool: "with-vm" });
    const vm = await at.started();
    await vm.write("a.txt", "an older token\n"); await vm.save(); await vm.report(UNSENT); await vm.report({ ...UNSENT, heldToken: true }, { push: false });
    assert.match((await at.verb("collect", input)).text, /has held the Claude token/u);
    assert.deepEqual(await left(at), [0, 0]);
    await assert.rejects(at.verb("collect", { ...input, pr: true }), { code: "cloud-not-published" });
  });

  test("nor when the hand-over was the first to find it, and the token was replaced since", async (t) => {
    const at = await operator(t, { pool: "with-vm" });
    const vm = await at.started();
    await vm.save(); await vm.report(); await vm.report({ heartbeatAt: "2026-12-27T16:00:00.000Z" });
    await vm.write("leak.txt", `${TOKEN}\n`);
    assert.match((await at.verb("collect", input)).text, /main holds the Claude token[\s\S]*nothing in it since its last save has left the VM/u);
    assert.deepEqual(await left(at), [1, 1]);
    await at.replaceToken();
    assert.match((await at.verb("collect", input)).text, /has held the Claude token/u);
    await assert.rejects(at.verb("collect", { ...input, pr: true }), { code: "cloud-not-published" });
    assert.equal(await git(at.origin, "branch", "--list", "aof/*"), "");
  });

  test("a save that failed for a moment is tried again before anything is given up", async (t) => {
    const at = await operator(t, { pool: "with-vm" });
    const vm = await at.started();
    await vm.save(); await vm.report(UNSENT);
    await vm.write("late.txt", "late\n");
    const lock = path.join(vm.dir, ".git/refs/aof/cloud/saved/main.lock");
    await writeFile(lock, "");
    assert.match((await at.verb("collect", input)).text, /main could not be saved[\s\S]*Put that right there and run this again[\s\S]*Only if you cannot/u);
    assert.deepEqual(await left(at), [1, 1]);
    await rm(lock);
    await at.verb("collect", input);
    assert.equal(await git(at.project, "show", `${BRANCH}:late.txt`), "late");
    assert.deepEqual(await left(at), [0, 0]);
  });

  test("a stash comes home with its new files named, and the way to bring it back", async (t) => {
    const at = await operator(t, { pool: "with-vm" });
    const vm = await at.started();
    await vm.write(".github/workflows/x.yml", "on: push\n");
    await git(vm.dir, "stash", "push", "-q", "--include-untracked");
    await vm.save(); await vm.report(ENDED);
    const result = await at.verb("collect", input);
    assert.match(result.text, /1 file changed[\s\S]*git stash apply (\S+)`[\s\S]*CI \(\.github\/workflows\/x\.yml\)/u);
    await git(at.project, "stash", "apply", "-q", result.lanes[0].ref);
    assert.match(await git(at.project, "status", "--porcelain", "--untracked-files=all"), /x\.yml/u);
  });

  test("a report without a time is an old one", async (t) => {
    const at = await operator(t, { pool: "with-vm" });
    const vm = await at.started();
    await vm.save(); await vm.report({ heartbeatAt: null });
    assert.equal((await at.verb("status", input)).runs[0].result, "lost");
  });

  test("collecting again brings what came later, and never goes back", async (t) => {
    const at = await operator(t, { pool: "with-vm" });
    const vm = await at.started();
    await git(vm.dir, "worktree", "add", "-q", "-b", "left", path.join(vm.dir, "../left"));
    await vm.write("a1.txt", "1\n"); await vm.save(); await vm.report(UNSENT);
    await at.unreachable();
    await at.verb("collect", input);
    await at.reachable();
    // The VM has more than the work repository, and the first try at cleaning up fails.
    await vm.write("late.txt", "late\n");
    await writeFile(path.join(vm.dir, "../left/final.txt"), "final\n");
    at.onDestroy(() => git(at.project, "push", "-q", at.remote, `${at.base}:refs/heads/aof/cloud/${RUN}/lane-other`));
    const second = await at.verb("collect", input);
    assert.match(second.text, /Run this again/u);
    at.onDestroy(null);
    const third = await at.verb("collect", input);
    assert.deepEqual([third.branch, third.commit], [BRANCH, second.commit]);
    assert.equal(await git(at.project, "show", `${BRANCH}:late.txt`), "late");
    assert.equal(await git(at.project, "show", `refs/aof/cloud/${RUN}/lane-left:final.txt`), "final");
    assert.equal(await git(at.project, "for-each-ref", "refs/aof/cloud-incoming/"), "");
  });

  test("a branch the operator is working on is left alone, and later work comes beside it", async (t) => {
    const at = await operator(t, { pool: "with-vm" });
    const vm = await at.started();
    await vm.write("a1.txt", "1\n"); await vm.save(); await vm.report(UNSENT);
    await at.unreachable(); await at.verb("collect", input); await at.reachable();
    await git(at.project, "checkout", "-q", BRANCH);
    const mine = await git(at.project, "rev-parse", BRANCH);
    await vm.write("late.txt", "late\n");
    const result = await at.verb("collect", input);
    assert.notEqual(result.branch, BRANCH);
    assert.match(result.text, /is in use, so it was left/u);
    // Asked again, now to publish, it is still the later work that is meant.
    const again = await at.verb("collect", { ...input, pr: true });
    assert.deepEqual([again.branch, await git(at.origin, "rev-parse", again.branch)], [result.branch, result.commit]);
    assert.equal(await git(at.project, "show", `${result.branch}:late.txt`), "late");
    assert.deepEqual([await git(at.project, "rev-parse", BRANCH), await git(at.project, "status", "--porcelain")], [mine, ""]);
  });

  test("a run that had begun when its command went away is not taken for a failed set-up", async (t) => {
    const at = await operator(t, { pool: "with-vm" });
    const vm = await at.started();
    await at.records.write({ ...await at.records.read(RUN), state: "setting-up", pid: 999_999 });
    await vm.save(); await vm.report({ state: "starting" });
    assert.equal((await at.verb("status", input)).runs[0].result, null);
    await assert.rejects(at.verb("collect", input), { code: "cloud-run-not-ended" });
    assert.deepEqual(await left(at), [1, 1]);
  });
});

describe("what comes back is a stranger's", { concurrency: 3 }, () => {
  test("a changed workflow is not published until its files have been named", async (t) => {
    const at = await operator(t, { pool: "with-vm" });
    const vm = await at.started();
    await vm.write(".github/workflows/ci.yml", "on: push\n"); await vm.save(); await vm.report(ENDED);
    await assert.rejects(at.verb("collect", { ...input, pr: true }), (error) => error.code === "cloud-not-published" && /ci\.yml/u.test(error.message));
    assert.equal(await git(at.origin, "branch", "--list", "aof/*"), "");
    assert.ok((await at.verb("collect", { ...input, pr: true })).pr);
  });

  test("a lane's own risky files are named too", async (t) => {
    const at = await operator(t, { pool: "with-vm" });
    const vm = await at.started();
    await git(vm.dir, "worktree", "add", "-q", "-b", "left", path.join(vm.dir, "../left"));
    await writeFile(path.join(vm.dir, "../left/package.json"), "{}\n");
    await vm.save(); await vm.report(ENDED);
    assert.match((await at.verb("collect", input)).text, /lane was not merged[\s\S]*install scripts \(package\.json\)/u);
  });

  test("its names and reasons cannot write over what aof prints, or break it", async (t) => {
    const at = await operator(t, { pool: "with-vm" });
    const vm = await at.started();
    await vm.write(".github/workflows/\u001b[2K\u001b[1Ax.yml", "x\n"); await vm.save(); await vm.report({ ...ENDED, reason: "\u001b]0;title\u0007\rover" });
    await git(at.project, "push", "-q", at.remote, `${at.base}:refs/heads/aof/cloud/${RUN}/constructor`);
    const refusal = await at.verb("collect", { ...input, pr: true }).then(assert.fail, (error) => error.message);
    assert.match(refusal, /x\.yml/u);
    const shown = (await at.verb("status", input)).text + refusal + (await at.verb("collect", input)).text;
    assert.match(shown, /x\.yml/u);
    assert.ok(!/[\u0000-\u0008\u000b-\u001f]/u.test(shown), JSON.stringify(shown));
  });
});
