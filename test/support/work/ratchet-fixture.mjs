// test/support/work/ratchet-fixture.mjs — a real git repository holding milestone <m> and its stories, for the
// cases that prove the contract ratchet's base and its door (228/00).
//
// Everything is real: git, the work store, the effects journal under an isolated AOF_GLOBAL_HOME and the
// application's own commands. A case plants its change by writing files, then calls the verb it is proving.
import { defaultApplication as aof } from "aof/default-application";
import { defaultWorkspace } from "aof/workspace-services";
import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

// The story owner at a terminal (`packages/work/src/owner-approval.mjs`): it records what it was shown and types
// what the case says. The session keys are blanked beside it, because these suites are often run by an agent,
// whose approval is refused.
export const SESSION_KEYS = ["CLAUDECODE", "AI_AGENT", "CODEX_THREAD_ID", "CODEX_SANDBOX", "CODEX_SANDBOX_NETWORK_DISABLED", "OPENCODE", "AOF_RUN_ID", "AOF_LOOP_RUN_ID", "AOF_LOOP_RESULT_FILE"];
export const NOBODY = Object.fromEntries(SESSION_KEYS.map((key) => [key, ""]));
export const owner = (typed) => {
  const shown = [];
  return { interactive: true, shown, say: (text) => shown.push(text), ask: async (question) => { shown.push(question); return typed; } };
};
export const ownerContext = (fx, terminal, env = {}) => ({ ...fx.ctx, ownerTerminal: terminal, globalWorkStoreOptions: { env: { ...fx.env, ...NOBODY, ...env } } });

export const git = (cwd, ...args) => execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
export const gitOk = (cwd, ...args) => {
  try {
    return git(cwd, ...args);
  } catch {
    return null;
  }
};

// One executable scenario per name, plus an Outline with `rows` Examples rows when asked.
export function featureText({ scenarios = 1, outlineRows = 0, tag = "@executable", name = "x" } = {}) {
  const lines = [`${tag}`, `Feature: ${name}`, ""];
  for (let index = 1; index <= scenarios; index += 1) {
    lines.push(`  Scenario: ${name} case ${index}`, "    Given a state", "    When it runs", "    Then it holds", "");
  }
  if (outlineRows > 0) {
    lines.push(`  Scenario Outline: ${name} rows`, "    Given <value>", "", "    Examples:", "      | value |");
    for (let row = 1; row <= outlineRows; row += 1) lines.push(`      | v${row} |`);
    lines.push("");
  }
  return `${lines.join("\n")}\n`;
}

const milestoneDoc = (number, status) => `---\ntype: milestone\nnumber: ${Number(number)}\nslug: fixture\ntitle: Fixture\nstatus: ${status}\ndepends: []\ncreated: 2026-12-01\nupdated: 2026-12-01\nschema: 1\naofVersion: 0.1.0\n---\n# ${number} · Fixture\n`;
const storyDoc = (milestone, number, status) => `---\ntype: story\nnumber: ${Number(number)}\nslug: s${number}\ntitle: "Story ${number}"\nparent: ${Number(milestone)}\nstatus: ${status}\ndepends: []\ncreated: 2026-12-01\nupdated: 2026-12-01\nschema: 1\naofVersion: 0.1.0\n---\n# ${milestone}/${number} · Story ${number}\n`;

// `stories` maps a story number to { status, features: { "tasks/01_x.feature": text } }. Everything is
// committed on `main`, so HEAD exists and a snapshot has a parent; `git` below plants what a build does.
// `inside: true` makes the project a folder inside the repository. `commit: false` leaves the repository with no commit yet (an unborn HEAD).
export async function ratchetRepo({ milestone = "9", stories = {}, architecture = null, commit = true, inside = false } = {}) {
  const tmp = await realpath(await mkdtemp(path.join(os.tmpdir(), "aof-ratchet-repo-")));
  const root = inside ? path.join(tmp, "repo", "app") : path.join(tmp, "repo");
  const home = path.join(tmp, "home");
  const workDir = path.join(root, "wiki", "work");
  const milestoneDir = path.join(workDir, `${milestone}_milestone_fixture`);
  await mkdir(home, { recursive: true });
  await mkdir(path.join(root, ".aof"), { recursive: true });
  await mkdir(milestoneDir, { recursive: true });
  await writeFile(path.join(root, ".aof", "aof.config.json"), `${JSON.stringify({ name: "fixture", work: { dir: "./wiki/work" } }, null, 2)}\n`);
  await writeFile(path.join(root, ".gitignore"), "node_modules/\n");
  await writeFile(path.join(milestoneDir, "SPEC.md"), milestoneDoc(milestone, "in-progress"));
  if (architecture != null) await writeFile(path.join(milestoneDir, "ARCHITECTURE.md"), architecture);
  const dirs = {};
  for (const [number, story] of Object.entries(stories)) {
    const dir = path.join(milestoneDir, "stories", `${number}_story_s${number}`);
    dirs[number] = dir;
    await mkdir(path.join(dir, "tasks"), { recursive: true });
    await writeFile(path.join(dir, "STORY.md"), storyDoc(milestone, number, story.status ?? "in-progress"));
    for (const [file, text] of Object.entries(story.features ?? {})) {
      await mkdir(path.dirname(path.join(dir, file)), { recursive: true });
      await writeFile(path.join(dir, file), text);
    }
    for (const [file, text] of Object.entries(story.files ?? {})) {
      await mkdir(path.dirname(path.join(root, file)), { recursive: true });
      await writeFile(path.join(root, file), text);
    }
  }
  git(inside ? path.join(tmp, "repo") : root, "init", "-q", "-b", "main");
  git(root, "config", "user.name", "fixture");
  git(root, "config", "user.email", "fixture@example.com");
  if (commit) {
    git(root, "add", "-A");
    git(root, "commit", "-q", "-m", "fixture");
  }
  const env = { AOF_GLOBAL_HOME: home };
  const workspace = await defaultWorkspace.work.loadWorkspace(root, undefined, { env });
  const ctx = { workspace, globalWorkStoreOptions: { env }, effectsJournalOptions: { env } };
  return {
    root,
    tmp,
    milestoneDir,
    dirs,
    workspace,
    ctx,
    env,
    invoke: (id, input) => aof.invoke(id, input, ctx),
    write: async (file, text) => {
      await mkdir(path.dirname(path.join(root, file)), { recursive: true });
      await writeFile(path.join(root, file), text);
    },
    read: (file) => readFile(path.join(root, file), "utf8"),
    storyStatus: async (number) => /^status:\s*(\S+)/mu.exec(await readFile(path.join(dirs[number], "STORY.md"), "utf8"))?.[1] ?? null,
    snapshot: (slug) => gitOk(root, "rev-parse", "--verify", "--quiet", `refs/aof/ratchet/${slug}^{commit}`),
    cleanup: () => rm(tmp, { recursive: true, force: true }),
  };
}

export async function refusal(promise) {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error("expected the call to be refused, and it was not");
}

// 228/ADR-001 §3 — a story's move to in-review runs the ratchet. A case whose subject is NOT the contract
// (the lifecycle, the review record, the loop's ordering) runs on a fixture that is no git repository, so it
// hands the ratchet command's own ctx seams (`gitOutput`, `observeRatchet`) an answer of "a base, and nothing
// shrank". The ratchet's own cases use a real repository and none of this.
export const CLEAN_RATCHET = Object.freeze({
  gitOutput: async () => `${"a".repeat(40)}\n`,
  observeRatchet: async (_workspace, _item, base) => ({
    baseCommit: base.commit, baseSource: base.source, base: { featureTexts: {}, files: {} }, head: { featureTexts: {}, files: {} },
    baseArchitectureText: "", citationsByPath: {}, owningItemRef: null,
  }),
});
