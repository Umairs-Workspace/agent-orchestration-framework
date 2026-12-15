import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { specTests } from "../src/acceptor/spec-tests.mjs";
import { createTestCommand } from "@aof/work/commands/test";
import { createTestRecord } from "@aof/work/testing/record";

const revision = "a".repeat(64);
const suite = "test/export.test.mjs";
const passed = { outcome: "exited", exitCode: 0, status: 0, stdout: "ok - export/empty\n" };

async function fixture(t) {
  const root = await mkdtemp(path.join(await realpath(os.tmpdir()), "aof-spec-tests-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  const git = (args, env) => {
    const result = spawnSync("git", args, { cwd: root, env, timeout: 10000, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout;
  };
  git(["init", "-q"]);
  const record = createTestRecord({
    runBounded: async ({ command, args, cwd, env }) => {
      assert.equal(command, "git");
      assert.equal(cwd, root);
      return { outcome: "exited", exitCode: 0, stdout: git(args, env) };
    },
  });
  const write = async (file, text = "{}") => {
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, text);
  };
  const items = [];
  for (const ref of ["12", "13"]) {
    const dir = path.join(root, "work", ref + "_milestone_export");
    const delivery = ref === "12" ? "spec" : "acceptance-criteria";
    await write(path.join(dir, "SPEC.md"), "---\ntype: milestone\ndelivery: " + delivery + "\n---\n");
    await write(path.join(dir, "execution", "plan.json"), JSON.stringify({
      item: ref, type: "milestone", assessed: { delivery, revision },
    }));
    items.push({ ref, type: "milestone", dir });
  }
  await write(path.join(root, suite), "// fixture");
  git(["add", "-A"]);
  let launches = 0;
  const run = async (observed = passed, item = "12", during = async () => {}) => {
    const { testCommand } = createTestCommand({
      testRecord: record, storyWorkItems: async () => items,
      walkSuiteFiles: async () => [suite],
      resolveTestToolchain: () => ({ ok: true, toolchain: { roots: ["test"], report: { format: "tap" } } }),
      launchRunner: async (_, files) => {
        assert.deepEqual(files, [suite]);
        launches++;
        await during();
        return observed;
      },
    });
    const args = testCommand.cli.argv([suite], { reason: "cover the header", item: item ?? undefined });
    return testCommand.run(args, { workspace: { projectRoot: root, config: {} } });
  };
  return {
    run, git, launches: () => launches,
    tests: (item = items[0]) => specTests(items.find(i => i.ref === item.ref)),
    content: () => record.specContent({ projectRoot: root, item: items[0] }),
    change: (file, text) => write(path.join(items[0].dir, file), text),
  };
}

test("236/04 E1 E2 E5: only actual, freshly run cases for this owner count and a later red remains visible", async t => {
  const { run, tests, launches, content } = await fixture(t);
  await run(passed, null);
  assert.equal((await run(passed, null)).launched, false);
  assert.deepEqual(await tests(), []);
  const green = await run();
  const red = await run({ outcome: "exited", status: 1, exitCode: 1, stdout: "not ok - export/empty\nexpected one header\n" });
  assert.equal(launches(), 3);
  assert.equal(red.exit, 1);
  const tree = await content();
  assert.deepEqual(await tests(), [green, red].map(({ recorded }, index) => ({
    id: recorded.id, instant: recorded.instant, owner: "12", revision, content: tree,
    cases: [{ name: "export/empty", status: index ? "failed" : "passed" }],
  })));
  assert.deepEqual(await tests({ ref: "13" }), []);
  assert.equal((await run(passed, "13")).refusal.code, "test-item-invalid");
  assert.equal((await run(passed, "export")).refusal.code, "test-item-invalid");
  assert.equal(launches(), 3);
});

test("236/04 E4: pin before launching, retain ordinary evidence and exclude only generated files of this owner", async t => {
  const { git, change, content, run, tests } = await fixture(t);
  const index = git(["write-tree"]);
  const before = await content();
  await run(passed, "12", () => change("../../export.mjs", "// tested source changed"));
  assert.equal((await tests())[0].content, before);
  const after = await content();
  assert.notEqual(before, after);
  for (const file of ["runs/20261215T013152701Z-0000.json", "runs/node1/20261215T013152701Z-0001.json",
    "execution/evidence/48.json", "execution/spec-close.json", "REGRESSION.md",
    "execution/evidence/tests/" + (await tests())[0].id + ".json"]) await change(file);
  assert.equal(await content(), after);
  let prior = after;
  for (const file of ["SPEC.md", "DECISIONS.md", "OUTCOME.md", "execution/plan.json", "execution/evidence/custom.json",
    "runs/retained.json", "execution/evidence/tests/retained.json", "../13_milestone_export/runs/49.json"]) {
    await change(file, "changed");
    const next = await content();
    assert.notEqual(next, prior, file);
    prior = next;
  }
  assert.equal(git(["write-tree"]), index, "the real index was untouched");
});

test("236/04: ambiguous or unfinished reports cannot provide a pass", async t => {
  const { run, tests } = await fixture(t);
  await run({ ...passed, stdout: "ok - skipped # skip\nok - deferred # TODO\n# Subtest: unfinished\n" });
  await run({ ...passed, stdout: "ok - ambiguous\nok - ambiguous\n" });
  await run({ ...passed, outcome: "timed-out", exitCode: null, status: 1 });
  await run({ ...passed, exitCode: 1, status: 1 });
  assert.deepEqual(await tests(), []);
});
