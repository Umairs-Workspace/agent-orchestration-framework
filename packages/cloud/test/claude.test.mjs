import assert from "node:assert/strict";
import { mkdir, realpath, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, test } from "node:test";
import { createCloudCommands } from "../src/commands.mjs";
import { githubSlug } from "../src/github.mjs";
import { refSlug } from "../src/project.mjs";
import { git, operator, RUN } from "./support/operator.mjs";

const SESSION = "https://claude.ai/code/session_01AbCdEf";
const start = (at, input = {}) => at.verb("claude run", { ref: "01", ...input });
// What a session does on GitHub: a commit on the run's branch.
async function commitThere(at, branch, message) {
  const tree = await git(at.origin, "rev-parse", `${branch}^{tree}`);
  await git(at.origin, "update-ref", `refs/heads/${branch}`, await git(at.origin, "commit-tree", tree, "-p", branch, "-m", message));
}
const checkout = async (at) => [await git(at.project, "rev-parse", "HEAD"), await git(at.project, "symbolic-ref", "HEAD"), await git(at.project, "status", "--porcelain"), await git(at.project, "ls-files", "-s"), await git(at.project, "for-each-ref")];

describe("the names", () => {
  test("the old names start nothing and name both places", async (t) => {
    const at = await operator(t);
    for (const name of ["run", "check"]) {
      await assert.rejects(at.verb(name, { ref: "01" }), (error) => error.code === "cloud-place-not-named" && error.message.includes(`aof cloud claude ${name}`) && error.message.includes(`aof cloud vm ${name}`));
    }
    assert.deepEqual([(await at.pool()).calls, await at.branches(), await at.claudeCalls(), await at.records.list()], [undefined, [], [], []]);
  });
});

test("an address on GitHub is known in each way git writes it, and no other host passes for it", () => {
  for (const url of ["git@github.com:o/app.git", "https://github.com/o/app", "https://someone@github.com/o/app.git/", "ssh://git@github.com/o/app.git", "ssh://git@ssh.github.com:443/o/app.git", "https://GitHub.com/o/app"]) assert.equal(githubSlug(url), "o/app", url);
  for (const url of ["", "https://notgithub.com/o/app", "https://evil.example/github.com/o/app", "git@gitlab.com:o/app.git", "/srv/git/app.git"]) assert.equal(githubSlug(url), null, url);
  assert.equal(refSlug("255/05"), "255-05");
});

describe("starting an item in Claude's cloud", { concurrency: 4 }, () => {
  test("one command pushes the last commit to a new branch and starts claude once, on a machine with no pool", async (t) => {
    const at = await operator(t);
    await at.forgetPool();
    const before = await checkout(at);
    const result = await start(at);
    assert.match(result.branch, /^aof\/claude\/01-\d{4}-\d{4}-[0-9a-f]{4}$/u);
    assert.deepEqual(await at.branches(), [result.branch]);
    assert.equal(await git(at.origin, "rev-parse", result.branch), at.base);
    const calls = await at.claudeCalls();
    assert.deepEqual(calls.map(({ cwd, words }) => [cwd, words]), [[await realpath(at.project), 2]]);
    assert.deepEqual(await checkout(at), before);
    const [record] = await at.records.list();
    assert.deepEqual([record.where, record.state, record.runBranch], ["claude", "started", result.branch]);

    const { message } = calls[0];
    assert.ok(!message.startsWith("/"));
    assert.ok(message.includes(`Work on \`${result.branch}\` only.`) && message.includes("Push to no other branch"));
    assert.ok(message.indexOf("make a first commit that says so") < message.indexOf("/aof:start 01"), "the machine comes before the work");
    assert.match(message, /After every commit, push: `git push origin HEAD:refs\/heads\/aof\/claude\/01-/u);
    assert.match(message, /Claude-Session: /u);
    const consent = message.indexOf("asks the operator for consent");
    assert.ok(consent > 0 && consent < message.indexOf("1. The branch."), "said before anything is asked for");
    assert.match(message, /`claude-code-remote`[^.]*do not call them/u);
  });

  const cases = [
    ["there is no terminal", (at) => at.noTerminal(), "cloud-no-terminal", /only from a terminal/u],
    ["the item is not committed", (at) => writeFile(path.join(at.item, "notes.md"), "x\n"), "cloud-item-not-committed", /Commit wiki\/work\/01_chore_tidy\/ first/u],
    ["the project is not ready", (at) => at.claude("may-push", "false\n"), "cloud-not-ready", /cannot push to o\/app/u],
  ];
  for (const [situation, spoil, code, reason] of cases) {
    test(`nothing is pushed when ${situation}`, async (t) => {
      const at = await operator(t);
      await spoil(at);
      await assert.rejects(start(at), (error) => error.code === code && reason.test(error.message));
      assert.deepEqual([await at.branches(), await at.claudeCalls(), await at.records.list()], [[], [], []]);
    });
  }

  test("without a terminal of its own, a process is refused before anything is read", async () => {
    const run = createCloudCommands({ configPath: "none", cloudRoot: "none" }).find((command) => command.id === "cloud:claude-run");
    await assert.rejects(run.run({ ref: "01" }, { workspace: null }), { code: "cloud-no-terminal" });
  });

  test("the push sends the branch alone, although git is set to send tags along", async (t) => {
    const at = await operator(t);
    await git(at.project, "config", "push.followTags", "true");
    await git(at.project, "tag", "-a", "private", "-m", "mine");
    await start(at);
    assert.equal(await git(at.origin, "tag"), "");
  });

  test("nothing is pushed for an item that is done, or one from the backlog", async (t) => {
    const done = await operator(t, { status: "done" });
    await assert.rejects(start(done), (error) => error.code === "cloud-item-done" && /already done/u.test(error.message));
    const at = await operator(t);
    const idea = path.join(at.project, "wiki/work/backlog/chore_later");
    await mkdir(idea, { recursive: true });
    await writeFile(path.join(idea, "CHORE.md"), "---\ntype: chore\ntitle: Later\nstatus: not-started\n---\n\n# Later\n");
    await git(at.project, "add", "-A"); await git(at.project, "commit", "-qm", "an idea");
    for (const ref of ["later", "chore_later"]) await assert.rejects(start(at, { ref }), /needs a number first/u);
    for (const one of [done, at]) assert.deepEqual([await one.branches(), await one.claudeCalls()], [[], []]);
  });

  test("files outside the item that are not committed are named, before claude has the terminal and after", async (t) => {
    const at = await operator(t);
    await writeFile(path.join(at.project, "a.txt"), "changed\n");
    await writeFile(path.join(at.project, "new.txt"), "new\n");
    let saidBefore;
    at.onLend(() => { saidBefore = at.said.join("\n"); });
    const result = await start(at);
    for (const text of [saidBefore, result.text]) assert.match(text, /Not sent, because not committed: 2 files \(a\.txt, new\.txt\)/u);
    assert.equal((await at.claudeCalls()).length, 1);
  });

  test("an item is not started twice, from either place", async (t) => {
    const at = await operator(t);
    const first = await start(at);
    for (const verb of ["claude run", "vm run"]) {
      const again = await at.verb(verb, { ref: "01" });
      assert.deepEqual([again.existing, again.run], [true, first.run]);
      assert.match(again.text, /already has a cloud run in Claude's cloud/u);
    }
    assert.deepEqual([(await at.branches()).length, (await at.claudeCalls()).length, (await at.pool()).calls], [1, 1, undefined]);
    // A session that came to nothing must not keep the item from a VM. It gets as far as the VM, which does not answer.
    assert.match((await at.verb("vm run", { ref: "01" })).text, /aof cloud vm run 01 --again/u);
    await assert.rejects(at.verb("vm run", { ref: "01", again: true }), { code: "cloud-setup-failed" });

    const other = await operator(t, { pool: "with-vm" });
    await other.started();
    const same = await start(other);
    assert.deepEqual([same.existing, same.run], [true, RUN]);
    assert.match(same.text, /on a pool VM/u);
    assert.deepEqual([await other.branches(), await other.claudeCalls()], [[], []]);
  });

  test("another checkout of the same repository finds the run too", async (t) => {
    const at = await operator(t);
    const { run } = await start(at);
    const record = await at.records.read(run);
    await at.records.write({ ...record, projectRoot: "/somewhere/else" });
    assert.equal((await start(at)).run, run);
    await at.records.write({ ...record, projectRoot: "/somewhere/else", repo: "o/other" });
    assert.equal((await start(at)).existing, false);
  });

  test("--again starts a new run on a branch of its own, and the earlier one stays", async (t) => {
    const at = await operator(t);
    const [first, second] = [await start(at), await start(at, { again: true })];
    assert.notEqual(first.branch, second.branch);
    assert.deepEqual(await at.branches(), [first.branch, second.branch].sort());
    assert.equal((await at.claudeCalls()).length, 2);
  });

  test("a start that claude refuses is recorded as failed, its branch goes, and the item can be started again", async (t) => {
    const at = await operator(t);
    await at.claude("session.sh", "exit 1\n");
    const error = await start(at).then(assert.fail, (caught) => caught);
    assert.match(error.message, /exit 1[\s\S]*Nothing of it is left on GitHub/u);
    assert.deepEqual([await at.branches(), (await at.records.list()).map((record) => record.state)], [[], ["failed"]]);
    const { runs: [row], text } = await at.verb("status");
    assert.deepEqual([row.state, row.result, row.branch], ["ended", "failed", null]);
    assert.ok(!text.includes("aof/claude/"), "a branch that is not there is not shown");
    await at.claude("session.sh", "");
    assert.equal((await start(at)).existing, false);
  });

  test("a branch that somebody added to is kept when claude ends with an error", async (t) => {
    const at = await operator(t);
    await at.claude("session.sh", "exit 1\n");
    at.onLend(async () => commitThere(at, (await at.branches())[0], "work"));
    await assert.rejects(start(at), /was kept, because somebody has added to it/u);
    assert.equal((await at.branches()).length, 1);
    // It holds work, so the item counts as started, and `status` believes the branch and not the exit code.
    const { run, existing } = await start(at);
    assert.equal(existing, true);
    await commitThere(at, (await at.branches())[0], `more\n\nClaude-Session: ${SESSION}`);
    const { runs: [row], text } = await at.verb("status", { run });
    assert.deepEqual([row.state, row.result, row.session], ["started", null, SESSION]);
    assert.ok(text.includes(SESSION));
  });

  test("leaving Claude's screen is not a failed start: the branch stays", async (t) => {
    for (const end of ["exit 130\n", "kill -INT $$\n"]) {
      const at = await operator(t);
      await at.claude("session.sh", end);
      const result = await start(at);
      assert.equal(result.certain, false);
      assert.match(result.text, /cannot tell whether/u);
      assert.deepEqual(await at.branches(), [result.branch]);
    }
  });

  test("a link that status found while Claude had the terminal is not lost when claude then fails", async (t) => {
    const at = await operator(t);
    await at.claude("session.sh", "exit 1\n");
    at.onLend(async () => { await commitThere(at, (await at.branches())[0], `first\n\nClaude-Session: ${SESSION}`); await at.verb("status"); });
    await assert.rejects(start(at));
    assert.equal((await at.records.list())[0].session, SESSION);
  });

  test("a failed start whose branch could not be looked for stops standing in the way once status finds it gone", async (t) => {
    const at = await operator(t);
    const { run, branch } = await start(at);
    await at.records.write({ ...await at.records.read(run), state: "failed", reason: "The network went.", leftNothing: false });
    assert.match((await at.verb("status", { run })).text, /The network went\. Its branch is still on GitHub, with no work on it/u);
    assert.equal((await start(at)).existing, true);
    await git(at.origin, "update-ref", "-d", `refs/heads/${branch}`);
    await at.verb("status");
    assert.equal((await start(at)).existing, false);
  });

  test("a push that GitHub refuses starts no session", async (t) => {
    const at = await operator(t);
    await git(at.origin, "config", "receive.maxInputSize", "1");
    await writeFile(path.join(at.project, "b.txt"), "two\n");
    await git(at.project, "add", "-A"); await git(at.project, "commit", "-qm", "second");
    await assert.rejects(start(at), /could not be pushed, so no session was started/u);
    assert.deepEqual([await at.branches(), await at.claudeCalls(), (await at.records.list())[0].leftNothing], [[], [], true]);
  });
});

describe("following a run in Claude's cloud", { concurrency: 4 }, () => {
  test("it is listed with the run on a VM, with its branch, and its session once a commit names it", async (t) => {
    const at = await operator(t, { pool: "with-vm" });
    const vm = await at.started();
    await vm.save(); await vm.report();
    const { run, branch } = await start(at, { again: true });
    const before = await at.verb("status");
    assert.deepEqual(before.runs.map((row) => [row.run, row.where]), [[RUN, "vm"], [run, "claude"]]);
    assert.match(before.text, /1227-1542-k3f9 {2}01 {2}running {2}on a pool VM/u);
    assert.ok(before.text.includes(`${run}  01  started  in Claude's cloud\n  Branch ${branch}\n  No commit names its session yet.`));
    await commitThere(at, branch, `01: machine checked\n\nNothing is missing.\n\nCo-Authored-By: Claude <noreply@anthropic.com>\nClaude-Session: ${SESSION}`);
    const { text } = await at.verb("status", { run });
    assert.ok(text.includes(`  Branch ${branch}\n  ${SESSION}`) && !text.includes("No commit"));
    // Once known it stays known, although the branch has gone.
    await git(at.origin, "update-ref", "-d", `refs/heads/${branch}`);
    assert.match((await at.verb("status", { run })).text, /session_01AbCdEf\n {2}Its branch is not on GitHub any more/u);
  });

  test("only a link to a session is taken from a commit, and only from the run's own", async (t) => {
    const at = await operator(t);
    await git(at.project, "commit", "-q", "--allow-empty", "-m", `earlier\n\nClaude-Session: ${SESSION}Earlier`);
    const { run, branch } = await start(at);
    await commitThere(at, branch, "work\n\nClaude-Session: https://evil.example/code/session_1");
    assert.equal((await at.verb("status", { run })).runs[0].session, null);
  });

  test("it is listed on a machine with no pool, and when the pool's side cannot be read", async (t) => {
    const at = await operator(t, { pool: "with-vm" });
    await at.started();
    const { run } = await start(at, { again: true });
    await at.forgetPool();
    const both = await at.verb("status");
    assert.deepEqual(both.runs.map((row) => row.run), [run]);
    assert.match(both.text, /runs on pool VMs could not be read/u);
    assert.equal((await at.verb("status", { run })).runs.length, 1);
    await assert.rejects(at.verb("status", { run: RUN }), { code: "cloud-not-configured" });
  });

  test("a folder that has gone is named as the reason", async (t) => {
    const at = await operator(t);
    const { run } = await start(at);
    await rename(at.project, `${at.project}-moved`);
    assert.match((await at.verb("status", { run })).text, /the folder it was started from has gone: .*app/u);
  });

  test("the pool is not asked when no run is on it", async (t) => {
    const at = await operator(t);
    await start(at);
    await at.verb("status");
    assert.equal((await at.pool()).calls, undefined);
  });

  test("what only works on a VM says so and gives the session, or claude.ai/code", async (t) => {
    const at = await operator(t);
    await at.forgetPool();
    const { run, branch } = await start(at);
    for (const verb of ["logs", "stop", "collect"]) await assert.rejects(at.verb(verb, { run }), (error) => error.code === "cloud-run-on-claude" && error.message.endsWith("Open it at https://claude.ai/code."));
    await commitThere(at, branch, `first\n\nClaude-Session: ${SESSION}`);
    for (const verb of ["logs", "stop", "collect"]) await assert.rejects(at.verb(verb, { run }), (error) => error.message.endsWith(`Open it at ${SESSION}.`));
    assert.deepEqual(await at.branches(), [branch]);
  });
});
