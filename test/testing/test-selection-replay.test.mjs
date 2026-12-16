import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { compare, compareShards, recommend, replay } from "../../scripts/test-selection-replay.mjs";

const fixture = JSON.parse(readFileSync(new URL("../fixtures/selection/incidents.json", import.meta.url)));
const local = "test/local.test.mjs";
const remote = "test/remote.test.mjs";
const fix = { base: "before", candidate: "after", changed: ["src/local.mjs"], inventory: [local, remote],
  policy: { rules: [{ paths: ["src/local.mjs"], suites: [local] }] } };
const shard = (shard, file, seconds, failed = false) => ({
  shard, shards: 2, registeredTotal: 2, registered: 1, executed: 1, planned: { [file]: [0] },
  units: { [file]: [file] }, failures: failed ? [{ unit: file, cases: ["witness"] }] : [],
  notFinished: [], notStarted: [], flakes: [], stopped: false, wallSeconds: seconds, summedSeconds: seconds,
  perFile: { [file]: { seconds, cases: 1 } },
});

export const testSelectionReplayTests = [
  {
    name: "239/02 E1 · replay real revision ranges against independent incidents with explicit missing evidence",
    async run() {
      const result = await replay(fixture);
      const rows = new Map(result.rows.map(row => [row.id, row]));
      const incidents = ["219", "222", "228", "229", "230", "236"];
      assert.deepEqual(Object.keys(fixture.observations), incidents);
      assert.deepEqual(fixture.observations["236"].failures, [
        "test/arch/command/acd-cli-entry-executes.test.mjs", "test/golden/work-stream.test.mjs",
        "test/arch/store/acd-cache-staleness-single-predicate.test.mjs",
      ]);
      for (const id of incidents) {
        const row = rows.get(id);
        assert.equal(row.status, "inconclusive", "partial records cannot establish a pass");
        if (row.unavailable) continue; // e.g. release archive or shallow checkout
        assert.deepEqual(row.misses, []);
        assert.deepEqual(row.selectedFailures, [...fixture.observations[id].failures].sort());
        assert.equal(row.extraSelections, null);
      }
      if (!result.unavailable) {
        assert.ok(rows.get("222").deleted > 0);
        assert.equal(rows.get("selector").strategy, "full");
        for (const id of ["driver-fix", "suite-fix"]) {
          const small = rows.get(id);
          assert.equal(small.selectedCount, 1);
          assert.ok(small.inventoryCount > 1);
          assert.equal(small.estimatedElapsedSavedSeconds, null);
        }
        assert.equal(result.fallbackRate, 7 / 9);
      }
      const missing = await replay({ changes: [{ id: "missing", base: "?", candidate: "?" }], observations: {} });
      assert.equal(missing.unavailable, 1);
      assert.equal(missing.fallbackRate, null);
      assert.equal(missing.rows[0].status, "inconclusive");
    },
  },
  {
    name: "239/02 E1 · measure omitted work from complete shards without using observed times or failures to select",
    async run() {
      const plan = await recommend({ ...fix, failures: [remote], previous: [remote] });
      assert.deepEqual(plan.selected, [local]);
      const result = compareShards(plan, [shard(1, local, 2), shard(2, remote, 6)], 2);
      assert.equal(result.status, "compared");
      assert.equal(result.advisory, true);
      assert.equal(result.extraSelections, 1);
      assert.equal(result.savedWorkerSeconds, 6);
      assert.equal(result.estimatedElapsedSavedSeconds, 4.5);
      const red = compareShards(plan, [shard(1, local, 2, true), shard(2, remote, 6)], 2);
      assert.deepEqual(red.selectedFailures, [local]);
      assert.equal(red.extraSelections, 0);
      assert.equal(red.blocked.length, 0);
    },
  },
  {
    name: "239/02 E2 · a later independent miss broadens this rule across revisions until corrected",
    async run() {
      const plan = await recommend(fix);
      const red = compareShards(plan, [shard(1, local, 2), shard(2, remote, 6, true)], 2);
      assert.deepEqual(red.misses, [remote]);
      assert.equal(red.status, "miss");
      assert.equal(red.estimatedElapsedSavedSeconds, null);
      const next = await recommend({ ...fix, candidate: "later" }, red.blocked);
      assert.equal(next.strategy, "full");
      assert.deepEqual(next.selected, [local, remote]);
      assert.match(next.reasons[0], /independent miss/u);
      const missing = compare(next, null, red.blocked);
      assert.equal(missing.status, "inconclusive");
      assert.deepEqual(missing.blocked, red.blocked);
      const corrected = { rules: [{ paths: ["src/local.mjs"], suites: [local, remote] }] };
      const revised = await recommend({ ...fix, policy: corrected }, missing.blocked);
      assert.equal(revised.strategy, "targeted");
      assert.deepEqual(revised.selected, [local, remote]);
    },
  },
  {
    name: "239/02 E2 · partial shards and packed failures never certify omitted suites",
    async run() {
      const plan = await recommend(fix);
      const incomplete = compareShards(plan, [shard(1, local, 2)], 2);
      assert.equal(incomplete.status, "inconclusive");
      assert.equal(incomplete.extraSelections, null);
      assert.equal(incomplete.estimatedElapsedSavedSeconds, null);
      const packed = shard(1, local, 8, true);
      packed.units[local] = [local, remote];
      const unclear = compareShards(plan, [packed], 2);
      assert.deepEqual(unclear.selectedFailures, []);
      assert.deepEqual(unclear.uncertain, [local]);
      assert.equal(unclear.status, "inconclusive");
      assert.ok(unclear.blocked.includes(plan.rule));
    },
  },
];
