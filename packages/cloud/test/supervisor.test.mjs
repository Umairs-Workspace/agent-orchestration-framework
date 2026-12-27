import assert from "node:assert/strict";
import { rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, test } from "node:test";
import { standInVm } from "./support/stand-in-vm.mjs";

const ended = (vm) => vm.until(async () => { const status = await vm.status(); return status?.state === "ended" ? status : null; }, "the run ended");

describe("how the supervisor ends a run", { concurrency: 3 }, () => {
  test("it reports done from the item's own status, with the work and the logs pushed", async (t) => {
    const vm = await standInVm(t, { job: `mkdir -p "$HOME/.claude/projects/p"; echo '{"said":"hi"}' > "$HOME/.claude/projects/p/s.jsonl"; echo built > built.txt; sleep 1; echo "all green"; printf done > "$HOME/item-status"` });
    assert.equal((await vm.launch()).ok, true);
    const status = await ended(vm);
    assert.deepEqual([status.result, status.itemStatus, status.work.confirmed], ["done", "done", true]);
    assert.equal(await vm.show("main", "built.txt"), "built\n");
    assert.match(await vm.files("log"), /loop\.txt[\s\S]*status\.json[\s\S]*transcripts\/p\/s\.jsonl/u);
    // The hold is renewed while it works, and let go at the end.
    await vm.until(async () => (await vm.read("holds")).trim().endsWith("0m"), "the hold was released");
    assert.match(await vm.read("holds"), /^90m\n(90m\n)*0m\n$/u);
  });

  test("a loop that exits 0 with its item unfinished needs the operator", async (t) => {
    const vm = await standInVm(t, { job: "echo '253/01 halted: tests are red'; exit 0" });
    await vm.launch();
    const status = await ended(vm);
    assert.equal(status.result, "needs-you");
    assert.match(status.reason, /in-progress[\s\S]*tests are red/u);
  });

  test("a waiting question is the reason it needs the operator", async (t) => {
    const vm = await standInVm(t, { job: "exit 0", questions: [{ ref: "99", question: "Someone else's?" }, { ref: "253/01", question: "Which port?" }] });
    await vm.launch();
    assert.match((await ended(vm)).reason, /1 question is waiting: Which port\?/u);
  });

  test("stop asks the loop first, ends it if it will not go, and still saves", async (t) => {
    const vm = await standInVm(t, { job: "echo part > part.txt; trap '' TERM; sleep 600" });
    await vm.launch();
    await vm.until(async () => (await vm.status())?.state === "running", "it was running");
    await writeFile(path.join(vm.runDir, "stop"), "");
    const status = await ended(vm);
    assert.deepEqual([status.result, status.reason], ["stopped", "You asked it to stop."]);
    assert.equal(await vm.read("stops"), "x\nx\n");
    assert.equal(await vm.show("main", "part.txt"), "part\n");
  });

  test("the time limit stops it", async (t) => {
    const vm = await standInVm(t, { hours: 3 / 3600, job: `while [ ! -f "$HOME/stops" ]; do sleep 1; done` });
    await vm.launch();
    const status = await ended(vm);
    assert.equal(status.result, "stopped");
    assert.match(status.reason, /limit/u);
  });

  test("while the last push cannot be confirmed the VM stays up, and the work is sent when it can be", async (t) => {
    const vm = await standInVm(t, { job: `echo late > late.txt; mv "$HOME/work.git" "$HOME/away.git"; printf done > "$HOME/item-status"` });
    await vm.launch();
    const local = await vm.until(async () => { const text = await vm.read("r/log/status.json"); const status = text && JSON.parse(text); return status?.state === "ended" ? status : null; }, "it ended without a push");
    assert.equal(local.work.confirmed, false);
    assert.ok(Date.parse(local.work.fetchBy) > Date.now());
    assert.ok(!(await vm.read("holds")).includes("0m\n0m") && !/(^|\n)0m/u.test(await vm.read("holds")), "still held");
    await rename(path.join(vm.home, "away.git"), vm.remote);
    const status = await vm.until(async () => { const status = await vm.status(); return status?.work.confirmed ? status : null; }, "the push was confirmed");
    assert.equal(status.result, "done");
    assert.equal(await vm.show("main", "late.txt"), "late\n");
  });
});
