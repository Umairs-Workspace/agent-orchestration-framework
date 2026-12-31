import assert from "node:assert/strict";
import { mkdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, test } from "node:test";
import { commitThere, git, ITEM, itemIs, operator, SESSION, signed } from "./support/operator.mjs";

const start = (at) => at.verb("claude run", { ref: "01" });
const mine = async (at) => [await git(at.project, "rev-parse", "HEAD"), await git(at.project, "symbolic-ref", "HEAD"), await git(at.project, "status", "--porcelain"), await git(at.project, "ls-files", "-s")];
const local = (at, branch) => git(at.project, "for-each-ref", "--format=%(objectname)", `refs/heads/${branch}`);
const gone = (at, branch) => git(at.origin, "update-ref", "-d", `refs/heads/${branch}`);
const DONE = { files: { [ITEM]: itemIs("done"), "b.txt": "b\n" } };
const done = async (t, more = {}) => { const at = await operator(t); const started = await start(at); const tip = await commitThere(at, started.branch, signed("01: accepted"), { files: { ...DONE.files, ...more } }); return { at, ...started, tip }; };
const listed = async (at) => (await at.verb("status")).runs.length;

describe("collecting a run in Claude's cloud", { concurrency: 4 }, () => {
  test("the work comes home, its branch leaves GitHub, and the run is over", async (t) => {
    const { at, run, branch, tip } = await done(t, { "package.json": "{}\n" });
    await at.forgetPool();
    const before = await mine(at);
    const result = await at.verb("collect", { run });
    assert.deepEqual([result.branch, result.commit, result.commits, result.files, result.result], [branch, tip, 1, 3, "done"]);
    assert.deepEqual([await local(at, branch), await at.branches(), await mine(at)], [tip, [], before]);
    assert.match(result.text, /Check before running anything: install scripts \(package\.json\)/u);
    assert.equal(await listed(at), 0);
    const { runs: [row], text } = await at.verb("status", { run });
    assert.equal(row.result, "done");
    assert.ok(/Collected /u.test(text) && !/not on GitHub/u.test(text));
    // Again: the same answer, and nothing more to do.
    assert.equal((await at.verb("collect", { run })).commit, tip);
    assert.equal((await start(at)).existing, false);
  });

  test("a run at work is refused", async (t) => {
    const at = await operator(t);
    const { run, branch } = await start(at);
    const refused = () => assert.rejects(at.verb("collect", { run }), (error) => error.code === "cloud-run-not-ended" && error.message.includes(`aof cloud stop ${run}`));
    await refused();
    await commitThere(at, branch, signed("01: half"));
    await refused();
    assert.deepEqual([await local(at, branch), await at.branches()], ["", [branch]]);
  });

  const comesHome = [
    ["needs-you", "Which licence?\n\nAof-Cloud: needs-you", {}, /> Which licence\?/u],
    ["stopped", "01: so far\n\nAof-Cloud: stopped", {}, /stopped\./u],
    ["quiet", "01: half", { ago: 60 }, /session may go on\. What it adds can be collected too: aof cloud collect /u],
  ];
  for (const [state, message, options, words] of comesHome) {
    test(`a run that is ${state}, with work, comes home`, async (t) => {
      const at = await operator(t);
      const { run, branch } = await start(at);
      const tip = await commitThere(at, branch, signed(message), options);
      const result = await at.verb("collect", { run });
      assert.equal(result.result, state);
      assert.match(result.text, words);
      assert.deepEqual([await local(at, branch), await at.branches(), await listed(at)], [tip, [], 0]);
      assert.match((await at.verb("status", { run })).text, new RegExp(`01 {2}${state}`, "u"));
    });
  }

  test("a quiet run without a commit leaves nothing, and says that its session may still be there", async (t) => {
    const at = await operator(t);
    const { run, branch } = await start(at);
    await at.records.update(run, { startedAt: new Date(Date.now() - 30 * 60_000).toISOString() });
    const result = await at.verb("collect", { run });
    assert.match(result.text, /Nothing was done on it\.\nIts session may still be there: https:\/\/claude\.ai\/code/u);
    assert.deepEqual([result.branch, await local(at, branch), await at.branches(), await listed(at)], [null, "", [], 0]);
  });

  test("a start that failed leaves the list with its branch", async (t) => {
    const at = await operator(t);
    const { run } = await start(at);
    await at.records.update(run, { state: "failed", reason: "The network went.", leftNothing: false });
    const result = await at.verb("collect", { run });
    assert.equal(result.result, "failed");
    assert.match(result.text, /failed\. The network went\.$/u);
    assert.deepEqual([await at.branches(), await listed(at)], [[], 0]);
  });

  test("a branch that has gone from GitHub comes home as it was seen", async (t) => {
    const at = await operator(t);
    const { run, branch } = await start(at);
    const tip = await commitThere(at, branch, signed("01: half"));
    await at.verb("status");
    await gone(at, branch);
    assert.match((await at.verb("collect", { run })).text, /not on GitHub any more, so this is what this machine had seen/u);
    assert.deepEqual([await local(at, branch), await listed(at)], [tip, 0]);

    const unseen = await operator(t);
    const other = await start(unseen);
    await gone(unseen, other.branch);
    assert.match((await unseen.verb("collect", { run: other.run })).text, /this machine has seen no work on it/u);
    assert.equal(await listed(unseen), 0);
  });

  test("while GitHub does not answer, nothing is collected", async (t) => {
    const { at, run, branch } = await done(t);
    await rename(at.origin, `${at.origin}-away`);
    await assert.rejects(at.verb("collect", { run }), /GitHub could not be asked/u);
    assert.equal(await local(at, branch), "");
  });

  test("a branch with an open pull request stays on GitHub", async (t) => {
    const { at, run, branch, tip } = await done(t);
    await at.claude("pulls", '[{"url":"https://github.com/o/app/pull/9","isCrossRepository":true},{"url":"https://github.com/o/app/pull/3","isCrossRepository":false}]\n');
    assert.match((await at.verb("collect", { run })).text, /stays on GitHub, because a pull request uses it: https:\/\/github\.com\/o\/app\/pull\/3/u);
    assert.deepEqual([await local(at, branch), await at.branches(), await listed(at)], [tip, [branch], 0]);
  });

  test("a pull request from somebody's fork does not count", async (t) => {
    const { at, run } = await done(t);
    await at.claude("pulls", '[{"url":"https://github.com/o/app/pull/9","isCrossRepository":true}]\n');
    await at.verb("collect", { run });
    assert.deepEqual(await at.branches(), []);
  });

  test("so does one that gh knows nothing about, until it does", async (t) => {
    const { at, run, branch, tip } = await done(t);
    await at.claude("pulls", "HTTP 502\n");
    assert.match((await at.verb("collect", { run })).text, /stays on GitHub, because gh could not say/u);
    at.uninstall("gh");
    assert.match((await at.verb("collect", { run })).text, /gh is not installed\nRun this again\./u);
    assert.deepEqual([await local(at, branch), await at.branches(), await listed(at)], [tip, [branch], 1]);
  });

  test("so does a commit that arrives while the work is being collected", async (t) => {
    const { at, run, branch, tip } = await done(t);
    let late;
    at.onAskPulls(async () => { late ??= await commitThere(at, branch, signed("01: late")); });
    assert.match((await at.verb("collect", { run })).text, /was kept, because somebody has added to it\.\nRun this again/u);
    assert.deepEqual([await local(at, branch), await at.branches(), await listed(at)], [tip, [branch], 1]);
    await at.verb("collect", { run });
    assert.deepEqual([await local(at, branch), await at.branches(), await listed(at)], [late, [], 0]);
  });

  test("work that comes after it was collected can be collected too, beside what the operator did", async (t) => {
    const { at, run, branch, tip } = await done(t);
    await at.verb("collect", { run });
    await git(at.origin, "fetch", "-q", at.project, `${branch}:${branch}`);
    const second = await commitThere(at, branch, signed("01: more"));
    assert.match((await at.verb("status", { run })).text, /has pushed more since: aof cloud collect /u);
    await at.verb("collect", { run });
    assert.deepEqual([await local(at, branch), await at.branches()], [second, []]);

    await git(at.project, "checkout", "-q", branch);
    await git(at.project, "commit", "-q", "--allow-empty", "-m", "mine");
    const own = await git(at.project, "rev-parse", "HEAD");
    await git(at.origin, "fetch", "-q", at.project, `${second}:${branch}`);
    // Not done any more, and pushed a moment ago: a run that was collected once is not refused for that.
    const third = await commitThere(at, branch, signed("01: again"), { files: { [ITEM]: itemIs("in-progress") } });
    const result = await at.verb("collect", { run });
    assert.match(result.text, /is in use, so it was left as it is/u);
    assert.deepEqual([await local(at, branch), result.commit, await local(at, result.branch), await git(at.project, "status", "--porcelain")], [own, third, third, ""]);
    assert.notEqual(tip, second);
  });

  test("rewritten commits are kept and named, and the work comes home as it is now", async (t) => {
    const at = await operator(t);
    const { run, branch } = await start(at);
    const first = await commitThere(at, branch, signed("01: one"), { files: { "secret-idea.txt": "x\n" } });
    await at.verb("status");
    const now = await commitThere(at, branch, signed("01: one, tidied"), { onto: at.base, ...DONE });
    const result = await at.verb("collect", { run });
    const [, ref] = /earlier ones are kept at (\S+)\./u.exec(result.text);
    assert.deepEqual([await local(at, branch), await git(at.project, "rev-parse", ref)], [now, first]);
    // Dropping a commit that was collected already goes back with it, and keeps that one too.
    await git(at.origin, "fetch", "-q", at.project, `${branch}:${branch}`);
    const extra = await commitThere(at, branch, signed("01: too much"));
    await at.verb("collect", { run });
    await git(at.origin, "fetch", "-q", at.project, `${now}:refs/heads/${branch}`);
    const again = await at.verb("collect", { run });
    assert.equal(await local(at, branch), now);
    assert.ok(again.text.includes(extra.slice(0, 10)));
  });

  test("work that does not start from what was sent is refused, and nothing is removed", async (t) => {
    const at = await operator(t);
    const { run, branch } = await start(at);
    const tree = await git(at.origin, "rev-parse", `${at.base}^{tree}`);
    await git(at.origin, "update-ref", `refs/heads/${branch}`, await git(at.origin, "commit-tree", tree, "-m", signed("01: from nothing\n\nAof-Cloud: stopped")));
    await assert.rejects(at.verb("collect", { run }), (error) => error.code === "cloud-branch-rewritten" && /does not start from the commit that was sent/u.test(error.message));
    assert.deepEqual([await local(at, branch), await at.branches(), await listed(at)], ["", [branch], 1]);
  });
});

describe("a draft pull request from a run in Claude's cloud", { concurrency: 4 }, () => {
  test("it is opened from the run's branch, which stays on GitHub", async (t) => {
    const { at, run, branch } = await done(t);
    const result = await at.verb("collect", { run, pr: true });
    assert.equal(result.pr, "https://github.com/o/app/pull/7");
    const said = await at.ghSaid();
    assert.match(said, /^pr\ncreate\n--draft\n--repo\no\/app\n--head\n\S+\n--base\nmain\n--title\n01: Tidy up\n[\s\S]*not been reviewed/u);
    assert.ok(said.includes(`\n--head\n${branch}\n`));
    assert.deepEqual([await at.branches(), await listed(at)], [[branch], 0]);
  });

  test("one that is there already is named, and no other is opened", async (t) => {
    const { at, run } = await done(t);
    await at.claude("pulls", '[{"url":"https://github.com/o/app/pull/9","isCrossRepository":true},{"url":"https://github.com/o/app/pull/3","isCrossRepository":false}]\n');
    assert.match((await at.verb("collect", { run, pr: true })).text, /There is a pull request already: https:\/\/github\.com\/o\/app\/pull\/3/u);
    await assert.rejects(at.ghSaid(), { code: "ENOENT" });
    await at.claude("pulls", "HTTP 502\n");
    await assert.rejects(at.verb("collect", { run, pr: true }), { code: "cloud-not-published" });
    await assert.rejects(at.ghSaid(), { code: "ENOENT" });
  });

  test("it can follow after its branch was taken away, which puts that back", async (t) => {
    const { at, run, branch, tip } = await done(t);
    await at.verb("collect", { run });
    assert.ok((await at.verb("collect", { run, pr: true })).pr);
    assert.equal(await git(at.origin, "rev-parse", branch), tip);
  });

  test("what the operator put right on the local branch is not in it, and what the run changed is still named", async (t) => {
    const { at, run, branch, tip } = await done(t, { ".github/workflows/ci.yml": "on: push\n" });
    await assert.rejects(at.verb("collect", { run, pr: true }), { code: "cloud-not-published" });
    await git(at.project, "checkout", "-q", branch);
    await git(at.project, "rm", "-q", ".github/workflows/ci.yml"); await git(at.project, "commit", "-qm", "no workflow");
    const result = await at.verb("collect", { run, pr: true });
    assert.match(result.text, /CI \(\.github\/workflows\/ci\.yml\)[\s\S]*commits of yours too\. They are not in the pull request/u);
    assert.match(await at.ghSaid(), /ci\.yml/u);
    assert.equal(result.commit, tip);
  });

  test("a workflow that was moved away is named too", async (t) => {
    const at = await operator(t);
    const text = "on: push\n".repeat(20);
    await mkdir(path.join(at.project, ".github/workflows"), { recursive: true });
    await writeFile(path.join(at.project, ".github/workflows/ci.yml"), text);
    await git(at.project, "add", "-A"); await git(at.project, "commit", "-qm", "ci");
    const { run, branch } = await start(at);
    await commitThere(at, branch, signed("01: accepted"), { files: { ...DONE.files, ".github/workflows/ci.yml": null, "docs/ci.yml": text } });
    assert.match((await at.verb("collect", { run })).text, /CI \(\.github\/workflows\/ci\.yml\)/u);
  });

  test("a workflow that was pushed and taken out again is named, because GitHub may have run it", async (t) => {
    const flow = ".github/workflows/leak.yml";
    const at = await operator(t);
    const { run, branch } = await start(at);
    await commitThere(at, branch, signed("01: one"), { files: { [flow]: "on: push\n" } });
    await commitThere(at, branch, signed("01: accepted"), { files: { ...DONE.files, [flow]: null } });
    await assert.rejects(at.verb("collect", { run, pr: true }), (error) => error.code === "cloud-not-published" && error.message.includes(flow));
    await at.verb("collect", { run, pr: true });
    assert.ok((await at.ghSaid()).includes(flow));

    const other = await operator(t);
    const second = await start(other);
    await commitThere(other, second.branch, signed("01: one"), { files: { [flow]: "on: push\n" } });
    await other.verb("status");
    await commitThere(other, second.branch, signed("01: accepted"), { onto: other.base, ...DONE });
    const result = await other.verb("collect", { run: second.run });
    assert.ok(result.text.includes(`GitHub may have run these CI files already, because the session pushed them to the project itself: ${flow}.`), result.text);
    assert.deepEqual(result.risky, [{ kind: "CI", files: [flow] }]);
  });

  test("the session's question is not said in the operator's name", async (t) => {
    const at = await operator(t);
    const { run, branch } = await start(at);
    await commitThere(at, branch, signed("Fixes #12\n@octocat which one?\n\nAof-Cloud: needs-you"));
    await at.verb("collect", { run, pr: true });
    const said = await at.ghSaid();
    assert.match(said, /Result: needs-you\.\n[\s\S]*It asks:\n\n {4}Fixes #12\n {4}@octocat which one\?/u);
    assert.ok(!/^(Fixes|@octocat)/mu.test(said), said);
  });

  test("a file's name cannot say anything of its own, in the pull request or in the terminal", async (t) => {
    const { at, run } = await done(t, { ".github/workflows/a`\n\nFixes #12\n\n@octocat `": "on: push\n" });
    const named = ".github/workflows/a`\\u{a}\\u{a}Fixes #12\\u{a}\\u{a}@octocat `";
    await assert.rejects(at.verb("collect", { run, pr: true }), (error) => error.code === "cloud-not-published" && error.message.includes(named));
    const { text } = await at.verb("collect", { run, pr: true });
    const said = await at.ghSaid();
    assert.ok(said.includes(`Changes to check first:\n\n    CI: ${named}`), said);
    assert.ok(text.includes(named), text);
    for (const shown of [said, text]) assert.ok(!/^\s{0,3}(Fixes|@octocat)/mu.test(shown), shown);
  });

  test("a changed workflow is named first, and opened the second time", async (t) => {
    const { at, run, branch, tip } = await done(t, { ".github/workflows/ci.yml": "on: push\n" });
    await assert.rejects(at.verb("collect", { run, pr: true }), (error) => error.code === "cloud-not-published" && /ci\.yml/u.test(error.message) && /may have run it already/u.test(error.message));
    await assert.rejects(at.ghSaid(), { code: "ENOENT" });
    assert.deepEqual([await local(at, branch), await at.branches(), await listed(at)], [tip, [branch], 1]);
    assert.ok((await at.verb("collect", { run, pr: true })).pr);
  });
});

test("a whole run, from the start to the work at home", async (t) => {
  const at = await operator(t);
  await at.forgetPool();
  const { run, branch } = await start(at);
  const state = async () => { const { runs: [row] } = await at.verb("status", { run }); return row.result ?? row.state; };
  assert.equal(await state(), "started");
  await commitThere(at, branch, signed("01: machine checked"));
  assert.equal(await state(), "running");
  await commitThere(at, branch, signed("Which licence?\n\nAof-Cloud: needs-you"));
  assert.equal(await state(), "needs-you");
  await at.verb("claude send", { run, message: "MIT" });
  assert.deepEqual((await at.sent()).map(({ message }) => message), ["MIT"]);
  await commitThere(at, branch, signed("01: with MIT"));
  assert.equal(await state(), "running");
  const tip = await commitThere(at, branch, signed("01: accepted"), DONE);
  assert.equal(await state(), "done");
  const result = await at.verb("collect", { run });
  assert.deepEqual([result.session, await local(at, branch), await at.branches(), await state()], [SESSION, tip, [], "done"]);
});
