import assert from "node:assert/strict";
import test from "node:test";
import { exec as realExec } from "../src/exec.mjs";
import { createPool as createRealPool, holderFor } from "../src/pool.mjs";
import { askScriptedPool } from "./support/scripted-pool.mjs";
import { scriptedPool, vm } from "./support/fixtures.mjs";

const holder = "aof:app:253-01:1227-1542-k3f9";

// The scripted pool answers in this process: macOS can hold a new `node` back for minutes.
const createPool = (commands) => createRealPool(commands, { exec: async (argv, options) => (argv[1]?.endsWith("scripted-pool.mjs") ? askScriptedPool(argv.slice(2)) : realExec(argv, options)) });

test("a holder names the project, the item and the run, in the letters the pool allows", () => {
  assert.equal(holderFor({ project: "app", ref: "253/01", run: "1227-1542-k3f9" }), holder);
  assert.match(holderFor({ project: "my app (new)", ref: "1", run: "r" }), /^[A-Za-z0-9.:@=+-]+$/u);
  assert.ok(holderFor({ project: "x".repeat(300), ref: "253/01", run: "r1" }).length <= 120);
  assert.ok(holderFor({ project: "x".repeat(300), ref: "253/01", run: "r1" }).endsWith(":253-01:r1"));
});

test("create leases a new VM to the run, and destroy names that holder", async (t) => {
  const scripted = await scriptedPool(t);
  const pool = createPool(scripted.commands);
  const made = await pool.create({ holder, vcpu: 4, hours: 16 });
  assert.equal(made.id, "k3f9qa");
  assert.equal((await pool.list()).vms[0].leaseHolder, holder);
  assert.equal((await pool.release({ id: made.id, holder })).outcome, "destroyed");
  const { calls, vms } = await scripted.state();
  assert.deepEqual(calls[0], ["create", "-Holder", holder, "-Vcpu", "4", "-Hours", "16"]);
  assert.deepEqual([vms, calls.flat().some((word) => /force/iu.test(word))], [[], false]);
});

test("each refusal of the pool becomes one of aof's own, in the pool's words", async (t) => {
  for (const [code, expected] of [["cap", "cloud-pool-full"], ["leased", "cloud-vm-leased"], ["not-found", "cloud-vm-gone"], ["bad-request", "cloud-pool-refused"], ["not-ready", "cloud-pool-unavailable"], ["busy", "cloud-pool-unavailable"]]) {
    const pool = createPool((await scriptedPool(t, { refuse: { create: code } })).commands);
    await assert.rejects(pool.create({ holder, vcpu: 4, hours: 16 }), (error) => error.code === expected && error.message.includes(`the pool says ${code}`));
  }
});

test("an expired sign-in prints no JSON, and the pool's own advice reaches the operator", async (t) => {
  const pool = createPool((await scriptedPool(t, { signedOut: true })).commands);
  await assert.rejects(pool.list(), (error) => error.code === "cloud-pool-unavailable" && /sso login/u.test(error.message));
});

test("a pool command that is not installed is named", async (t) => {
  const { commands } = await scriptedPool(t);
  await assert.rejects(createPool({ ...commands, list: ["no-such-program-here"] }).list(), (error) => error.code === "cloud-pool-unavailable" && /no-such-program-here/u.test(error.message));
});

test("release destroys only the VM this run holds, or one that nobody holds any more", async (t) => {
  const asked = async (mine) => {
    const scripted = await scriptedPool(t, { vms: [vm({ id: "mine01", ...mine }), vm({ id: "other1" })] });
    const outcome = await createPool(scripted.commands).release({ id: "mine01", holder });
    return [outcome.outcome, (await scripted.state()).vms.map((entry) => entry.id)];
  };
  assert.deepEqual(await asked({ leaseHolder: holder }), ["destroyed", ["other1"]]);
  assert.deepEqual(await asked({ leased: false, leaseHolder: null, dormant: true, state: "stopped" }), ["destroyed", ["other1"]]);
  assert.deepEqual(await asked({ leaseHolder: "aof:app:99:other" }), ["leased-to-another", ["mine01", "other1"]]);
  assert.deepEqual(await asked({ id: "gone01", leaseHolder: "x" }), ["already-gone", ["gone01", "other1"]]);
});

test("a VM left behind by a create that failed is found by its holder", async (t) => {
  const scripted = await scriptedPool(t, { unreachable: true, vms: [vm()] });
  const pool = createPool(scripted.commands);
  await assert.rejects(pool.create({ holder, vcpu: 4, hours: 16 }), { code: "cloud-pool-unavailable" });
  assert.equal((await pool.heldBy(holder))?.id, "k3f9qa");
});
