import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { assertNativeUnits, nativeInventory, runNativeFile } from "../../scripts/test-workspace.mjs";
import { nativeArgs, nativeResult } from "../../scripts/test-harness.mjs";
import { runPool } from "../../scripts/test-sharded-pool.mjs";
import { resumeUnits } from "../../scripts/test-checkpoint.mjs";

export const nativeWorkspaceTests = [
  {
    name: "239/07 E2 · Native tests get their own results",
    async run() {
      const root = mkdtempSync(path.join(os.tmpdir(), "aof-native-proof-"));
      try {
        const inventory = ["green", "broken", "another"].map(name => {
          const key = name + ".test.mjs";
          const file = path.join(root, key);
          const body = name === "broken" ? 'throw Error("deliberately broken")' : '';
          writeFileSync(file, 'import test from "node:test"; test("' + name + '", () => { ' + body + ' });\n');
          return { file, key, minimum: 1 };
        });
        const units = inventory.map(native => ({ native, key: native.key, file: native.file, positions: [0] }));
        assertNativeUnits(units, inventory);
        assert.throws(() => assertNativeUnits([units[0], units[2]], inventory), /Missing.*broken.test.mjs/);
        assert.throws(() => assertNativeUnits([...units, units[0]], inventory), /duplicate.*green.test.mjs/);
        assert.throws(() => assertNativeUnits([], []), /Empty/);
        assert.equal(nativeResult("empty", 1, 0, "").ok, false);
        assert.equal(nativeResult("short", 2, 0, "# tests 1\n# pass 1\n# fail 0\n# skipped 0\n# cancelled 0\n# todo 0\n").ok, false);
        const aggregate = spawnSync(process.execPath, [
          "--test", "--test-concurrency=1", "--test-reporter=tap", ...inventory.map(unit => unit.file),
        ], { cwd: root, encoding: "utf8", windowsHide: true, timeout: 30_000,
          env: { ...process.env, AOF_GLOBAL_HOME: root, AOF_TEST_CLAUDE_HOME: root } });
        assert.equal(aggregate.status, 1, aggregate.error?.message ?? aggregate.stderr);
        assert.match(aggregate.stdout, /# tests 3\b/);
        assert.match(aggregate.stdout, /not ok \d+ - broken/);
        const registered = new Map(units.map(unit => [unit.file, unit.positions]));
        const saved = units.map(({ key, positions }) => ({ files: [{ key, positions }] }));
        const resume = inventory => resumeUnits({ inventory, states: "pnp" }, registered, [], new Set(), file => path.basename(file));
        assert.deepEqual(resume(saved).map(unit => unit.key), ["broken.test.mjs"]);
        for (const invalid of [[], saved.slice(1), [...saved, saved[0]]]) assert.throws(() => resume(invalid), /inventory/);

        let active = 0, peak = 0;
        const starts = [];
        const pool = await runPool(units, {
          jobs: 2, unitTimeoutMs: 30_000,
          spawnUnit(unit) {
            const home = path.join(root, "home-" + starts.length);
            mkdirSync(home);
            starts.push(unit.key);
            const child = spawn(process.execPath, nativeArgs(unit.file), {
              cwd: root, windowsHide: true, env: { ...process.env, AOF_GLOBAL_HOME: home, AOF_TEST_CLAUDE_HOME: home },
            });
            peak = Math.max(peak, ++active);
            return { child, release() { active--; } };
          },
        });
        assert.equal(peak, 2);
        assert.equal(active, 0);
        assert.deepEqual(starts, ["green.test.mjs", "broken.test.mjs", "another.test.mjs", "broken.test.mjs"]);
        assert.equal(pool.results.reduce((sum, result) => sum + result.cases, 0), 3);
        assert.equal(pool.failures.length, 1);
        assert.match(pool.failures[0].retry.failed.join(" "), /broken.test.mjs: broken/);
        assert.deepEqual(pool.results.filter(result => result.ok).map(result => result.unit.key).sort(),
          ["another.test.mjs", "green.test.mjs"]);
      } finally { rmSync(root, { recursive: true, force: true }); }
    },
  },
  ...nativeInventory().map(native => ({
    name: "native/" + native.key, native, run: () => runNativeFile(native),
  })),
];
