import assert from "node:assert/strict";
import { rename } from "node:fs/promises";
import { describe, test } from "node:test";
import { exec } from "../src/exec.mjs";
import { standInVm, TOKEN } from "./support/stand-in-vm.mjs";

const ended = (vm) => vm.until(async () => { const status = await vm.status(); return status?.state === "ended" ? status : null; }, "the run ended");

describe("the supervisor and its two secrets", { concurrency: 3 }, () => {
  test("a token Claude refuses, or a repository it cannot push to, ends the run before the item starts", async (t) => {
    const refused = await standInVm(t, { goodToken: "another", job: "touch started" });
    assert.deepEqual(await refused.launch().then(({ ok, step }) => [ok, step]), [false, "claude-sign-in"]);
    const away = await standInVm(t, { job: "touch started" });
    await rename(away.remote, `${away.remote}.away`);
    const answer = await away.launch();
    assert.deepEqual([answer.ok, answer.step], [false, "first-push"]);
    for (const vm of [refused, away]) assert.ok(!(await exec(["ls", vm.projectDir])).stdout.includes("started"));
  });

  test("a token in the work stops the run and is never pushed; one in a log is cut out", async (t) => {
    const inWork = await standInVm(t, { job: `echo "$CLAUDE_CODE_OAUTH_TOKEN" > leak.txt; while [ ! -f "$HOME/stops" ]; do sleep 1; done` });
    const inLog = await standInVm(t, { job: `echo "$CLAUDE_CODE_OAUTH_TOKEN"; printf done > "$HOME/item-status"` });
    for (const vm of [inWork, inLog]) {
      await vm.launch();
      assert.equal((await ended(vm)).result, "needs-you");
      const { stdout } = await exec(["git", "log", "--all", "-p", "--text"], { cwd: vm.remote });
      assert.ok(stdout.length > 0 && !stdout.includes(TOKEN));
    }
    assert.equal(await inLog.show("log", "loop.txt"), "[token removed]\n");
  });

  test("the job gets the Claude token and no way to the push key; neither is in a process's arguments", async (t) => {
    const vm = await standInVm(t, { job: `env > "$HOME/job-env"; ps -axww -o command > "$HOME/processes"; printf done > "$HOME/item-status"` });
    await vm.launch();
    await ended(vm);
    const env = await vm.read("job-env");
    assert.match(env, /CLAUDE_CODE_OAUTH_TOKEN=/u);
    assert.ok(!env.includes(vm.runDir), "the job is not told where the agent is");
    const processes = await vm.read("processes");
    assert.ok(processes.includes("supervisor.mjs") && !processes.includes(TOKEN) && !processes.includes("PRIVATE KEY"));
    const kept = await exec(["grep", "-rlE", `${TOKEN}|PRIVATE KEY`, vm.runDir]);
    assert.equal(kept.stdout, "");
  });
});
