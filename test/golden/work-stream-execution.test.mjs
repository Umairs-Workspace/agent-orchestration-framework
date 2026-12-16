// The execution comparison must be selectable without replaying the
// production matrix. Both suites remain in the independent full inventory.
import assert from "node:assert/strict";
import { statSync } from "node:fs";
import { workStreamLanes as lanes } from "./work-stream.lane.mjs";
import { materialise } from "../support/golden/baseline-store.mjs";
import { captureWorkStream } from "../support/golden/work-stream.mjs";
import { compareCapture } from "../support/golden/harness.mjs";

export const workStreamExecutionTests = [{
  name: "239/07 E1 · Isolated work-stream comparisons",
  async run() {
    const sample = [
      ["work-stream-fixture", "inventory", "azure"],
      ["work-stream-read", "spec-text", "files"],
      ["work-stream-life", "governed", "files"], // write and later CLI observation
      ["work-stream-fixture", "inventory", undefined],
    ];
    const roots = new Set();
    const ambient = [process.cwd(), process.env.AOF_WORK_STREAM_STORE, process.env.AOF_GLOBAL_HOME, process.exitCode];
    async function replay(driver, order) {
      const launches = [];
      const results = [];
      const began = performance.now();
      for (const index of order) {
        const [family, id, store] = sample[index];
        const lane = lanes.find(lane => lane.id === family);
        const scenario = lane.scenarios.find(item => item.id === id);
        const actual = await captureWorkStream(lane, scenario, {
          store, driver, onLaunch: argv => launches.push(argv),
        });
        assert.deepEqual([process.cwd(), process.env.AOF_WORK_STREAM_STORE, process.env.AOF_GLOBAL_HOME, process.exitCode], ambient);
        assert.throws(() => statSync(actual.root), { code: "ENOENT" });
        roots.add(actual.root);
        const ids = { laneId: family, scenarioId: id };
        const expected = materialise({ lanes, ...ids });
        const comparison = compareCapture({ ...ids, expected, actual });
        assert.ok(comparison.passed, comparison.report);
        const broken = { ...expected, tree: new Map(expected.tree).set("project/stdout", "planted drift\n") };
        const failure = compareCapture({ ...ids, expected: broken, actual });
        assert.equal(failure.passed, false);
        assert.match(failure.report, /planted drift/);
        results[index] = { steps: actual.steps, tree: actual.tree, failure };
      }
      console.log("# work-stream " + driver + " · " + sample.length + " cases · " +
        Math.round(performance.now() - began) + " ms · " + launches.length + " process launches");
      return { results, launches };
    }
    const before = await replay("process", [0, 1, 2, 3]);
    const after = await replay("application", [2, 3, 1, 0]);
    assert.deepEqual(after.results, before.results);
    assert.equal(roots.size, 2 * sample.length);
    assert.deepEqual(after.launches.map(argv => argv[1]), ["status", "find"]);
    assert.equal(before.launches.length, sample.length + 5);
  },
}];
