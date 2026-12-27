import assert from "node:assert/strict";
import { rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { describe, test } from "node:test";
import { vm } from "./support/fixtures.mjs";
import { operator, TOKEN } from "./support/operator.mjs";

const creates = async (at) => (await at.pool()).calls?.filter(([verb]) => verb === "create") ?? [];

describe("starting a cloud run", { concurrency: 4 }, () => {
  test("nothing is created for an item that cannot be sent as it is", async (t) => {
    const at = await operator(t);
    await assert.rejects(at.verb("run", { ref: "99" }), { code: "ref-not-found" });
    await assert.rejects(at.verb("run", { ref: "01", hours: 13 }), /at most 12/u);
    await writeFile(path.join(at.item, "notes.md"), "not committed\n");
    await assert.rejects(at.verb("run", { ref: "01" }), { code: "cloud-item-not-committed" });
    await rm(path.join(at.item, "notes.md"));
    await assert.rejects(at.verb("run", { ref: "01" }, { work: { worktree: { prepare: { command: "sh" } } } }), { code: "worktree-prepare-declaration-invalid" });
    const done = await operator(t, { status: "done" });
    await assert.rejects(done.verb("run", { ref: "01" }), { code: "cloud-item-done" });
    assert.deepEqual([await creates(at), await creates(done), await at.keys()], [[], [], []]);
  });

  test("an item that already has a VM gets that run back, not a second one", async (t) => {
    const at = await operator(t, { pool: "with-vm" });
    const result = await at.verb("run", { ref: "01" });
    assert.deepEqual([result.existing, result.run], [true, "1227-1542-k3f9"]);
    assert.deepEqual(await creates(at), []);
  });

  test("a full pool is refused with who holds it", async (t) => {
    const at = await operator(t, { pool: { maxVms: 1, vms: [vm({ leaseHolder: "earshot" })] } });
    await assert.rejects(at.verb("run", { ref: "01" }), (error) => error.code === "cloud-pool-full" && /earshot/u.test(error.message));
    assert.deepEqual([await creates(at), await at.keys()], [[], []]);
  });

  test("when the pool will destroy a stopped VM to make room, it says so first, and whose work that is", async (t) => {
    const at = await operator(t, { pool: { maxVms: 1, vms: [vm({ state: "stopped", dormant: true, leased: false, leaseHolder: null })] } });
    await at.started();
    await assert.rejects(at.verb("run", { ref: "01" }));
    assert.match(at.said.join("\n"), /stopped longest[\s\S]*cloud run 1227-1542-k3f9, not collected/u);
  });

  test("a setup that fails names its step, and leaves no VM and no key", async (t) => {
    const at = await operator(t);
    const error = await at.verb("run", { ref: "01" }).then(assert.fail, (caught) => caught);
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
    await assert.rejects(at.verb("run", { ref: "01" }), /not reachable[\s\S]*The VM and the push key are gone/u);
    assert.deepEqual([(await at.pool()).vms, await at.keys()], [[], []]);
  });
});
