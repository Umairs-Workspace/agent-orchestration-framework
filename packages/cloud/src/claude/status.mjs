// What can be known of a run in Claude's cloud, and its branch on GitHub is all there is to know it by (ADR-010): the
// session writes there, and nothing here speaks to the session.
import { stat } from "node:fs/promises";
import { commandError } from "@aof/contracts/error";
import { ARCHIVE_ROOT, ITEM_RE, RECORD_DOC_BY_TYPE, sameNumber } from "@aof/work/identity";
import { isStatusWord } from "@aof/work/lifecycle";
import { parseFrontmatter } from "@aof/work/records";
import { said } from "../exec.mjs";
import { createGithubGit, githubUrl } from "../github.mjs";
import { wasCutShort } from "../records.mjs";

export const HOME = "https://claude.ai/code";
// A commit's message is a stranger's text. Only a link of this one shape is shown, and gets the operator's messages.
const SESSION = /^Claude-Session:\s*(https:\/\/claude\.ai\/code\/(?:session|cse)_[A-Za-z0-9]+)\s*$/gmu;
// What the session says of itself, in its newest commit. The first message asks for it.
const MARK = /^Aof-Cloud:[ \t]*(needs-you|stopped)[ \t.]*$/gimu;
const TRAILER = /^(?:Claude-Session|Co-Authored-By):.*$/gimu;

const MINUTE = 60_000;
// The first commit comes before any work, and a push is asked for every 30 minutes.
const FIRST_COMMIT_MS = 20 * MINUTE;
const NEXT_COMMIT_MS = 60 * MINUTE;
// Two machines' clocks differ a little. A commit from further ahead than this has no time that can be believed.
const AHEAD_MS = 5 * MINUTE;

const count = (number, noun) => `${number} ${noun}${number === 1 ? "" : "s"}`;
export function howLong(ms) {
  const minutes = Math.max(0, Math.floor(ms / MINUTE));
  if (minutes < 120) return count(minutes, "minute");
  return minutes < 48 * 60 ? count(Math.floor(minutes / 60), "hour") : count(Math.floor(minutes / 1440), "day");
}
// → how long ago, or null for a time that cannot be believed
export function ageOf(at, now = Date.now()) {
  const age = now - Date.parse(at);
  return age >= -AHEAD_MS ? Math.max(0, age) : null;
}

const isArchived = (record, tip) => record.archivedAt != null && record.archivedAt === (tip ?? record.base);
const agoOf = (at) => { const age = ageOf(at); return age == null ? "at a time that cannot be believed" : `${howLong(age)} ago`; };

// The one place that turns what is known into what a run is. `branch` is what `readBranch` found, and `cutShort` says that the
// start ended before Claude was asked. Silence is never called failed or lost. → { state, result, reason, question }
export function judgeClaudeRun({ record, branch, cutShort = false, now = Date.now() }) {
  const { there, tip, commits, itemStatus } = branch;
  const is = (state, reason = null) => ({ state, result: null, reason, question: null });
  const ended = (result, reason = null, question = null) => ({ state: "ended", result, reason, question });
  const newest = commits.at(-1) ?? null;
  if (newest == null) {
    // Work on the branch says more than how the start ended here, so this is asked only without any.
    if (cutShort) return ended("failed", "The start was cut short before Claude was asked for a session.");
    if (record.state === "starting") return is("starting");
    if (record.state === "failed") return ended("failed", record.reason);
  }
  // Its session was archived while the branch stood here. A later commit means that it was taken up again.
  const archived = isArchived(record, tip) ? "Its session is archived." : null;
  const mark = newest && [...newest.message.matchAll(MARK)].at(-1);
  const question = mark?.[1].toLowerCase() === "needs-you" ? newest.message.slice(0, mark.index).replace(TRAILER, "").trim() || "It did not say what it needs." : null;
  if (newest && itemStatus === "done") return ended("done", null, question);
  if (mark) return ended(mark[1].toLowerCase(), archived, question);
  if (archived) return ended("stopped", archived);
  if (there == null && newest == null) return is("unknown");
  const age = ageOf(newest?.at ?? record.startedAt, now);
  if (age != null && age < (newest ? NEXT_COMMIT_MS : FIRST_COMMIT_MS)) return is(newest ? "running" : "started");
  // Silence is only known of a branch that was looked at just now.
  if (there == null) return is("unknown");
  const silence = age == null ? "Its last commit has no time that can be believed" : newest ? `No new commit for ${howLong(age)}` : `No commit in the ${howLong(age)} since it was started`;
  return is("quiet", `${silence}. A question may be waiting in its session.`);
}

const keptRef = (run) => `refs/aof/claude/${run}`;
const earlierRef = (run, commit) => `${keptRef(run)}-earlier-${commit.slice(0, 10)}`;
const commitAt = async (git, ref) => (await git(["rev-parse", "--verify", "--quiet", `${ref}^{commit}`])).stdout.trim() || null;
export const isAncestorIn = (git) => async (older, newer) => (await git(["merge-base", "--is-ancestor", older, newer])).code === 0;

// The commits that were seen on the branch and are no longer part of it. → [{ ref, commit }]
export async function rewrittenCommits({ git, run, tip }) {
  const rows = (await git(["for-each-ref", "--format=%(refname) %(objectname)", `${keptRef(run)}-earlier-*`])).stdout.split("\n").filter(Boolean).map((line) => line.split(" "));
  const gone = [];
  for (const [ref, commit] of rows) if (!await isAncestorIn(git)(commit, tip)) gone.push({ ref, commit });
  return gone;
}

// What GitHub has goes into a ref of aof's own, so nothing of the operator's moves. A session may rewrite what it pushed, and
// then what was seen before stays under a ref beside it. → { there: is the branch on GitHub, or null when not known, problem }
async function takeIn(git, record) {
  const [kept, incoming] = [keptRef(record.run), `refs/aof/claude-incoming/${record.run}-${process.pid}`];
  try {
    const fetched = await git(["-c", "fetch.fsckObjects=true", "fetch", "--quiet", "--no-tags", "--no-write-fetch-head", "--recurse-submodules=no", githubUrl(record.repo), `+refs/heads/${record.runBranch}:${incoming}`]);
    if (fetched.code !== 0) return /couldn't find remote ref/u.test(fetched.stderr) ? { there: false, problem: "Its branch is not on GitHub any more." } : { there: null, problem: `GitHub could not be asked about its branch: ${said(fetched)}` };
    const arrived = await commitAt(git, incoming);
    let moved;
    // Another `status` may move it at the same time. What it put there counts as seen too.
    for (let tries = 0; tries < 3; tries += 1) {
      const before = await commitAt(git, kept);
      if (before === arrived) return { there: true, problem: null };
      if (before && !await isAncestorIn(git)(before, arrived)) {
        const saved = await git(["update-ref", earlierRef(record.run, before), before]);
        if (saved.code !== 0) return { there: null, problem: `Its earlier commits could not be kept: ${said(saved)}` };
      }
      moved = await git(["update-ref", kept, arrived, before ?? ""]);
      if (moved.code === 0) return { there: true, problem: null };
    }
    return { there: null, problem: `Its branch could not be kept here: ${said(moved)}` };
  } finally { await git(["update-ref", "-d", incoming]); }
}

// The run's own line of commits, oldest first. What a merge brought in, such as the main branch, has other sessions' links in it.
async function commitsOf(git, base, tip) {
  const log = await git(["log", "-z", "--first-parent", "--reverse", "--no-show-signature", "--format=%cI%x00%B", `${base}..${tip}`]);
  if (log.code !== 0) return { problem: `Its commits could not be read: ${said(log)}` };
  const parts = log.stdout.split("\0");
  const commits = [];
  for (let at = 0; at + 1 < parts.length; at += 2) commits.push({ at: parts[at], message: parts[at + 1].trim() });
  return { commits };
}

// The item's own status on the branch. Its folder is found by its number, because a session may have archived it.
async function itemStatusAt(git, record, tip) {
  const root = record.workDir ?? "wiki/work";
  const [driver, story = null] = record.ref.split("/");
  const listed = await git(["ls-tree", "-r", "-z", "--name-only", "--full-tree", tip, ...(root ? ["--", `${root}/`] : [])]);
  const typeOf = (folder, number) => { const item = ITEM_RE.exec(folder); return item && sameNumber(item[1], number) ? item[2] : null; };
  // → the folder's own document, as `recordDoc` in the work package picks it from a folder on disk.
  const isRecord = (file, doc) => {
    const names = file.slice(root ? root.length + 1 : 0).split("/");
    if (names[0] === ARCHIVE_ROOT) names.shift();
    if (story != null && !(names.length === 4 && typeOf(names.shift(), driver) && names.shift() === "stories")) return false;
    const type = names.length === 2 && typeOf(names[0], story ?? driver);
    return Boolean(type) && names[1] === (doc ?? RECORD_DOC_BY_TYPE[type]) && (doc == null || type === "milestone");
  };
  const files = listed.stdout.split("\0");
  const file = files.find((name) => isRecord(name, "AOF.md")) ?? files.find((name) => isRecord(name));
  if (file == null) return null;
  const { status } = parseFrontmatter((await git(["cat-file", "blob", `${tip}:${file}`])).stdout);
  return isStatusWord(status) ? status : null;
}

const NOTHING = Object.freeze({ git: null, there: null, problem: null, tip: null, commits: [], itemStatus: null });
// → the same, filled in. When GitHub does not answer, it is what this machine has seen before.
async function readBranch({ exec, record }) {
  if (!await stat(record.projectRoot).then((found) => found.isDirectory(), () => false)) return { ...NOTHING, problem: `Its branch could not be read, because the folder it was started from has gone: ${record.projectRoot}` };
  const git = createGithubGit({ exec, cwd: record.projectRoot });
  const { there, problem } = await takeIn(git, record);
  const tip = await commitAt(git, keptRef(record.run));
  if (tip == null) return { ...NOTHING, git, there, problem };
  const read = await commitsOf(git, record.base, tip);
  if (read.problem) return { ...NOTHING, git, problem: read.problem };
  return { git, there, problem, tip, commits: read.commits, itemStatus: read.commits.length ? await itemStatusAt(git, record, tip) : null };
}

// → { row, judged, branch, record }: what `status` shows, and what it was read from.
export async function followClaudeRun({ records, exec }, record) {
  const cutShort = wasCutShort(record);
  const atStart = record.state === "starting" && !cutShort;
  const branch = atStart ? NOTHING : await readBranch({ exec, record });
  const { there, tip, commits, problem } = branch;
  const session = commits.flatMap(({ message }) => [...message.matchAll(SESSION)].map(([, link]) => link)).at(-1) ?? record.session ?? null;
  if (session !== (record.session ?? null)) record = await records.update(record.run, { session });
  const judged = judgeClaudeRun({ record, branch, cutShort });
  const row = { run: record.run, ref: record.ref, project: record.project, where: "claude", ...judged, startedAt: record.startedAt, branch: record.runBranch, onGithub: there, session, itemStatus: branch.itemStatus,
    lastCommit: commits.length ? { subject: commits.at(-1).message.split("\n")[0], at: commits.at(-1).at, ago: agoOf(commits.at(-1).at) } : null, archived: isArchived(record, tip), collectedAt: record.collectedAt ?? null, more: Boolean(record.collectedAt) && there === true && commits.length > 0 && tip !== record.work };
  if (judged.result === "failed") {
    // Nothing is left of it, so it does not stand in the way of another start.
    if (there === false && record.leftNothing !== true) record = await records.update(record.run, { state: "failed", reason: judged.reason, leftNothing: true });
    if (there === false || (there == null && record.leftNothing === true)) return { row: { ...row, branch: null }, judged, branch, record };
    return { row: { ...row, reason: `${judged.reason} ${there ? "Its branch is still on GitHub, with no work on it." : problem}` }, judged, branch, record };
  }
  const unnamed = session == null && there != null ? "No commit names its session yet." : null;
  // Collecting takes the branch from GitHub, and nobody waits for an answer after it.
  const reasons = record.collectedAt ? [judged.state === "quiet" ? null : judged.reason, there === false ? null : problem] : [judged.reason, unnamed, problem];
  return { row: { ...row, reason: reasons.filter(Boolean).join(" ") || null }, judged, branch, record };
}

export const readClaudeRun = async (near, record) => (await followClaudeRun(near, record)).row;

// `logs`: what the session wrote in its commits, the newest last. Nothing else of a session can be read.
export async function readClaudeLog(near, record, lines) {
  const { row, branch: { commits } } = await followClaudeRun(near, record);
  if (commits.length === 0) throw commandError(`${row.onGithub == null && row.reason ? row.reason : `Run ${record.run} has pushed no commit, so there is no log.`} Look at ${row.session ?? HOME}.`, "cloud-no-log", 404);
  if (row.onGithub !== true && row.reason) near.log(row.reason);
  const shown = commits.flatMap(({ at, message }) => {
    const [subject, ...rest] = message.split("\n");
    return [`${Number.isNaN(Date.parse(at)) ? "(no time)" : new Date(at).toLocaleString()}  ${subject}`, ...rest.map((line) => (line === "" ? "" : `  ${line}`))];
  });
  return { run: record.run, lines: shown.slice(-lines) };
}
