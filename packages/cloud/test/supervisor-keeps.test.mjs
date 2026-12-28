// What is left on a VM, and for how long. The operator's machine destroys a VM on these answers.
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, test } from "node:test";
import { exec } from "../src/exec.mjs";
import { standInVm, TOKEN } from "./support/stand-in-vm.mjs";

const ended = (vm) => vm.until(async () => { const status = await vm.status(); return status?.state === "ended" ? status : null; }, "the run ended");

describe("what a VM keeps, and hands over", { concurrency: 4 }, () => {
  test("the VM itself says whether its run is still going, and hands over what a dead supervisor left", async (t) => {
    const vm = await standInVm(t, { job: `echo one > one.txt; sleep 600 & echo $! > "$HOME/child"; wait`, pace: { saveMs: 600_000 } });
    const { pid } = await vm.launch();
    await vm.until(async () => (await vm.read("child")).trim() !== "", "the job was at work");
    await vm.until(async () => JSON.parse(await vm.read("r/log/status.json")).state === "running", "it said so");
    assert.equal((await vm.handOver(TOKEN)).going, true);
    process.kill(pid, "SIGKILL");
    await writeFile(path.join(vm.projectDir, "two.txt"), "two\n");
    const left = await vm.until(async () => { const answer = await vm.handOver(TOKEN); return answer.going ? null : answer; }, "the supervisor was gone");
    assert.deepEqual([Object.keys(left.heads).sort(), left.unsaved], [["log", "main"], []]);
    assert.equal((await exec(["git", "show", `${left.heads.main}:two.txt`], { cwd: vm.projectDir })).stdout, "two\n");
    // The loop it left behind has been ended, so nothing changes the work after that save.
    await vm.until(async () => (await exec(["ps", "-p", (await vm.read("child")).trim()])).code !== 0, "the loop had ended");
  });

  test("losing its log folder neither ends the run nor its saves", async (t) => {
    const vm = await standInVm(t, { job: `rm -rf "$HOME/r/log"; echo work > hours.txt; sleep 4; echo more > last.txt; printf done > "$HOME/item-status"` });
    await vm.launch();
    assert.equal((await ended(vm)).result, "done");
    assert.equal(await vm.show("main", "last.txt"), "more\n");
  });

  test("it promises to keep the work no longer than its lease lasts", async (t) => {
    const leaseUntil = new Date(Date.now() + 20_000).toISOString();
    const vm = await standInVm(t, { leaseUntil, job: `mv "$HOME/work.git" "$HOME/away.git"; printf done > "$HOME/item-status"` });
    await vm.launch();
    const local = await vm.until(async () => { const status = JSON.parse(await vm.read("r/log/status.json") || "{}"); return status.state === "ended" ? status : null; }, "it ended without a push");
    assert.equal(local.work.fetchBy, leaseUntil);
  });

  test("work that holds the token waits on the VM for as long as was promised", async (t) => {
    const vm = await standInVm(t, { job: `echo work > hours.txt; echo "$CLAUDE_CODE_OAUTH_TOKEN" > .dump; printf done > "$HOME/item-status"` });
    const { pid } = await vm.launch();
    const status = await ended(vm);
    assert.ok(Date.parse(status.work.fetchBy) > Date.now());
    assert.match(status.work.unsaved.join(), /holds the Claude token/u);
    const holds = await vm.read("holds");
    await vm.until(async () => (await vm.read("holds")).length > holds.length, "it was held again");
    assert.ok(!/^0m$/mu.test(await vm.read("holds")));
    process.kill(pid, 0);
  });

  test("nothing starts until the operator's machine has said go", async (t) => {
    const vm = await standInVm(t, { job: `touch "$HOME/started"`, pace: { goMs: 3_000 } });
    const { ok, pid } = await vm.launch({ go: false });
    assert.equal(ok, true);
    await vm.until(async () => { try { process.kill(pid, 0); return false; } catch { return true; } }, "it gave up waiting");
    assert.equal((await exec(["ls", path.join(vm.home, "started")])).code !== 0, true);
    assert.match(await vm.read("r/log/supervisor.txt"), /nobody said go/u);
    // And the word can no longer be given: `run` makes this file only where there is none.
    assert.notEqual((await exec(["bash", "-c", 'set -C && : > "$1"', "-", path.join(vm.runDir, "go")])).code, 0);
  });
});
