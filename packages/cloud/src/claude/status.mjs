// What can be known of a run in Claude's cloud: its branch on GitHub, and the session that its commits name (ADR-009).
import { stat } from "node:fs/promises";
import { commandError } from "@aof/contracts/error";
import { said } from "../exec.mjs";
import { createGithubGit, githubUrl } from "../github.mjs";
import { wasCutShort } from "../records.mjs";

const HOME = "https://claude.ai/code";
// A commit's message is a stranger's text, so only a link of this one shape is shown.
const SESSION = /^Claude-Session:\s*(https:\/\/claude\.ai\/code\/[A-Za-z0-9_-]+)\s*$/gmu;

// Fetched into a ref of aof's own, so nothing of the operator's moves.
// → { there: is the branch on GitHub (null when that is not known), commits: has a session added any, session, problem }
async function readBranch({ exec, record }) {
  const unknown = (problem) => ({ there: null, commits: false, session: null, problem });
  if (!await stat(record.projectRoot).then((found) => found.isDirectory(), () => false)) return unknown(`Its branch could not be read, because the folder it was started from has gone: ${record.projectRoot}`);
  const git = createGithubGit({ exec, cwd: record.projectRoot });
  const kept = `refs/aof/claude/${record.run}`;
  const fetched = await git(["-c", "fetch.fsckObjects=true", "fetch", "--quiet", "--no-tags", "--no-write-fetch-head", githubUrl(record.repo), `+refs/heads/${record.runBranch}:${kept}`]);
  if (fetched.code !== 0) return /couldn't find remote ref/u.test(fetched.stderr) ? { ...unknown("Its branch is not on GitHub any more."), there: false } : unknown(`GitHub could not be asked about its branch: ${said(fetched)}`);
  const messages = (await git(["log", "--reverse", "--format=%B", `${record.base}..${kept}`])).stdout;
  return { there: true, commits: messages.trim() !== "", session: [...messages.matchAll(SESSION)].at(-1)?.[1] ?? null, problem: null };
}

export async function readClaudeRun({ records, exec }, record) {
  const row = { run: record.run, ref: record.ref, project: record.project, where: "claude", state: record.state, result: null, reason: null, startedAt: record.startedAt, branch: record.runBranch, session: record.session ?? null, collectedAt: record.collectedAt ?? null };
  const cutShort = wasCutShort(record);
  if (record.state === "starting" && !cutShort) return row;
  const { there, commits, session, problem } = await readBranch({ exec, record });
  if (session && session !== row.session) await records.write({ ...record, session });
  row.session = session ?? row.session;
  if (record.state === "started" || commits) {
    // Work on the branch says more than how the command ended here.
    return { ...row, state: "started", reason: problem ?? (row.session ? null : "No commit names its session yet.") };
  }
  const reason = cutShort ? "The start was cut short before Claude was asked for a session." : record.reason;
  // Nothing is left of it, so it does not stand in the way of another start.
  if (there === false && record.leftNothing !== true) await records.write({ ...record, state: "failed", reason, leftNothing: true });
  const gone = there === false || (there == null && record.leftNothing === true);
  return { ...row, state: "ended", result: "failed", reason: gone ? reason : `${reason} ${there ? "Its branch is still on GitHub, with no work on it." : problem}`, branch: gone ? null : row.branch };
}

// aof cannot reach into a session. The operator can, on its page.
export async function refuseOnClaude(near, record, verb) {
  const { session } = await readClaudeRun(near, record);
  throw commandError(`Run ${record.run} was started in Claude's cloud, and \`aof cloud ${verb}\` is only for a run on a pool VM. Open it at ${session ?? HOME}.`, "cloud-run-on-claude", 409);
}
