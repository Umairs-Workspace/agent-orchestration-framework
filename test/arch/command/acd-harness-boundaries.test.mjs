import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, readdir, realpath, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createApplication } from "aof/application";

async function fixture(run) {
  const root = await mkdtemp(path.join(await realpath(os.tmpdir()), "harness-control-"));
  const project = path.join(root, "project");
  const env = { AOF_GLOBAL_HOME: path.join(root, "account"), CLAUDE_CONFIG_DIR: path.join(root, "claude"), CODEX_HOME: path.join(root, "codex") };
  const app = createApplication({ env });
  const invoke = (action, extra = {}) => app.invoke("harness", { action, targetDir: project, runtimes: ["claude"], ...extra });
  try {
    await mkdir(project);
    await run({ project, invoke, env });
  } finally {
    await app.close();
    await rm(root, { recursive: true, force: true });
  }
}

export const archTests = [
  {
    name: "FF-24001 · a conflicting project command stops all setup writes",
    run: () => fixture(async ({ project, invoke }) => {
      const relative = ".claude/commands/aof/init.md";
      const file = path.join(project, relative);
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, "operator");
      const result = await invoke("init");
      assert.ok(result.conflicts.some(name => name.replaceAll("\\", "/") === relative), "must refuse an unowned command");
      assert.equal(await readFile(file, "utf8"), "operator");
      assert.deepEqual(await readdir(project), [".claude"]);
    }),
  },
];
