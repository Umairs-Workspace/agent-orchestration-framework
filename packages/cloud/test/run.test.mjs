import assert from "node:assert/strict";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, test } from "node:test";
import { vm } from "./support/fixtures.mjs";
import { setTimeout as sleep } from "node:timers/promises";
import { git, operator, TOKEN } from "./support/operator.mjs";

const creates = async (at) => (await at.pool()).calls?.filter(([verb]) => verb === "create") ?? [];

describe("starting a cloud run", { concurrency: 4 }, () => {
  test("nothing is created for an item that cannot be sent as it is", async (t) => {
    const at = await operator(t);
    await assert.rejects(at.verb("vm run", { ref: "99" }), { code: "ref-not-found" });
    await assert.rejects(at.verb("vm run", { ref: "01", hours: 13 }), /at most 12/u);
    await mkdir(path.join(at.project, "wiki/work/backlog/chore_later"), { recursive: true });
    await writeFile(path.join(at.project, "wiki/work/backlog/chore_later/CHORE.md"), "---\ntype: chore\ntitle: Later\nstatus: not-started\n---\n");
    await assert.rejects(at.verb("vm run", { ref: "later" }), /needs a number first/u);
    await writeFile(path.join(at.item, "notes.md"), "not committed\n");
    await assert.rejects(at.verb("vm run", { ref: "01" }), { code: "cloud-item-not-committed" });
    await rm(path.join(at.item, "notes.md"));
    await assert.rejects(at.verb("vm run", { ref: "01" }, { work: { worktree: { prepare: { command: "sh" } } } }), { code: "worktree-prepare-declaration-invalid" });
    const done = await operator(t, { status: "done" });
    await assert.rejects(done.verb("vm run", { ref: "01" }), { code: "cloud-item-done" });
    assert.deepEqual([await creates(at), await creates(done), await at.keys()], [[], [], []]);
  });

  test("an item that already has a VM gets that run back, not a second one", async (t) => {
    const at = await operator(t, { pool: "with-vm" });
    const result = await at.verb("vm run", { ref: "01" });
    assert.deepEqual([result.existing, result.run], [true, "1227-1542-k3f9"]);
    assert.deepEqual(await creates(at), []);
  });

  test("a full pool is refused with who holds it", async (t) => {
    const at = await operator(t, { pool: { maxVms: 1, vms: [vm({ leaseHolder: "earshot" })] } });
    await assert.rejects(at.verb("vm run", { ref: "01" }), (error) => error.code === "cloud-pool-full" && /earshot/u.test(error.message));
    assert.deepEqual([await creates(at), await at.keys()], [[], []]);
  });

  test("a full pool is not given a run's own stopped VM to destroy", async (t) => {
    const at = await operator(t, { pool: { maxVms: 1, vms: [vm({ state: "stopped", dormant: true, leased: false, leaseHolder: null })] } });
    await at.started();
    await assert.rejects(at.verb("vm run", { ref: "01" }), (error) => error.code === "cloud-pool-full" && /cloud run 1227-1542-k3f9, not collected[\s\S]*aof cloud collect 1227-1542-k3f9/u.test(error.message));
    assert.deepEqual(await creates(at), []);
    // Somebody else's is the pool's business, and it says what will happen.
    const other = await operator(t, { pool: { maxVms: 1, vms: [vm({ state: "stopped", dormant: true, leased: false, leaseHolder: null })] } });
    await assert.rejects(other.verb("vm run", { ref: "01" }), { code: "cloud-setup-failed" });
    assert.match(other.said.join("\n"), /stopped longest/u);
  });

  test("a setup that fails names its step, and leaves no VM and no key", async (t) => {
    const at = await operator(t);
    const error = await at.verb("vm run", { ref: "01" }).then(assert.fail, (caught) => caught);
    assert.deepEqual([error.code, error.detail.step, error.detail.result], ["cloud-setup-failed", "reach", "failed"]);
    const [, , holder, , , , hours] = (await creates(at))[0];
    assert.match(holder, /^aof:app:01:\d{4}-\d{4}-[0-9a-f]{4}$/u);
    assert.equal(hours, "16", "four hours of work and twelve to fetch it");
    assert.deepEqual([(await at.pool()).vms, await at.keys()], [[], []]);
    const [row] = (await at.verb("status")).runs;
    assert.deepEqual([row.state, row.result], ["ended", "failed"]);
    assert.ok(!JSON.stringify([error.message, await at.records.list(), at.said]).includes(TOKEN));
  });

  test("a VM left behind by a create that failed is found by its holder and destroyed", async (t) => {
    const at = await operator(t, { pool: { unreachable: true } });
    await assert.rejects(at.verb("vm run", { ref: "01" }), /not reachable[\s\S]*The VM and the push key are gone/u);
    assert.deepEqual([(await at.pool()).vms, await at.keys()], [[], []]);
  });

  test("an item that was moved and not committed is not committed", async (t) => {
    const at = await operator(t);
    await git(at.project, "mv", "wiki/work/01_chore_tidy", "wiki/work/02_chore_tidy");
    await assert.rejects(at.verb("vm run", { ref: "02" }), { code: "cloud-item-not-committed" });
  });

  test("a work repository that cannot take the work is refused before there is a VM or a key", async (t) => {
    const at = await operator(t);
    await rm(at.remote, { recursive: true });
    await assert.rejects(at.verb("vm run", { ref: "01" }), { code: "cloud-work-repository" });
    assert.deepEqual([await creates(at), await at.keys()], [[], []]);
  });

  test("a key that was added although the answer was lost is removed", async (t) => {
    const at = await operator(t);
    at.loseKeyAnswer();
    await assert.rejects(at.verb("vm run", { ref: "01" }), /add a push key[\s\S]*are gone/u);
    assert.deepEqual([await at.keys(), await creates(at)], [[], []]);
  });

  test("Ctrl+C ends the wait for a VM", async (t) => {
    const at = await operator(t, { pool: { maxVms: 1, vms: [vm({ leaseHolder: "earshot" })] } });
    const listening = process.listenerCount("SIGINT");
    const going = at.verb("vm run", { ref: "01", waitMinutes: 5 });
    going.catch(() => {});
    for (let wait = 0; wait < 300 && !at.said.some((line) => /Waiting for a VM/u.test(line)); wait += 1) await sleep(100);
    process.emit("SIGINT");
    await assert.rejects(going, /Interrupted/u);
    assert.deepEqual([await at.keys(), process.listenerCount("SIGINT")], [[], listening]);
  });
});
