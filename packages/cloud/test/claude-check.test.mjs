import assert from "node:assert/strict";
import { rm, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, test } from "node:test";
import { git, operator } from "./support/operator.mjs";

const failed = (result) => result.checks.filter((row) => row.ok === false).map((row) => row.id);
const settings = async (dir, id, name = "settings.json") => { await mkdir(dir, { recursive: true }); await writeFile(path.join(dir, name), JSON.stringify({ remote: { defaultEnvironmentId: id } })); };

describe("checking a project for Claude's cloud", { concurrency: 4 }, () => {
  test("a ready project passes on a machine with no pool, and nothing is created", async (t) => {
    const at = await operator(t);
    await at.forgetPool();
    const result = await at.verb("claude check");
    assert.deepEqual([result.ok, failed(result)], [true, []]);
    assert.match(result.text, /This project is ready for Claude's cloud\.$/u);
    assert.match(result.text, /note\s+github-app\s+aof cannot tell whether the Claude GitHub App covers o\/app\. Look at https:\/\/github\.com\/apps\/claude/u);
    assert.deepEqual([await at.branches(), await at.claudeCalls(), await at.records.list()], [[], [], []]);
    assert.ok(!JSON.stringify(result).includes("someone@example"), "who is signed in is not repeated");
  });

  const auth = (fields) => (at) => at.claude("auth.json", JSON.stringify({ loggedIn: true, authMethod: "claude.ai", ...fields }));
  for (const [missing, row, spoil, whatToDo] of [
    ["claude is not installed", "claude", (at) => at.uninstall("claude"), /Install Claude Code/u],
    ["claude is too old for --cloud", "claude", (at) => at.claude("help", "  --continue  Continue\n"), /Update Claude Code/u],
    ["claude is signed in with an API key", "sign-in", auth({ authMethod: "api_key" }), /Sign in with a claude\.ai account/u],
    ["an API key is used instead of the sign-in", "sign-in", auth({ apiKeySource: "ANTHROPIC_API_KEY" }), /claude\.ai account[\s\S]*unset ANTHROPIC_API_KEY/u],
    ["claude is not signed in", "sign-in", auth({ loggedIn: false, authMethod: "none" }), /claude\.ai account/u],
    ["origin is not on GitHub", "github", (at) => git(at.project, "remote", "set-url", "origin", "https://user:hunter2@notgithub.com/o/app.git"), /Claude's cloud needs GitHub/u],
    ["there is no origin", "github", (at) => git(at.project, "remote", "remove", "origin"), /Claude's cloud needs GitHub/u],
    ["aof's commands are not committed", "aof-commands", async (at) => { await git(at.project, "rm", "-rq", "--cached", ".claude"); await git(at.project, "commit", "-qm", "without"); }, /Commit `\.claude\/commands\/aof`/u],
    ["gh cannot push", "push", (at) => at.claude("may-push", "false\n"), /Sign in with an account that can/u],
    ["gh is not installed", "push", (at) => at.uninstall("gh"), /Install the GitHub CLI/u],
  ]) {
    test(`it is not ready when ${missing}, and says what to do`, async (t) => {
      const at = await operator(t);
      await spoil(at);
      const result = await at.verb("claude check");
      if (row === "claude" && missing.includes("installed")) assert.deepEqual(failed(result), ["claude", "sign-in"]);
      else assert.deepEqual(failed(result), [row]);
      assert.match(result.checks.find((check) => check.id === row).detail, whatToDo);
      assert.match(result.text, /is not ready for Claude's cloud/u);
      assert.ok(!result.text.includes("hunter2"));
    });
  }

  test("the environment that applies is named, and whose it is", async (t) => {
    const at = await operator(t);
    const [own, project] = [path.join(path.dirname(at.project), "claude-world/home"), path.join(at.project, ".claude")];
    const said = async () => (await at.verb("claude check")).checks.find((row) => row.id === "environment").detail;
    assert.match(await said(), /Claude picks one.*\/remote-env/u);
    await settings(own, "env_mine");
    assert.match(await said(), /^env_mine: your default/u);
    await settings(project, "env_project");
    assert.match(await said(), /^env_project: this project's/u);
    await settings(project, "env_local", "settings.local.json");
    assert.match(await said(), /^env_local: this project's/u);
    // Claude Code ignores a self-hosted one that a repository names.
    await rm(path.join(project, "settings.local.json"));
    await settings(project, "ccpool_theirs");
    assert.match(await said(), /^env_mine/u);
  });
});
