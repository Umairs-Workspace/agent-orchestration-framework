import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { recordedDelivery, resolveDelivery } from "@aof/contracts/delivery";
import { stripComments } from "../../support/source-slice.mjs";

const readers = [
  "work/src/readiness", "work/src/commands/assess", "work/src/commands/find",
  "work/src/commands/list", "work/src/commands/item-status", "work/src/validation",
  "work-loop/src/engine", "server/src/board-ui",
];

function checkReader(source, file) {
  assert.doesNotMatch(stripComments(source), /\bresolveDelivery\b|\bwork\s*\??\.\s*delivery\b|["']work\.delivery["']/u,
    `${file} must read recorded delivery independently of the project default`);
}

export const archTests = [
  {
    name: "arch/236 FF-23601 delivery readers never apply a creation default",
    async run() {
      for (const file of readers) {
        checkReader(await readFile(new URL(`../../../packages/${file}.mjs`, import.meta.url), "utf8"), file);
      }
      assert.throws(() => checkReader("return config.work?.delivery", "reader"), /must read recorded delivery/);
    },
  },
  {
    name: "236/00 only a new choice uses the current default, and policy takes precedence",
    run() {
      const previous = { delivery: resolveDelivery({ projectDefault: "spec" }) };
      assert.equal(resolveDelivery({ projectDefault: "acd" }), "acceptance-criteria");
      assert.equal(recordedDelivery(previous), "spec");
      assert.equal(recordedDelivery({}), "acceptance-criteria");
      assert.equal(recordedDelivery(null), null);
      assert.equal(resolveDelivery({ delivery: "spec", requiresScenarios: true }), "acceptance-criteria");
      for (const value of ["fast", "", null, false, ["acd"]]) {
        assert.throws(() => resolveDelivery({ projectDefault: value, delivery: "spec" }), { code: "invalid-delivery" });
        assert.throws(() => recordedDelivery({ delivery: value }), { code: "invalid-delivery" });
      }
    },
  },
];
