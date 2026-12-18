import assert from "node:assert/strict";
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createApplication } from "aof/application";
import { samePath } from "../src/harness/history.mjs";

export const harnessHistoryTests = [
  {
    name: "harness history ignores only the Windows drive letter's case",
    run: comparesPathsByPlatform
  },
  {
    name: "harness history finds a Claude store whose drive letter is cased differently from the target",
    run: findsDifferentlyCasedClaudeStore
  },
  {
    name: "harness review and evidence exclude the current Claude session and prefer the native session ID",
    run: excludesCurrentClaudeSession
  },
  {
    name: "harness history keeps distinct Codex checkouts separate even when their names lowercase alike",
    run: isolatesCodexProjects
  }
];

function comparesPathsByPlatform() {
  assert.equal(samePath("C:\\Source\\app", "c:\\Source\\app", "win32"), true);
  assert.equal(samePath("C:\\Source\\app", "c:\\Source\\App", "win32"), false);
  assert.equal(samePath("C:\\Source\\app", "D:\\Source\\app", "win32"), false);
  assert.equal(samePath("C:\\K", "C:\\\u212A", "win32"), false);
  assert.equal(samePath("/src/app", "/src/App", "linux"), false);
  assert.equal(samePath("/src/app", "/src/app", "darwin"), true);
}

async function fixture(run) {
  const root = await realpath(await mkdtemp(path.join(os.tmpdir(), "aof-harness-history-")));
  const targetDir = path.join(root, "K");
  const env = {
    AOF_GLOBAL_HOME: path.join(root, "account"),
    CLAUDE_CONFIG_DIR: path.join(root, "claude"),
    CODEX_HOME: path.join(root, "codex")
  };
  async function claudeSession(sessionId, cwd = targetDir) {
    const store = path.join(env.CLAUDE_CONFIG_DIR, "projects", cwd.replace(/[^A-Za-z0-9]/g, "-"));
    await mkdir(store, { recursive: true });
    const row = { type: "user", cwd, sessionId, message: { role: "user", content: "You missed " + sessionId + "." } };
    await writeFile(path.join(store, sessionId + ".jsonl"), JSON.stringify(row) + "\n");
  }
  try {
    await mkdir(targetDir);
    await run({ root, targetDir, env, claudeSession });
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

async function withHarness({ env, targetDir }, runtime, run) {
  const app = createApplication({ env });
  try {
    await run((action, extra = {}) => app.invoke("harness", { action, targetDir, runtimes: [runtime], ...extra }));
  } finally {
    await app.close();
  }
}

async function findsDifferentlyCasedClaudeStore() {
  if (process.platform !== "win32") return;
  await fixture(async context => {
    const { targetDir, claudeSession } = context;
    const recorded = targetDir[0].toLowerCase() + targetDir.slice(1);
    assert.notEqual(recorded, targetDir);
    await claudeSession("earlier", recorded);
    await withHarness(context, "claude", async invoke => {
      const result = await invoke("review", { sessions: true });
      assert.equal(result.coverage[0].skipped, 0);
      assert.equal(result.sessions.length, 1);
      const evidence = result.sessions[0].id;
      assert.equal((await invoke("evidence", { evidence })).excerpt.turns[0].user, "You missed earlier.");
    });
  });
}

async function excludesCurrentClaudeSession() {
  await fixture(async context => {
    await context.claudeSession("live");
    let liveEvidence;
    await withHarness(context, "claude", async invoke => {
      liveEvidence = (await invoke("review")).candidates[0].evidence[0].id;
      assert.equal((await invoke("evidence", { evidence: liveEvidence })).excerpt.user, "You missed live.");
    });
    await context.claudeSession("earlier");
    for (const ids of [
      { CLAUDE_CODE_SESSION_ID: "live" },
      { CLAUDE_SESSION_ID: "live" },
      { CLAUDE_CODE_SESSION_ID: "live", CLAUDE_SESSION_ID: "earlier" }
    ]) {
      await withHarness({ ...context, env: { ...context.env, ...ids } }, "claude", async invoke => {
        assert.equal((await invoke("review", { sessions: true })).sessions.length, 1);
        const { candidates } = await invoke("review");
        assert.equal(candidates.length, 1);
        const evidence = candidates[0].evidence[0].id;
        assert.equal((await invoke("evidence", { evidence })).excerpt.user, "You missed earlier.");
        await assert.rejects(invoke("evidence", { evidence: liveEvidence }), /Evidence unavailable/);
      });
    }
  });
}

async function isolatesCodexProjects() {
  await fixture(async context => {
    const { env, root, targetDir } = context;
    const other = path.join(root, "\u212A"); // Kelvin sign, distinct from K on Windows.
    const store = path.join(env.CODEX_HOME, "sessions", "2026", "12", "18");
    await mkdir(store, { recursive: true });
    const writeSession = cwd => writeFile(path.join(store, "session.jsonl"), [
      JSON.stringify({ type: "session_meta", payload: { id: "session", cwd } }),
      JSON.stringify({ type: "event_msg", payload: { type: "user_message", message: "You missed the totals." } })
    ].join("\n") + "\n");
    await withHarness(context, "codex", async invoke => {
      await writeSession(targetDir);
      const evidence = (await invoke("review", { sessions: true })).sessions[0].id;
      await writeSession(other);
      await assert.rejects(invoke("evidence", { evidence }), /Evidence unavailable/);
      const result = await invoke("review", { sessions: true });
      assert.equal(result.sessions.length, 0);
      assert.equal(result.coverage[0].skipped, 1);
    });
  });
}
