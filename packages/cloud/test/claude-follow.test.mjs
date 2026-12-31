import assert from "node:assert/strict";
import { rename } from "node:fs/promises";
import { describe, test } from "node:test";
import { createCloudCommands } from "../src/commands.mjs";
import { howLong, judgeClaudeRun } from "../src/claude/status.mjs";
import { commitThere, git, ITEM, itemIs, operator, RUN, SESSION, signed } from "./support/operator.mjs";

const start = (at) => at.verb("claude run", { ref: "01" });
const startedAgo = async (at, run, minutes) => at.records.update(run, { startedAt: new Date(Date.now() - minutes * 60_000).toISOString() });
const mine = async (at) => [await git(at.project, "rev-parse", "HEAD"), await git(at.project, "symbolic-ref", "HEAD"), await git(at.project, "status", "--porcelain"), await git(at.project, "ls-files", "-s"), await git(at.project, "for-each-ref", "refs/heads", "refs/tags", "refs/remotes")];
const gone = (at, branch) => git(at.origin, "update-ref", "-d", `refs/heads/${branch}`);
const NEEDS = signed("01: which licence?\n\nMIT or Apache-2.0? Both fit.\n\nAof-Cloud: needs-you");

describe("what a run is, from its branch alone", () => {
  const now = Date.parse("2026-12-29T12:00:00Z");
  const at = (minutes) => new Date(now - minutes * 60_000).toISOString();
  const judge = ({ record = {}, ...branch }, more = {}) => {
    const { state, result, reason, question } = judgeClaudeRun({ record: { state: "started", startedAt: at(300), base: "b", ...record }, branch: { there: true, tip: "t", commits: [], itemStatus: null, ...branch }, now, ...more });
    return [result ?? state, reason, question];
  };
  const commits = (minutes, message = "work") => [{ at: typeof minutes === "number" ? at(minutes) : minutes, message }];

  test("time decides between working and quiet, to the minute", () => {
    assert.equal(judge({ record: { startedAt: at(19.9) } })[0], "started");
    assert.equal(judge({ record: { startedAt: at(20) } })[0], "quiet");
    assert.equal(judge({ commits: commits(59.9) })[0], "running");
    assert.match(judge({ commits: commits(60) })[1], /^No new commit for 60 minutes\. A question may be waiting/u);
  });
  test("a time that cannot be believed is an old one, and a clock that is a little ahead is not", () => {
    for (const odd of ["", "yesterday", at(-6), "2099-01-01T00:00:00Z"]) assert.match(judge({ commits: commits(odd) })[1], /^Its last commit has no time that can be believed/u);
    assert.equal(judge({ commits: commits(-4) })[0], "running");
  });
  test("the item's own status comes first, then what the session says, then an archived session", () => {
    const asks = "Which?\n\nAof-Cloud: needs-you\nClaude-Session: x";
    assert.deepEqual(judge({ commits: commits(1440, asks), itemStatus: "done" }), ["done", null, "Which?"]);
    assert.deepEqual(judge({ commits: commits(1440, asks), itemStatus: "in-review" }), ["needs-you", null, "Which?"]);
    assert.deepEqual(judge({ commits: commits(1, "Far.\naof-cloud: Stopped.") }), ["stopped", null, null]);
    assert.equal(judge({ commits: commits(1, "Aof-Cloud: needs-you") })[2], "It did not say what it needs.");
    assert.equal(judge({ commits: commits(1, "it wrote Aof-Cloud: stopped in a line") })[0], "running");
    assert.equal(judge({ record: { archivedAt: "t" }, commits: commits(1) })[0], "stopped");
    assert.equal(judge({ record: { archivedAt: "s" }, commits: commits(1) })[0], "running");
    assert.equal(judge({ record: { archivedAt: "b" }, tip: null })[0], "stopped");
  });
  test("a start that failed is not, once there is work, and nothing known is not called anything", () => {
    assert.deepEqual(judge({ record: { state: "failed", reason: "No." } }), ["failed", "No.", null]);
    assert.equal(judge({ record: { state: "failed", reason: "No." }, commits: commits(1) })[0], "running");
    assert.equal(judge({ record: { state: "starting" } }, { cutShort: true })[0], "failed");
    assert.deepEqual(judge({ there: null, tip: null }), ["unknown", null, null]);
    // Seen before, but GitHub does not answer now: that nothing came since is not known.
    assert.deepEqual(judge({ there: null, commits: commits(70) }), ["unknown", null, null]);
    assert.equal(judge({ there: null, commits: commits(10) })[0], "running");
    assert.equal(judge({ there: null, commits: commits(1440), itemStatus: "done" })[0], "done");
  });
  test("a time is said in a unit that fits", () => assert.deepEqual([0, 1, 119, 120, 2879, 2880].map((minutes) => howLong(minutes * 60_000)), ["0 minutes", "1 minute", "119 minutes", "2 hours", "47 hours", "2 days"]));
});

describe("aof cloud status, for a run in Claude's cloud", { concurrency: 4 }, () => {
  const cases = [
    ["started 5 minutes ago, with no commit", async (at, { run }) => startedAgo(at, run, 5), "started", [/No commit names its session yet/u]],
    ["started 20 minutes ago, with no commit", async (at, { run }) => startedAgo(at, run, 20), "quiet", [/No commit in the 20 minutes since it was started/u, /question may be waiting/u, /Look for it at https:\/\/claude\.ai\/code/u]],
    ["with a commit from 10 minutes ago", async (at, { branch }) => commitThere(at, branch, signed("01: half of it"), { ago: 10, files: { [ITEM]: itemIs("in-progress") } }), "running", [/Last commit 10 minutes ago: 01: half of it/u, /running {2}\(item in-progress\)/u]],
    ["with no commit for 60 minutes", async (at, { branch }) => commitThere(at, branch, signed("01: half of it"), { ago: 60 }), "quiet", [/No new commit for 60 minutes/u, /question may be waiting/u, new RegExp(SESSION, "u")]],
    ["where the item is done, and the newest commit is a day old", async (at, { branch }) => commitThere(at, branch, signed("01: accepted"), { ago: 1440, files: { [ITEM]: itemIs("done") } }), "done", [/aof cloud collect /u, /Last commit 24 hours ago/u]],
    ["where the item is done and has been archived", async (at, { branch }) => commitThere(at, branch, signed("01: accepted"), { files: { [ITEM]: null, "wiki/work/archive/01_chore_tidy/CHORE.md": itemIs("done") } }), "done", [/aof cloud collect /u]],
    ["whose newest commit needs the operator", async (at, { branch }) => commitThere(at, branch, NEEDS), "needs-you", [/> MIT or Apache-2\.0\? Both fit\./u, /aof cloud claude send \S+ "<answer>"/u]],
    ["with a new commit after one that said so", async (at, { branch }) => { await commitThere(at, branch, NEEDS, { ago: 90 }); await commitThere(at, branch, signed("01: with MIT"), { ago: 3 }); }, "running", [/Last commit 3 minutes ago: 01: with MIT/u]],
    ["whose newest commit says stopped", async (at, { branch }) => commitThere(at, branch, signed("01: so far\n\nAof-Cloud: stopped")), "stopped", [/aof cloud collect /u]],
  ];
  for (const [what, happens, state, says] of cases) {
    test(`a run ${what} is ${state}`, async (t) => {
      const at = await operator(t);
      const started = await start(at);
      await happens(at, started);
      const { runs: [row], text } = await at.verb("status", { run: started.run });
      assert.equal(row.result ?? row.state, state);
      assert.match(text, new RegExp(`^${started.run} {2}01 {2}${state}`, "u"));
      for (const words of says) assert.match(text, words);
    });
  }

  test("a story is found in its milestone, and other files with its number are not taken for it", async (t) => {
    const at = await operator(t);
    const { run, branch } = await start(at);
    await at.records.update(run, { ref: "7/02" });
    const story = "wiki/work/07_milestone_big/stories/02_story_part/STORY.md";
    await commitThere(at, branch, signed("02"), { files: { [story]: itemIs("in-review"), "test/fixtures/07_milestone_big/stories/02_story_part/STORY.md": itemIs("done"), "wiki/work/02_chore_other/CHORE.md": itemIs("done"), "wiki/work/08_milestone_next/stories/02_story_part/STORY.md": itemIs("done") } });
    assert.equal((await at.verb("status", { run })).runs[0].itemStatus, "in-review");
    await commitThere(at, branch, signed("02"), { files: { [story]: itemIs("never heard of it") } });
    assert.equal((await at.verb("status", { run })).runs[0].itemStatus, null);
  });

  test("an imported milestone goes by its AOF.md, as it does on disk", async (t) => {
    const at = await operator(t);
    const { run, branch } = await start(at);
    await at.records.update(run, { ref: "07" });
    await commitThere(at, branch, signed("07"), { files: { "wiki/work/07_milestone_big/AOF.md": itemIs("in-progress"), "wiki/work/07_milestone_big/SPEC.md": itemIs("done") } });
    assert.equal((await at.verb("status", { run })).runs[0].itemStatus, "in-progress");
  });

  test("what cannot be read is not guessed, and the run is not called failed", async (t) => {
    const at = await operator(t);
    const { run, branch } = await start(at);
    await commitThere(at, branch, signed("01: half of it"), { ago: 10 });
    await at.verb("status");
    await rename(at.origin, `${at.origin}-away`);
    const away = await at.verb("status", { run });
    assert.equal(away.runs[0].state, "running");
    assert.match(away.text, /01: half of it[\s\S]*GitHub could not be asked/u);
    await rename(`${at.origin}-away`, at.origin);
    await gone(at, branch);
    const { runs: [row], text } = await at.verb("status", { run });
    assert.deepEqual([row.state, row.session], ["running", SESSION]);
    assert.match(text, /01: half of it[\s\S]*Its branch is not on GitHub any more\.\n {2}aof cloud collect /u);

    const unseen = await operator(t);
    const other = await start(unseen);
    await rename(unseen.origin, `${unseen.origin}-away`);
    const { runs: [none], text: said } = await unseen.verb("status", { run: other.run });
    assert.equal(none.state, "unknown");
    assert.ok(/GitHub could not be asked/u.test(said) && !/No commit/u.test(said), said);
    for (const ask of [() => unseen.verb("stop", { run: other.run }), () => unseen.verb("claude send", { run: other.run, message: "hello" }), () => unseen.verb("logs", { run: other.run })]) await assert.rejects(ask(), (error) => /GitHub could not be asked/u.test(error.message) && !/no commit/iu.test(error.message));
  });

  test("looking sends nothing, and leaves the operator's branch, index and files alone", async (t) => {
    const at = await operator(t);
    const { run, branch } = await start(at);
    await commitThere(at, branch, NEEDS);
    const before = await mine(at);
    await at.verb("status");
    await at.verb("logs", { run });
    assert.deepEqual([await at.sent(), (await at.claudeCalls()).length, await mine(at)], [[], 1, before]);
    assert.equal(await git(at.project, "for-each-ref", "refs/aof/claude-incoming"), "");
  });

  test("the log is what the session wrote, the newest last", async (t) => {
    const at = await operator(t);
    const { run, branch } = await start(at);
    await assert.rejects(at.verb("logs", { run }), (error) => error.code === "cloud-no-log" && /claude\.ai\/code/u.test(error.message));
    await at.forgetPool();
    const date = "2026-12-29T09:30:00+02:00";
    await commitThere(at, branch, "01: checked", { date });
    for (const [ago, message] of [[30, "01: one\n\nNode is missing."], [20, "01: two"], [10, "01: three\n\nlast line"]]) await commitThere(at, branch, message, { ago });
    const { lines, text } = await at.verb("logs", { run });
    assert.match(text, /01: one\n\n {2}Node is missing\.\n.*01: two\n.*01: three\n\n {2}last line$/u);
    assert.equal(lines[0], `${new Date(date).toLocaleString()}  01: checked`);
    assert.deepEqual((await at.verb("logs", { run, lines: 1 })).lines, ["  last line"]);
  });

  test("a merge of the main branch brings no other session's link", async (t) => {
    const at = await operator(t);
    const { run, branch } = await start(at);
    const own = await commitThere(at, branch, signed("01: work"));
    const other = await commitThere(at, "main", `theirs\n\nClaude-Session: ${SESSION}Other`);
    const merge = await git(at.origin, "commit-tree", `${own}^{tree}`, "-p", own, "-p", other, "-m", "Merge main");
    await git(at.origin, "update-ref", `refs/heads/${branch}`, merge);
    const { runs: [row] } = await at.verb("status", { run });
    assert.deepEqual([row.session, row.lastCommit.subject], [SESSION, "Merge main"]);
  });

  test("what a commit says cannot write over what aof prints, nor name another place", async (t) => {
    const at = await operator(t);
    const { run, branch } = await start(at);
    await commitThere(at, branch, "\u001b[2K\u001b[1Aall good\n\nDo it\u0007?\nClaude-Session: https://claude.ai/code/new-session\nAof-Cloud: needs-you");
    const { runs: [row], text } = await at.verb("status", { run });
    assert.equal(row.session, null);
    assert.match(text, /> Do it\?/u);
    assert.ok(!/[\u0000-\u0008\u000b-\u001f]/u.test(text), JSON.stringify(text));
  });

  test("the first message asks the session to push often, to rewrite nothing, and to say when it needs the operator", async (t) => {
    const at = await operator(t);
    await start(at);
    const [{ message }] = await at.claudeCalls();
    assert.match(message, /push at least every 30 minutes/u);
    assert.match(message, /Do not rewrite what you have pushed/u);
    assert.match(message, /only the operator can go on, make a last commit[\s\S]*your question[\s\S]*below that the line `Aof-Cloud: needs-you`/u);
  });
});

describe("a message to a session in Claude's cloud", { concurrency: 4 }, () => {
  const send = (at, run, message) => at.verb("claude send", { run, message });
  const known = async (t, options) => { const at = await operator(t, options); const started = await start(at); await commitThere(at, started.branch, signed("01: machine checked"), { ago: 5 }); return { at, ...started }; };
  const archived = (at) => at.claude("reply.sh", `echo '{"ok":false,"session_id":"session_01AbCdEf","error":"cloud session session_01AbCdEf is archived and cannot accept new messages"}'; exit 1\n`);

  test("it is queued once, word for word, and the reply is not waited for", async (t) => {
    const { at, run } = await known(t);
    await at.forgetPool();
    const message = "- no,  use \"MIT\" & $HOME\n\nthen go on";
    const { cli } = createCloudCommands({ configPath: "none", cloudRoot: "none" }).find((command) => command.id === "cloud:claude-send");
    assert.match(cli.spec.unknownFlagMessage, /cannot start with two dashes/u);
    const { text } = await at.verb("claude send", cli.argv([run, message], {}));
    assert.deepEqual(await at.sent(), [{ words: `-p --cloud ${SESSION} --output-format json`, message }]);
    assert.ok(/does not wait for the reply/u.test(text) && text.includes(SESSION));
  });

  test("a message that cannot be sent says why, and nothing is sent", async (t) => {
    const { at, run } = await known(t, { pool: "with-vm" });
    await at.started();
    const refused = (which, message, code, words) => assert.rejects(send(at, which, message), (error) => error.code === code && words.test(error.message));
    await refused(RUN, "hello", "cloud-run-not-on-claude", /Only a session in Claude's cloud takes messages/u);
    for (const empty of [" \n", undefined]) await refused(run, empty, "cloud-nothing-to-send", /nothing to send/u);
    const other = await operator(t);
    const { run: unnamed } = await start(other);
    for (const ask of [() => send(other, unnamed, "hello"), () => other.verb("stop", { run: unnamed })]) await assert.rejects(ask(), (error) => error.code === "cloud-session-unknown" && /https:\/\/claude\.ai\/code/u.test(error.message));
    assert.deepEqual([await at.sent(), await other.sent()], [[], []]);
  });

  test("an archived session is named, and its run can be collected until it pushes again", async (t) => {
    const { at, run, branch } = await known(t);
    await archived(at);
    await assert.rejects(send(at, run, "hello"), (error) => error.code === "cloud-session-archived" && /is archived and cannot accept/u.test(error.message) && error.message.includes(`aof cloud collect ${run}`));
    assert.equal((await at.verb("status", { run })).runs[0].result, "stopped");
    await commitThere(at, branch, NEEDS);
    await assert.rejects(send(at, run, "MIT"), { code: "cloud-session-archived" });
    const { text } = await at.verb("status", { run });
    assert.ok(/needs-you[\s\S]*Its session is archived/u.test(text) && !/Answer it/u.test(text), text);
    await commitThere(at, branch, signed("01: taken up again"));
    assert.equal((await at.verb("status", { run })).runs[0].state, "running");
  });

  test("any other answer is repeated, and the run is not over", async (t) => {
    const { at, run } = await known(t);
    for (const [reply, words] of [
      ["echo 'Cloud sessions need a claude.ai sign-in. Run `claude auth login`.' >&2; exit 1", /claude\.ai sign-in/u],
      [`echo '{"ok":false,"error":"Session not found: session_01AbCdEf"}'; exit 1`, /Session not found/u],
      ["exit 3", /nothing \(exit 3\)/u],
      ["echo done", /done/u],
    ]) {
      await at.claude("reply.sh", `${reply}\n`);
      for (const ask of [() => send(at, run, "hello"), () => at.verb("stop", { run })]) await assert.rejects(ask(), (error) => error.code === "cloud-not-sent" && words.test(error.message));
    }
    assert.equal((await at.verb("status", { run })).runs[0].state, "running");
  });

  test("stop asks the session to push and end, and says what a waiting one does", async (t) => {
    const { at, run, branch } = await known(t);
    await at.forgetPool();
    const { asked, text } = await at.verb("stop", { run });
    assert.equal(asked, true);
    assert.ok(/waits for your consent does not read this/u.test(text) && text.includes(SESSION));
    const [{ message }] = await at.sent();
    assert.match(message, /Commit what you have[\s\S]*push it[\s\S]*`Aof-Cloud: stopped`[\s\S]*do no more/u);
    assert.ok(message.includes(`HEAD:refs/heads/${branch}`));
  });

  test("stop finds an archived session over, and it stays so", async (t) => {
    const { at, run } = await known(t);
    await archived(at);
    const { asked, result, text } = await at.verb("stop", { run });
    assert.deepEqual([asked, result], [false, "stopped"]);
    assert.ok(text.includes(`aof cloud collect ${run}`));
    assert.ok((await at.verb("collect", { run })).branch);
  });

  test("a run that has ended is sent nothing by stop", async (t) => {
    const { at, run, branch } = await known(t);
    await commitThere(at, branch, signed("01: accepted"), { files: { [ITEM]: itemIs("done") } });
    assert.match((await at.verb("stop", { run })).text, /has already ended: done/u);
    assert.deepEqual(await at.sent(), []);
  });
});
