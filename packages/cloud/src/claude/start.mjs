// `aof cloud claude run <ref>`: check, write the record, push the last commit to a branch of its own, and give the terminal
// to `claude --cloud` (ADR-009). The operator's branch, index and files are only read.
import { commandError } from "@aof/contracts/error";
import { said } from "../exec.mjs";
import { createGithubGit, githubUrl, PUSH } from "../github.mjs";
import { readProject, refSlug } from "../project.mjs";
import { newRunId, placeOf } from "../records.mjs";
import { checkClaude } from "./check.mjs";
import { firstMessage } from "./message.mjs";

const refuse = (message, code) => { throw commandError(message, code, 409); };

// The branch of a start that failed goes, unless somebody has added to it. → what is left, or null
async function removeBranch({ git, url, branch, commit }) {
  const listed = await git(["ls-remote", "--heads", url, `refs/heads/${branch}`]);
  if (listed.code !== 0) return `Branch ${branch} may still be on GitHub: ${said(listed)}`;
  const there = listed.stdout.split(/\s/u)[0];
  if (there === "") return null;
  if (there !== commit) return `Branch ${branch} was kept, because somebody has added to it.`;
  const removed = await git([...PUSH, "--quiet", `--force-with-lease=refs/heads/${branch}:${commit}`, url, `:refs/heads/${branch}`]);
  return removed.code === 0 ? null : `Branch ${branch} is still on GitHub: ${said(removed)}`;
}

export async function startClaudeRun({ records, exec, lend, hasTerminal, claudeHome, workspace, input: { ref, again = false }, log, notSent }) {
  if (!hasTerminal()) refuse("Claude starts a cloud session only from a terminal, so this cannot run in a script. Run it in a terminal of your own.", "cloud-no-terminal");
  const project = await readProject({ workspace, ref, exec });
  const open = again ? null : await records.openRunOf(project, ref);
  if (open) return { run: open.run, ref, existing: true, where: placeOf(open) };
  const { ok, checks } = await checkClaude({ exec, dir: project.dir, claudeHome });
  if (!ok) refuse(`This project is not ready for Claude's cloud:\n${checks.filter((check) => check.ok === false).map((check) => `  ${check.detail}`).join("\n")}`, "cloud-not-ready");

  const now = new Date();
  const run = newRunId(now);
  const branch = `aof/claude/${refSlug(ref)}-${run}`;
  const { commit, leftBehind } = project;
  const [git, url] = [createGithubGit({ exec, cwd: project.dir }), githubUrl(project.repo)];
  let record = { run, ref, where: "claude", title: project.title, project: project.name, projectRoot: project.dir, repo: project.repo, branch: project.branch, runBranch: branch, base: commit, startedAt: now.toISOString(), state: "starting", pid: process.pid, seen: {} };
  // `status` may have written to it from another terminal while Claude had this one.
  const remember = async (fields) => { record = await records.write({ ...await records.read(run), ...fields }); };
  async function giveUp(problem) {
    const left = await removeBranch({ git, url, branch, commit });
    await remember({ state: "failed", leftNothing: left == null, reason: problem, endedAt: new Date().toISOString() });
    throw Object.assign(commandError(`${problem}\n${left ?? "Nothing of it is left on GitHub."}`, "cloud-claude-failed", 409), { detail: { run, result: "failed" } });
  }
  // Ctrl+C reaches git or claude by itself. This command stays, to say what became of the start.
  let interrupted = false;
  const onInterrupt = () => { interrupted = true; };
  process.on("SIGINT", onInterrupt);
  try {
    await records.write(record);
    log(`Sending the last commit to GitHub as ${branch}.`);
    const pushed = await git([...PUSH, "--quiet", url, `${commit}:refs/heads/${branch}`]);
    if (interrupted) await giveUp("Interrupted, so no session was started.");
    if (pushed.code !== 0) await giveUp(`The branch could not be pushed, so no session was started: ${said(pushed)}`);
    // From here on a session may exist, whatever becomes of this command.
    await remember({ state: "started" });
    if (leftBehind.length) log(notSent(leftBehind));
    log(`Run ${run}: this terminal now goes to Claude.`);
    const ended = await lend(["claude", "--cloud", firstMessage({ ref, branch, commit })], { cwd: project.dir });
    // Someone who leaves Claude's screen may leave a session at work, so only an error of its own is a failed start.
    const left = interrupted || ended.signal != null || ended.code > 128;
    if (ended.code !== 0 && !left) await giveUp(`\`claude\` ended with an error (exit ${ended.code}), so no session is expected.`);
    return { run, ref, existing: false, where: "claude", branch, commit, leftBehind, certain: ended.code === 0 };
  } finally { process.off("SIGINT", onInterrupt); }
}
