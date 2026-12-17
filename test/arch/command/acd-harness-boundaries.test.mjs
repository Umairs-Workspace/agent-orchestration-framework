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
  {
    name: "FF-24002 · review limits disclosure to the selected checkout and excerpt",
    run: () => fixture(async ({ project, invoke, env }) => {
      const dir = path.join(env.CLAUDE_CONFIG_DIR, "projects", project.replace(/[^a-z0-9]/gi, "-"));
      const file = path.join(dir, "a.jsonl");
      await mkdir(dir, { recursive: true });
      const user = (content, cwd = project) => JSON.stringify({ type: "user", cwd, message: { role: "user", content } });
      const rows = [user("You missed the private test."), user("Never touch the sibling.", project + "2"),
        user("Do not install this secret."), user([{ type: "tool_result", content: "Never install anything." }])];
      await writeFile(file, rows.join("\n"));
      const report = await invoke("review");
      assert.equal(report.coverage[0].turns, 2, "must exclude the sibling and tool result");
      assert.deepEqual(report.candidates.map(item => item.topic), ["verification"]);
      assert.doesNotMatch(JSON.stringify(report.candidates), /private|sibling|secret|anything|jsonl/i);
      const evidence = report.candidates[0].evidence[0].id;
      assert.equal((await invoke("evidence", { evidence })).excerpt.user, "You missed the private test.");
      await writeFile(file, user("You missed a different test."));
      await assert.rejects(invoke("evidence", { evidence }), /unavailable/);
      assert.deepEqual(await readdir(project), []);
      assert.deepEqual(await readdir(dir), ["a.jsonl"]);
    }),
  },
];
