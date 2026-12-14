// 222/01 (ADR-002) — the independent review's two bindings: WHAT it reviews, and WHAT it returns.
//
// THE CHANGE UNDER REVIEW is the build's own. The complete visible worktree (staged, unstaged and
// untracked content) is snapshot into a git tree before the build, without touching the real index,
// and the review compares that tree with a snapshot taken when it starts. A change that already
// existed before the build sits in the baseline, so it is never attributed to the builder; a file the
// build added untracked sits in the delta. The pair of trees is the change's identity (`changeId`),
// and a report must name it: findings for an earlier change answer a pass that is no longer current.
//
// THE RESULT is a small JSON report the reviewer writes to a run-scoped handoff that the driver reads
// after the session ends. Missing, malformed, stale or mismatched output is an INCOMPLETE pass —
// neither a successful exit nor an empty stdout is "clean" until a report validates against its pass.
// The driver persists the validated verdict through the run writer and removes the handoff.

import { execFile } from "node:child_process";
import { readFile, rm } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { REVIEW_BLOCKER_CLASSES, reviewBlockerClaim } from "./engine.mjs";

export const REVIEW_RESULT_SCHEMA = 1;
// The session learns where to write its report from this variable, and from the launch text.
export const REVIEW_RESULT_ENV = "AOF_REVIEW_RESULT";
export const REVIEW_SEVERITIES = Object.freeze(["blocker", "important", "nit"]);
// The longest captured diff typed into a review launch; a longer one is named by its trees instead.
export const REVIEW_DIFF_CHARS = 24_000;

const execFileAsync = promisify(execFile);
const named = (value) => typeof value === "string" && value.trim().length > 0;
const plain = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const TREE = /^[0-9a-f]{40,64}$/iu;
// Repository content is typed into a terminal session: a line ending becomes a newline, and every other
// control character (an escape that could close the paste, a bare carriage return, a C1 control or a
// Unicode line separator) is shown, never sent.
const typeable = (text) => text.replace(/\r\n?/gu, "\n").replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u2028\u2029]/gu, "\ufffd");

// The handoff a review run writes its report to: inside the project, where both runtimes' sessions
// may write, and keyed by the review run, so a report can never be read for another pass.
export function reviewResultPath(projectRoot, runId) {
  return path.join(projectRoot, ".aof", "review-results", `${runId}.json`);
}

// `treeKey` is the ONE producer of a worktree's content key (`packages/work/src/testing/record.mjs`,
// FF-19004): the tree id of the visible worktree, untracked files included, built in a throwaway index.
// The review reuses it rather than spelling a second producer; the core binding composes it.
export function createReviewChange({ treeKey, reportDegrade = () => {} } = {}) {
  if (typeof treeKey !== "function") throw new TypeError("createReviewChange: treeKey is required");
  async function gitOutput(cwd, args) {
    const { stdout } = await execFileAsync("git", args, { cwd, timeout: 10_000, windowsHide: true, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    return stdout;
  }

  // The worktree's snapshot now — `{ tree }` — or null outside a git repository or on any fault, when
  // attribution is not reliable and the caller omits the change rather than charging ambient edits.
  async function snapshot(cwd) {
    try {
      const keyed = await treeKey({ projectRoot: cwd });
      return keyed?.ok === true && TREE.test(keyed.key) ? { tree: keyed.key } : null;
    } catch (error) {
      reportDegrade("review-change-baseline-unavailable", error);
      return null;
    }
  }

  // captureReviewChange(cwd, baseline) -> `{ changeId, baseline, after, diff, files }`, or null when
  // there is no baseline or the worktree cannot be snapshot. `files` is git's name-status list, so a
  // reviewer sees every added, modified and deleted path even when the diff is too long to type.
  async function captureReviewChange(cwd, baseline, sealed = null) {
    const baselineTree = typeof baseline === "string" ? baseline : baseline?.tree;
    if (!named(baselineTree)) return null;
    try {
      if (sealed) {
        const { after, paths } = sealed;
        const delta = ["--literal-pathspecs", "diff", "--no-ext-diff", "--no-textconv"];
        const range = [baselineTree, after, "--", ...paths];
        // A literal path can name a directory on one side and a file on the other.
        // Check Git's actual expansion before reading or advertising any content.
        if (paths.length) {
          const names = await gitOutput(cwd, [...delta, "--no-renames", "--name-only", "-z", ...range]);
          const expanded = names.split("\0").filter(Boolean);
          const expected = new Set(paths);
          if (expanded.length !== expected.size || expanded.some(file => !expected.has(file))) return null;
        }
        const diff = paths.length ? await gitOutput(cwd, [...delta, ...range]) : "";
        const files = paths.length ? await gitOutput(cwd, [...delta, "--name-status", "--no-renames", ...range]) : "";
        return { changeId: baselineTree + ".." + after, baseline: baselineTree, after, diff: diff.trim(), files: files.trim(), scoped: true, paths };
      }
      const current = await snapshot(cwd);
      if (current?.tree == null) return null;
      const diff = await gitOutput(cwd, ["diff", "--no-ext-diff", baselineTree, current.tree, "--"]);
      const files = await gitOutput(cwd, ["diff", "--name-status", "--no-renames", baselineTree, current.tree, "--"]);
      return { changeId: `${baselineTree}..${current.tree}`, baseline: baselineTree, after: current.tree, diff: diff.trim(), files: files.trim() };
    } catch (error) {
      reportDegrade("review-change-unavailable", error);
      return null;
    }
  }

  // The paths that differ between two snapshots — how the driver proves a review left code alone.
  async function changedPaths(cwd, from, to) {
    if (!named(from) || !named(to)) return null;
    if (from === to) return [];
    try {
      const names = await gitOutput(cwd, ["diff", "--name-only", "--no-renames", from, to, "--"]);
      return names.split(/\r?\n/u).map((line) => line.trim()).filter(Boolean);
    } catch (error) {
      reportDegrade("review-tree-unverifiable", error);
      return null;
    }
  }

  return Object.freeze({ snapshot, captureReviewChange, changedPaths });
}

// The paths a review may change: its own work records and the `.aof/` runtime state (the handoff,
// run evidence). Anything else is implementation, tests or a locked contract, which a review leaves.
export function reviewWritableRoots({ projectRoot, workDir }) {
  const roots = [".aof/"];
  const relative = named(workDir) ? path.relative(projectRoot, workDir).split(path.sep).join("/") : "";
  if (relative.length > 0 && !relative.startsWith("..")) roots.push(`${relative.replace(/\/+$/u, "")}/`);
  return roots;
}

// The paths outside the writable roots — a locked contract (`.feature`) under the work dir is never
// writable, because it is the criterion the review judges against.
export function reviewModifiedPaths(paths, roots) {
  return (paths ?? []).filter((file) => file.endsWith(".feature") || !roots.some((root) => file.startsWith(root)));
}

// The launch text that hands the reviewer its pass: identity, the handoff, the change, and on a
// delta pass the prior Blockers. The reviewer is told plainly that it reports and changes nothing.
// 229/08 (ADR-003 §2) — a pass with a `lens` judges through that one lens alone: the plan's security review
// is this same pass with `lens: "security"`, and its verdict carries the lens (`withLens`).
export function composeReviewInput(command, { ref, buildRun = null, change = null, reviewRunId, resultFile, priorBlockers = [], lens = null } = {}) {
  const delta = Array.isArray(priorBlockers) && priorBlockers.length > 0;
  const lines = [
    "## REVIEW PASS",
    `Story: ${ref}`,
    `Build run: ${buildRun?.runId ?? "none"}`,
    `Change: ${change?.changeId ?? "none"}`,
    `Review run: ${reviewRunId}`,
    `Report file: ${resultFile} (also in $${REVIEW_RESULT_ENV})`,
    ...(named(lens) ? [`Lens: ${lens} — judge the change through the ${lens} lens alone (.aof/guides/${lens}.md, against the milestone's ${lens.toUpperCase()}.md when it has one), give every finding "lens": "${lens}", and run no other lens.`] : []),
    // 222/02 F-04: a live reviewer shortened the change to its after tree, and its whole review was stale.
    `This is a loop-owned review, in a session of its own: the builder's conversation is not yours. Write the report to the report file, as the installed review procedure's loop-owned section defines it, with the four identifiers above copied exactly and whole${change?.changeId == null ? "" : ` (the change is "${change.changeId}": both trees and the ".." between them, never one tree of it)`}. Report findings only. Do not edit implementation, tests or task contracts, do not move any status, and start no fix.`,
  ];
  if (delta) {
    lines.push("", "## PRIOR BLOCKERS", "A fix was made for these. Judge whether the fix delta below resolves each, and report any new defect the delta introduces.");
    for (const blocker of priorBlockers) lines.push(`- ${typeable(typeof blocker === "string" ? blocker : JSON.stringify(blocker))}`);
  }
  if (change != null) {
    const snapshots = "Snapshots: " + change.baseline + " → " + change.after;
    lines.push("", delta ? "## FIX DELTA" : "## CHANGE UNDER REVIEW",
      snapshots + (change.scoped ? " (read only the listed paths)." : " (read with `git diff " + change.baseline + " " + change.after + "`).")
        + " Only this change belongs to the build.");
    if (named(change.files)) lines.push("", "Paths:", typeable(change.files));
    if (named(change.diff)) {
      if (change.diff.length <= REVIEW_DIFF_CHARS) lines.push("", typeable(change.diff));
      else if (change.scoped) {
        if (!change.paths?.length) throw new Error("Missing sealed review paths");
        // Keep filenames as literal arguments even when they contain shell characters.
        const argv = ["git", "--literal-pathspecs", "diff", "--no-ext-diff", "--no-textconv",
          change.baseline, change.after, "--", ...change.paths];
        const encoded = JSON.stringify(argv).replace(/[\u007f-\u009f\u2028\u2029]/gu,
          char => "\\u" + char.charCodeAt(0).toString(16).padStart(4, "0"));
        lines.push("", "Read the full diff using exactly this argument array, without a shell.", "Git arguments: " + encoded);
      } else lines.push("", "The diff is " + change.diff.length + " characters. Read it with the git command above.");
    }
  }
  return `${command}\n\n${lines.join("\n")}`;
}

// readReviewResult(file) -> `{ absent }`, `{ malformed }` or `{ value }` — never throws.
export async function readReviewResult(file) {
  let text;
  try {
    text = await readFile(file, "utf8");
  } catch (error) {
    return error?.code === "ENOENT" || error?.code === "ENOTDIR" ? { absent: true } : { malformed: true, detail: error?.message ?? String(error) };
  }
  try {
    return { value: JSON.parse(text) };
  } catch (error) {
    return { malformed: true, detail: error?.message ?? String(error) };
  }
}

const incomplete = (reason, detail) => Object.freeze({ status: "incomplete", reason, ...(detail === undefined ? {} : { detail }) });

// validateReviewResult(report, expected) -> the verdict the run records.
//
// `expected` is the PASS: `{ ref, buildRunId, changeId, reviewRunId }`, each the value the driver
// handed the session (null where the pass has none). A complete verdict is `clean` (no findings),
// `findings` (no Blocker) or `blockers`, and carries every Blocker as the gate's established claim
// (`class` + `finding`, with its file, line and evidence). Every other answer is incomplete.
export function validateReviewResult(report, expected = {}) {
  if (!plain(report)) return incomplete("result-malformed", "the report is not a JSON object");
  if (report.schema !== REVIEW_RESULT_SCHEMA) return incomplete("result-malformed", `schema must be ${REVIEW_RESULT_SCHEMA}`);
  if (report.status !== "complete") return incomplete("result-malformed", "status must be \"complete\"");
  if (!Array.isArray(report.findings)) return incomplete("result-malformed", "findings must be an array");
  for (const [key, label] of [["ref", "story"], ["buildRunId", "build run"], ["reviewRunId", "review run"]]) {
    if ((report[key] ?? null) !== (expected[key] ?? null)) return incomplete("result-mismatch", `the report names ${label} ${report[key] ?? "none"}, and this pass is ${expected[key] ?? "none"}`);
  }
  if ((report.changeId ?? null) !== (expected.changeId ?? null)) return incomplete("result-stale", `the report answers change ${report.changeId ?? "none"}, and this pass reviews ${expected.changeId ?? "none"}`);
  const findings = [];
  const blockers = [];
  for (const [index, finding] of report.findings.entries()) {
    const at = `findings[${index}]`;
    if (!plain(finding)) return incomplete("result-malformed", `${at} is not an object`);
    if (!REVIEW_SEVERITIES.includes(finding.severity)) return incomplete("result-malformed", `${at}.severity must be one of ${REVIEW_SEVERITIES.join(", ")}`);
    if (!named(finding.summary)) return incomplete("result-malformed", `${at}.summary is required`);
    const entry = {
      severity: finding.severity,
      summary: finding.summary.trim(),
      ...(named(finding.lens) ? { lens: finding.lens.trim() } : {}),
      ...(named(finding.file) ? { file: finding.file.trim() } : {}),
      ...(Number.isSafeInteger(finding.line) && finding.line > 0 ? { line: finding.line } : {}),
      ...(named(finding.evidence) ? { evidence: finding.evidence.trim() } : {}),
      ...(named(finding.class) ? { class: finding.class.trim() } : {}),
    };
    if (entry.severity === "blocker") {
      const missing = ["file", "line", "evidence", "class"].filter((key) => entry[key] === undefined);
      if (missing.length > 0) return incomplete("blocker-evidence-missing", `${at} is a Blocker without ${missing.join(", ")}`);
      if (!REVIEW_BLOCKER_CLASSES.includes(entry.class)) return incomplete("result-malformed", `${at}.class must be one of ${REVIEW_BLOCKER_CLASSES.join(", ")}`);
      blockers.push(reviewBlockerClaim(entry.class, entry.summary, { file: entry.file, line: entry.line, evidence: entry.evidence, ...(entry.lens === undefined ? {} : { lens: entry.lens }) }));
    }
    findings.push(entry);
  }
  return Object.freeze({
    status: "complete",
    verdict: blockers.length > 0 ? "blockers" : findings.length > 0 ? "findings" : "clean",
    ref: expected.ref ?? null,
    buildRunId: expected.buildRunId ?? null,
    changeId: expected.changeId ?? null,
    reviewRunId: expected.reviewRunId ?? null,
    findings,
    blockers,
  });
}

// withLens(verdict, lens) -> the verdict as its run records it: stamped with the pass's lens, complete or
// incomplete, so an incomplete security pass is never read as anyone's clean code review (229/08).
export function withLens(verdict, lens) {
  return named(lens) && verdict != null ? Object.freeze({ ...verdict, lens }) : verdict;
}

// settleReviewResult({ ... }) -> the verdict for one finished review session. Order matters: a
// session that did not finish is incomplete whatever it wrote, and a review that changed the code
// it judged is incomplete whatever it reported. Only then is the report itself read and validated.
// A handoff that cannot be removed is reported and left: it is keyed by its run, so no later pass reads it.
export async function settleReviewResult({ file, expected, sessionOutcome, modifiedPaths = [], reportDegrade = () => {} }) {
  const read = await readReviewResult(file);
  try {
    await rm(file, { force: true });
  } catch (error) {
    reportDegrade("review-result-cleanup-failed", error);
  }
  if (sessionOutcome !== "done") return incomplete("session-not-done", `the review session ended ${sessionOutcome ?? "without an outcome"}`);
  if (modifiedPaths == null) return incomplete("review-tree-unverifiable", "the worktree could not be compared before and after the review");
  if (modifiedPaths.length > 0) return incomplete("review-modified-tree", `the review changed ${modifiedPaths.join(", ")}`);
  if (read.absent) return incomplete("result-missing", "the review session finished without writing its report");
  if (read.malformed) return incomplete("result-malformed", read.detail);
  return validateReviewResult(read.value, expected);
}
