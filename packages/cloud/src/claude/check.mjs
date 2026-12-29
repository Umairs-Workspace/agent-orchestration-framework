// `aof cloud claude check`: can this project be worked on in Claude's cloud? It creates nothing (ADR-009).
import { readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { said } from "../exec.mjs";
import { gitIn, readRepository } from "../project.mjs";

const START = ".claude/commands/aof/start.md";
const fail = (message) => { throw new Error(message); };

async function installed(exec) {
  const version = await exec(["claude", "--version"]);
  if (version.code !== 0) fail("Install Claude Code: `claude` does not start here.");
  if (!/(^|\s)--cloud\b/mu.test((await exec(["claude", "--help"])).stdout)) fail("Update Claude Code (`claude update`): this one does not know `--cloud`.");
  return version.stdout.trim();
}

async function signedIn(exec) {
  const answer = await exec(["claude", "auth", "status"]);
  let status = {};
  // The answer names the operator, so it is never repeated.
  try { status = JSON.parse(answer.stdout); } catch { fail("Claude Code did not say how it is signed in. See what `claude auth status` answers."); }
  if (status.loggedIn !== true) fail("Sign in to Claude Code with a claude.ai account: `claude auth login`.");
  if (status.authMethod !== "claude.ai") fail("Sign in with a claude.ai account (`claude auth login`). Claude's cloud takes no API key and no other provider.");
  if (status.apiKeySource) fail(`Claude Code uses the API key from ${status.apiKeySource}, and Claude's cloud needs the sign-in with a claude.ai account. Take that key away, for example with \`unset ANTHROPIC_API_KEY\`.`);
  return "with a claude.ai account";
}

async function canPush({ exec, repo }) {
  const answer = await exec(["gh", "api", `repos/${repo}`, "--jq", ".permissions.push"]);
  if (answer.code === 127) fail("Install the GitHub CLI, `gh`, and sign in with an account that can push.");
  if (answer.stdout.trim() !== "true") fail(`\`gh\` cannot push to ${repo}. Sign in with an account that can: \`gh auth login\`, or \`gh auth switch\`.${answer.code === 0 ? "" : ` It said: ${said(answer)}`}`);
  return `gh can push to ${repo}`;
}

// The setting that applies, in Claude Code's own order: the project's local file, the project's, the user's.
async function environment({ dir, claudeHome }) {
  const places = [
    [path.join(dir, ".claude/settings.local.json"), "this project's, from .claude/settings.local.json"],
    [path.join(dir, ".claude/settings.json"), "this project's, from .claude/settings.json"],
    [path.join(claudeHome, "settings.json"), "your default, from your own Claude settings"],
  ];
  for (const [at, [file, whose]] of places.entries()) {
    let id;
    try { id = JSON.parse(await readFile(file, "utf8"))?.remote?.defaultEnvironmentId; } catch (error) { if (error.code !== "ENOENT") return `${file} could not be read, so the environment is not known`; }
    // Claude Code ignores a self-hosted environment that a repository names.
    if (typeof id === "string" && id !== "" && !(at < 2 && id.startsWith("ccpool_"))) return `${id}: ${whose}`;
  }
  return "none is set, so Claude picks one, which may be made for another project. Choose yours with `/remote-env` in Claude Code";
}

// → { ok, checks: [{ id, ok, detail }] }. `ok` is null for what aof can only report.
export async function checkClaude({ exec, dir, claudeHome = null }) {
  const row = async (id, look) => {
    try { return { id, ok: true, detail: await look() }; } catch (error) { return { id, ok: false, detail: error.message }; }
  };
  const note = (id, detail) => ({ id, ok: null, detail });
  let repo = null;
  const github = await row("github", async () => {
    ({ repo } = await readRepository({ dir, exec }));
    return repo ?? fail("Claude's cloud needs GitHub, and this project's `origin` is not there.");
  });
  const checks = await Promise.all([
    row("claude", () => installed(exec)),
    row("sign-in", () => signedIn(exec)),
    github,
    repo ? row("push", () => canPush({ exec, repo })) : note("push", "not asked, without a repository on GitHub"),
    row("aof-commands", async () => ((await gitIn({ dir, exec })("cat-file", "-e", `HEAD:${START}`)).code === 0 ? "committed" : fail("Commit `.claude/commands/aof`, because the session works by those commands. `aof work init` writes them."))),
    environment({ dir, claudeHome: claudeHome ?? process.env.CLAUDE_CONFIG_DIR ?? path.join(os.homedir(), ".claude") }).then((detail) => note("environment", detail)),
    note("github-app", `aof cannot tell whether the Claude GitHub App covers ${repo ?? "the repository"}. Look at https://github.com/apps/claude/installations/new. Where it does not, Claude may upload this folder instead, with changes that are not committed`),
  ]);
  return { ok: checks.every((check) => check.ok !== false), checks };
}
