import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { writeText } from "@aof/foundation/fs";
import { commandError } from "@aof/contracts/error";
import { STEP, PLAN_DIR, PLAN_FILE, serializePlan, serializeRangePlan, validatePlan, RANGE_RECORD_FILE } from "@aof/contracts/work-plan";

// An item's plan on disk (229/ADR-001 §1): `<item folder>/execution/plan.json`. This module is the
// ONE writer of that file (FF-22902), and it runs `validatePlan` before every write, so a plan it
// writes never fails `aof work controls check`.

// THE PLAN'S FOLDER, item or range (ADR-001 §1), in one home: an item's `execution/` folder, or a
// range's `<work.dir>/execution/<first>-<last>/`, which has no item folder. Every reader and the
// diagram verbs ask here rather than joining the folder themselves.
export function planDirFor({ itemDir = null, workDir = null, range = null } = {}) {
  if (itemDir != null) return path.join(itemDir, PLAN_DIR);
  if (workDir != null && typeof range === "string") return path.join(workDir, PLAN_DIR, range);
  throw new TypeError("planDirFor needs an item folder, or a work folder and a range.");
}

// Repository-relative links always use forward slashes, including on Windows.
const evidence = path.posix.join(PLAN_DIR, "evidence");
export const specPaths = Object.freeze({
  evidence,
  tests: path.posix.join(evidence, "tests"),
  pending: path.posix.join(PLAN_DIR, "spec-close.json"),
});

export const planPathFor = (itemDir) => path.join(planDirFor({ itemDir }), PLAN_FILE);

// A run's phase, from its loop declaration or its own brief.
const phaseOf = run => run?.brief?.loop?.phase ?? run?.brief?.phase;

// Generic retries can inherit a brief. Only an original coordinator run
// contributes a decision attempt, checkpoint or resolution. Loop declarations
// on ordinary phases still carry their own review selection.
export function decisionHistory(runs, challenge = undefined) {
  return runs.filter(run => {
    const { brief, retryOf } = run;
    if (brief?.decisionReview?.challenge !== challenge) return false;
    const phase = phaseOf(run);
    if (phase === "decision-review") return retryOf == null && brief.coordinated === true;
    if (phase === "decision-checkpoint" || phase === "decision-resolution") return retryOf == null;
    return true;
  });
}

// Review attempts and checked reports live on the owner. A child can also carry a
// one-run request on its refine declaration before the owner has a review run.
export async function decisionSubject(item, { readRuns, runs = [] } = {}) {
  const { decisionOwner, readDecisionRevision, compareDecisionRevision } = await import("./decision-review.mjs");
  const owner = decisionOwner(item);
  if (!owner) return null;
  const history = decisionHistory(readRuns ? await readRuns(owner) : []);
  const all = [...history, ...decisionHistory(runs).filter(run => run.itemRef !== owner.ref)];
  const current = await readDecisionRevision(item, { runs: all });
  const prior = all.map(run => run.brief?.loop?.decisionReview ?? run.brief?.decisionReview).filter(value => value?.owner === owner.ref);
  const reviews = history.filter(run => run.itemRef === owner.ref && phaseOf(run) === "decision-review");
  const results = reviews.flatMap(run => {
    const value = run.brief.decisionReviewResult;
    return value?.kind === "decision-review" && value.owner === owner.ref && value.reviewRunId === run.runId
      ? [{ ...value, settled: run.state === "done" && value.status === "complete" }] : [];
  });
  // A clean pass cannot dispose of an outstanding report, even on a later run.
  const complete = results.filter(value => value.settled && value.revision === current.revision);
  const findings = complete.findLast(value => value.verdict === "findings");
  // A digest can recur after the operator removes a decision. Only approvals
  // since the last different revision can clear it. Unanswered findings survive.
  // Only a coordinator attempt, its report or a resolution proves the revision
  // it names. A loop declaration on another phase carries its start snapshot.
  const boundary = history.findLastIndex(run => {
    if (run.itemRef !== owner.ref) return false;
    const brief = run.brief;
    const attempt = phaseOf(run) === "decision-review" ? brief.decisionReview : null;
    const known = brief?.decisionReviewResult ?? brief?.decisionProgress ?? attempt;
    return known?.owner === owner.ref && known.revision != null && known.revision !== current.revision;
  });
  const recent = history.slice(boundary + 1);
  const evidence = findings ?? complete.findLast(value => value.verdict === "clean"
    && recent.some(run => run.runId === value.reviewRunId));
  const settled = recent.filter(run => run.itemRef === owner.ref && run.state === "done"
    && run.brief?.phase === "decision-resolution").map(run => run.brief.decisionProgress)
    .findLast(value => value?.owner === owner.ref && value.revision === current.revision
      && ((value.state === "retained" && findings && value.reviewRunId === findings.reviewRunId)
        || (value.state === "skipped" && value.reason?.trim())));
  const previous = results.findLast(value => value.members?.length) ?? prior.findLast(value => value.members?.length);
  const { state, owed } = compareDecisionRevision(current, { evidence, previous });
  return { ...current, state: settled?.state ?? (state === "exempt" ? "deferred" : state), owed: !settled && owed,
    obligation: !!findings || prior.some(value => value.owed || value.source === "flag"),
    used: attemptsUsed(history.filter(run => run.itemRef === owner.ref), owner.ref, current.revision) };
}

// 237 D2. Reviews of the current revision, plus every review back through a chain of revisions an
// autonomous run returned. An operator's answer, or a revision with no autonomous return behind
// it, starts a new count.
function attemptsUsed(history, owner, current) {
  // Consecutive reviews of one revision, each marked when an autonomous return led into it.
  const segments = [];
  let carried = false;
  for (const run of history) {
    if (phaseOf(run) === "decision-review") {
      const reviewed = (run.brief.decisionReviewResult ?? run.brief.decisionReview ?? run.brief.loop?.decisionReview)?.revision;
      if (segments.at(-1)?.revision !== reviewed) segments.push({ revision: reviewed, count: 0, chained: carried });
      segments.at(-1).count += 1;
      carried = false;
    } else if (phaseOf(run) === "decision-resolution" && run.state === "done") {
      const progress = run.brief.decisionProgress;
      const returns = progress?.answers?.filter(answer => answer.action === "return") ?? [];
      carried = progress?.owner === owner && progress.state === "returned" && progress.revision === segments.at(-1)?.revision
        && returns.length > 0 && returns.every(answer => answer.by === "run");
    }
  }
  const base = segments.filter(segment => segment.revision === current).reduce((sum, segment) => sum + segment.count, 0);
  const latest = segments.at(-1)?.revision === current;
  let link = latest ? segments.at(-1).chained : carried;
  let chain = 0;
  for (let at = segments.length - (latest ? 2 : 1); link && at >= 0; at -= 1) {
    if (segments[at].revision !== current) chain += segments[at].count;
    link = segments[at].chained;
  }
  return base + chain;
}

// Every writer checks the owner in its own checkout. A read for planning or
// recovery returns the same evidence without spending an attempt.
export async function decisionAdmission(item, { readRuns, enabled = false, choice, inspect = false } = {}) {
  const { decisionOwner } = await import("./decision-review.mjs");
  const owner = item?.dir && decisionOwner(item);
  if (!owner) return null;
  const history = decisionHistory(await readRuns(owner));
  const child = item.ref === owner.ref ? [] : decisionHistory(await readRuns(item));
  const subject = await decisionSubject(item, { readRuns: async () => history, runs: child });
  const { plan } = await readPlan(owner.dir) ?? {};
  const step = plan?.steps?.find(s => s.step === STEP.decisionReview && s.required);
  const prior = [...history, ...child].map(run => run.brief?.loop?.decisionReview ?? run.brief?.decisionReview)
    .findLast(value => value?.owner === owner.ref);
  // A range carries one reviewer selection. Only the selection travels
  // between owners. Recompute the local evidence and attempt balance.
  let requested = choice?.owner === owner.ref ? choice : prior;
  if (choice?.owner !== owner.ref && (choice?.source === "flag" || choice?.requestedForRun)) {
    requested = { ...choice, owner: owner.ref, revision: subject.revision, members: subject.members,
      owed: subject.owed, state: subject.state, used: subject.used, remaining: Math.max(0, choice.attempts - subject.used) };
  }
  if (!enabled && !step && !requested && !subject.obligation) return null;
  const checkpoint = history.findLast(run => run.state === "done" && run.brief?.decisionCheckpoint)?.brief.decisionCheckpoint;
  const current = history.findLast(run => run.brief?.decisionProgress?.revision === subject.revision && run.state !== "failed");
  const progress = current?.brief.decisionProgress;
  const returned = progress?.state === "returned" ? progress.returned : [];
  // 237 D1 — the returned findings travel to the revising refine with their decision ids.
  const report = returned.length ? history.find(run => run.runId === progress.reviewRunId)?.brief?.decisionReviewResult : null;
  const returnedFindings = report?.findings?.filter(f => progress.answers.some(a => a.action === "return" && a.id === f.id)) ?? [];
  const pending = current?.state === "running" ? current.asks.at(-1) : null;
  const remedy = "aof work drive decision-review " + owner.ref;
  const reason = step?.reason ?? requested?.reason ?? "work.agents.decisionReview";
  const action = pending && !pending.answeredAt ? "aof work questions\n" + pending.question
    : returned.length ? "Refine only " + returned.join(", ") + " and run " + remedy : remedy;
  const message = "Decision review required for " + owner.ref + " (" + reason + "). " + action;
  const gate = { subject, step, choice: requested, checkpoint, returned, returnedFindings, message };
  if (subject.owed && !inspect) {
    const error = commandError(message, "decision-review-missing", 409);
    error.detail = { owner: owner.ref, revision: subject.revision, remedy, reason };
    throw error;
  }
  return gate;
}

// The written plan and its exact text, or null when the item has none.
export const readPlan = (itemDir) => readPlanFile(planPathFor(itemDir));

// The plan at `file` — an item's, or a range's at `<work.dir>/execution/<first>-<last>/plan.json`,
// which has no item folder (ADR-001 §1). `plan` is null when the text is not JSON.
export async function readPlanFile(file) {
  let text;
  try {
    text = await readFile(file, "utf8");
  } catch (error) {
    if (error?.code === "ENOENT") return null;
    throw error;
  }
  try {
    return { path: file, text, plan: JSON.parse(text) };
  } catch {
    return { path: file, text, plan: null };
  }
}

// Writes `plan` in its canonical form, refusing it when it earns any finding. An unchanged text is
// not rewritten, so a reassessment that adds nothing leaves the file byte-identical.
export async function writePlan(itemDir, plan) {
  const file = planPathFor(itemDir);
  const findings = validatePlan(plan, { path: file });
  if (findings.length > 0) {
    throw commandError(`The plan for ${plan.item} is refused: ${findings.map((item) => `${item.code} (${item.step ?? "plan"})`).join(", ")}.`, "plan-invalid", 422);
  }
  const text = serializePlan(plan);
  const prior = await readPlan(itemDir);
  if (prior?.text === text) return { path: file, written: false };
  await writeText(file, text);
  return { path: file, written: true };
}

// A range's plan at `<work.dir>/execution/<first>-<last>/plan.json` (229/04), written the same way:
// validated first, in canonical text, and left alone when the text is unchanged. The range has no
// item folder, so it is addressed by the work folder and the range's ref.
export const rangePlanPathFor = ({ workDir, range }) => path.join(planDirFor({ workDir, range }), PLAN_FILE);

export const readRangePlan = (target) => readPlanFile(rangePlanPathFor(target));

// Every range plan under `<work.dir>/execution/`, `{ range, path, plan }` each: an item may be a member of more
// than one range, and its own plan names only the latest.
export async function listRangePlans(workDir) {
  let entries;
  try {
    entries = await readdir(path.join(workDir, PLAN_DIR), { withFileTypes: true });
  } catch (error) {
    if (error?.code === "ENOENT" || error?.code === "ENOTDIR") return [];
    throw error;
  }
  const plans = [];
  for (const entry of entries.filter((candidate) => candidate.isDirectory()).sort((left, right) => left.name.localeCompare(right.name))) {
    const read = await readRangePlan({ workDir, range: entry.name });
    if (read?.plan != null) plans.push({ range: entry.name, path: read.path, plan: read.plan });
  }
  return plans;
}

// The range's record, written by its run (229/04): `{ gates, decisions, … }`, or null when the range has not run.
// A record that is not JSON reads as null: what it held cannot be trusted, so nothing in it is an approval.
export const rangeRecordPathFor = ({ workDir, range }) => path.join(planDirFor({ workDir, range }), RANGE_RECORD_FILE);
export async function readRangeRecord(target) {
  try {
    const record = JSON.parse(await readFile(rangeRecordPathFor(target), "utf8"));
    return record != null && typeof record === "object" && !Array.isArray(record) ? record : null;
  } catch (error) {
    if (error?.code === "ENOENT" || error instanceof SyntaxError) return null;
    throw error;
  }
}

export async function writeRangePlan(target, plan) {
  const file = rangePlanPathFor(target);
  const findings = validatePlan(plan, { path: file });
  if (findings.length > 0) {
    throw commandError(`The plan for range ${plan.item} is refused: ${findings.map((item) => `${item.code} (${item.step ?? "plan"})`).join(", ")}.`, "plan-invalid", 422);
  }
  const text = serializeRangePlan(plan);
  const prior = await readRangePlan(target);
  if (prior?.text === text) return { path: file, written: false };
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, text, "utf8");
  return { path: file, written: true };
}
