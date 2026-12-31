// `aof cloud collect <run>` for a run in Claude's cloud (ADR-010): its commits become a local branch, and then its branch leaves
// GitHub. A quiet run is taken too, because only the operator can know that its session is over. If that goes on after all, its next
// push puts the branch back.
import { commandError } from "@aof/contracts/error";
import { openDraft, openPullRequest, placeBranch, riskyChanges } from "../bring-home.mjs";
import { said } from "../exec.mjs";
import { githubUrl, PUSH, removeBranch } from "../github.mjs";
import { followClaudeRun, HOME, isAncestorIn, rewrittenCommits } from "./status.mjs";

const refuse = (message, code) => { throw commandError(message, code, 409); };

export async function collectClaudeRun(near, asked, { pr = false } = {}) {
  const { records, exec } = near;
  const { row, judged, branch: { git: call, there, tip, commits, problem }, record } = await followClaudeRun(near, asked);
  const { run, runBranch: name, base } = record;
  // What a session adds after its run was collected can always follow. A branch that has gone from GitHub gets nothing more.
  if (there === true && ["started", "running"].includes(row.state) && !record.collectedAt) refuse(`Run ${run} has not ended (${row.state}). Stop it first: aof cloud stop ${run}\nIf you have ended its session yourself, collect it once \`aof cloud status\` calls it quiet.`, "cloud-run-not-ended");
  if (there == null) refuse(row.state === "starting" ? `Run ${run} is still being started. Press Ctrl+C where it was started.` : `Nothing was collected. ${problem}\nRun this again when that is put right.`, "cloud-collect-failed");

  const git = async (args) => { const done = await call(args); if (done.code !== 0) refuse(`git ${args[0]}: ${said(done)}`, "cloud-collect-failed"); return done.stdout.trim(); };
  const isAncestor = isAncestorIn(call);
  const url = githubUrl(record.repo);
  if (tip != null && !await isAncestor(base, tip)) refuse(`The work does not start from the commit that was sent, ${base.slice(0, 10)}, so nothing was collected. What was fetched is at refs/aof/claude/${run}, and nothing was removed from GitHub.\nTo start the item anew: aof cloud claude run ${record.ref} --again`, "cloud-branch-rewritten");
  const over = () => records.update(run, { collectedAt: new Date().toISOString() });
  const answer = { run, ref: record.ref, where: "claude", result: row.result ?? row.state, reason: judged.reason != null && row.state === "ended" ? judged.reason : null, question: row.question, session: row.session };

  const notes = [];
  const earlier = tip == null ? [] : await rewrittenCommits({ git: call, run, tip });
  if (earlier.length) notes.push(`The session has rewritten commits that were seen before. The earlier ones are kept at ${earlier.map(({ ref }) => ref).join(", ")}.`);

  // Every push reached the project itself, so a workflow may have run there although a later commit took it out again.
  const touched = tip == null ? [] : (await git(["log", "-m", "-z", "--name-only", "--no-renames", "--no-show-signature", "--format=", tip, ...earlier.map(({ commit }) => commit), "--not", base])).split("\0").map((file) => file.replace(/^\n+/u, ""));
  const ci = riskyChanges([...new Set(touched)]).find((entry) => entry.kind === "CI") ?? null;
  if (ci) notes.push(`GitHub may have run these CI files already, because the session pushed them to the project itself: ${ci.files.join(", ")}.`);

  // 1. A run without a commit has nothing to bring. Its branch is the commit that was sent.
  if (commits.length === 0) {
    const left = there ? await removeBranch({ git: call, url, branch: name, commit: base }) : null;
    if (left == null) await over();
    if (there === false && row.result !== "failed") notes.push("Its branch is not on GitHub any more, and this machine has seen no work on it.");
    else if (row.result !== "failed") notes.push("Nothing was done on it.");
    if (row.state !== "ended") notes.push(`Its session may still be there: ${row.session ?? HOME}`);
    if (left) notes.push(`${left}\nRun this again.`);
    if (pr) notes.push("There is no work to open as a pull request.");
    return { ...answer, branch: null, commits: 0, files: 0, lanes: [], risky: [], notes };
  }

  // 2. The local branch, and what the session did that is to be looked at first. What the operator did there since is not the run's.
  const placed = await placeBranch({ git, call, isAncestor, name, work: tip, before: record.work ?? null, notes, mayGoBack: true });
  const files = (await git(["diff", "--name-only", "--no-renames", "-z", base, tip])).split("\0").filter(Boolean);
  const risky = [...(ci ? [ci] : []), ...riskyChanges(files).filter((entry) => entry.kind !== "CI")];
  if (placed.tip !== tip) notes.push(`Branch ${placed.branch} has commits of yours too.${pr ? " They are not in the pull request." : ""}`);
  if (there === false && !record.collectedAt) notes.push("Its branch is not on GitHub any more, so this is what this machine had seen of it.");
  if (row.state !== "ended") notes.push(`Its session may go on. What it adds can be collected too: aof cloud collect ${run}`);
  const shown = record.shown === tip;
  await records.update(run, { work: tip, shown: tip });
  const result = { ...answer, branch: placed.branch, commit: tip, commits: Number(await git(["rev-list", "--count", `${base}..${tip}`])), files: files.length, lanes: [], risky, notes };

  // 3. The run's branch on GitHub: a pull request needs it, and otherwise it goes, last of all.
  if (pr) {
    if (ci && !shown) refuse(`Branch ${placed.branch} is here, and no pull request was opened yet: the session changed what GitHub runs (${ci.files.join(", ")}), and GitHub may have run it already. Read those files, then run this again to open it.`, "cloud-not-published");
    const opened = await publish({ near, git: call, record, there, tip, result });
    await over();
    return { ...result, ...opened };
  }
  const kept = there ? await clearAway({ near, git: call, url, record, tip }) : null;
  if (kept) notes.push(kept.why);
  if (kept?.again !== true) await over();
  return result;
}

// From the run's own branch, which then stays. One that an earlier collect took away is put back.
async function publish({ near: { exec }, git, record, there, tip, result }) {
  const [slug, branch] = [record.repo, record.runBranch];
  const refused = (why) => refuse(`Branch ${result.branch} is here, but no pull request was opened: ${why}`, "cloud-not-published");
  if (there === false) {
    const pushed = await git([...PUSH, "--quiet", `--force-with-lease=refs/heads/${branch}:`, githubUrl(slug), `${tip}:refs/heads/${branch}`]);
    if (pushed.code !== 0) refused(said(pushed));
  }
  const open = await openPullRequest({ exec, cwd: record.projectRoot, slug, branch }).catch((error) => refused(`gh could not say whether there is one already: ${error.message}`));
  return open ? { pr: open, prWasOpen: true } : { pr: await openDraft({ exec, git, slug, record, result: { ...result, head: branch } }) };
}

// → null once the branch has gone, or { why, again: should the operator run this again }
async function clearAway({ near: { exec }, git, url, record, tip }) {
  const branch = record.runBranch;
  try {
    const open = await openPullRequest({ exec, cwd: record.projectRoot, slug: record.repo, branch });
    if (open) return { why: `Branch ${branch} stays on GitHub, because a pull request uses it: ${open}`, again: false };
  } catch (error) {
    return { why: `Branch ${branch} stays on GitHub, because gh could not say whether a pull request uses it: ${error.message}\nRun this again.`, again: true };
  }
  const left = await removeBranch({ git, url, branch, commit: tip });
  return left == null ? null : { why: `${left}\nRun this again to collect what it has now.`, again: true };
}
