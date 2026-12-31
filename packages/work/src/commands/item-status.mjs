import { readFile, readdir, realpath } from "node:fs/promises";
import path from "node:path";
import { guidanceSummary, evidenceNotice } from "../guardrails/brief.mjs";
import { commandError } from "@aof/contracts/error";
import { currentBuildRun, isReviewRun } from "../review-capture.mjs";
import { itemStatusEdges } from "../lifecycle.mjs";
import { budgetGroup } from "../doctor/budget.mjs";
import { parseFeature } from "../feature-parse.mjs";
import { appendRecordLine, readItemMeta } from "../records.mjs";
import { checkDeliveryPlan, admitThroughPlan, checkStepSkip, planCodeReview, rangeGates, readItemPlan, recordStepSkip, waivedSteps } from "../plan-gate.mjs";
import { readWorkItemView } from "../store/work-item-store.mjs";
import { writeText } from "@aof/foundation/fs";
import { line, ownerTerminal, typedApproval } from "../owner-approval.mjs";
import { RATCHET_CODES } from "../ratchet.mjs";
import {
  COMMIT_UNKNOWN,
  GATE_COMMAND,
  TARGETED_SCOPE,
  OVERRIDE_RESULT,
  REGRESSION_RECORD_BASENAME,
  appendRegressionRow,
  detailCell,
  gateInstant,
  isNotFinishedRow,
  isRedRow,
  newestRegressionRow,
  parseRegressionRows,
  regressionRecordPath,
  satisfiesDoor,
} from "../regression-record.mjs";

// ── THE CODE-REVIEW DOOR (222/03, ADR-004) — pure, over a story's run records ────────────────
//
// A story OWES a code review when settings carry `work.agents.codeReview`, or when the loop run that
// built its current change had code review on. It is read from those two sources, never from status.
// The story's CURRENT CHANGE is its newest build run — every run that is not a review, not a wave's
// milestone record, and not a loop refine or verify session: a loop continue or repair, or any run an
// operator's session minted (a hand-run continue or manual build; a hand-run refine, which carries no
// phase, counts too, so it can only make a pass stale, never admit one). A
// review run is the loop's `review` phase, or any run carrying a `reviewResult` (a hand-run
// `aof:review` records one through `--reviewed`). A clean pass counts only when it is the newest
// complete verdict bound to that build, so a later build makes an earlier clean pass stale.
// A run of a step the plan gate checks (a security review, a benchmark, an approval) is neither: the
// plan gate asks whose run it is (229/ADR-004).
const CODE_REVIEW_MISSING = "code-review-missing";
const SKIP_REASON_REQUIRED = "code-review-skip-reason-required";
const SKIP_SCOPE = "code-review-skip-scope";
const CODE_REVIEW_VERDICTS = Object.freeze(["clean", "findings"]);
const SKIP_HEADING = "## Code review skipped";
const byRunId = (left, right) => (left.runId < right.runId ? -1 : left.runId > right.runId ? 1 : 0);
const reviewedBuild = (run) => run?.brief?.reviewResult?.buildRunId ?? run?.brief?.codeReview?.buildRunId ?? null;
const completeVerdict = (run) => (run?.brief?.reviewResult?.status === "complete" ? run.brief.reviewResult : null);
const isClean = (run) => {
  const result = completeVerdict(run);
  if (result == null) return false;
  return result.verdict === "clean" || result.verdict === "findings" || run.brief?.reviewDecision?.act === "promote";
};

// codeReviewOwed({ runs, settings, planned }) -> `{ owed, source, build, pass, stale, planReason? }`. `settings` is whether
// `work.agents.codeReview` is configured, and `planned` the plan's own requirement (`{ reason }`, 229/ADR-004
// §2: the plan is the third source). `owed` is true only when a review is required AND no clean pass is
// recorded for the current change; `stale` names a clean pass that reviewed an earlier change.
function codeReviewOwed({ runs = [], settings = false, planned = null } = {}) {
  const ordered = [...(Array.isArray(runs) ? runs : [])].filter((run) => typeof run?.runId === "string").sort(byRunId);
  const build = currentBuildRun(ordered);
  const source = settings === true ? "settings" : build?.brief?.loop?.codeReview?.on === true ? "run" : planned != null ? "plan" : null;
  const buildId = build?.runId ?? null;
  const verdicts = ordered.filter((run) => isReviewRun(run) && completeVerdict(run) != null);
  const latest = verdicts.filter((run) => reviewedBuild(run) === buildId).at(-1) ?? null;
  const result = completeVerdict(latest);
  const capture = build?.brief?.capture;
  const bound = capture == null
    ? build == null || result?.by === "aof:review"
    : capture.after && result?.ref === build.itemRef && result.reviewRunId === latest.runId
      && result.changeId === capture.baseline + ".." + capture.after;
  const pass = bound && latest?.state === "done" && isClean(latest) ? latest.runId : null;
  const stale = pass == null ? verdicts.filter((run) => isClean(run) && reviewedBuild(run) !== buildId).at(-1)?.runId ?? null : null;
  return { owed: source !== null && pass === null, source, build: buildId, pass, stale, ...(source === "plan" ? { planReason: planned.reason ?? null } : {}) };
}

async function checkedReview(item, runs, settings, planned, capture) {
  const answer = codeReviewOwed({ runs, settings, planned });
  const build = currentBuildRun(runs);
  if (answer.source && answer.pass && build?.brief?.capture && !await capture?.current(item, build)) {
    return { ...answer, owed: true, stale: answer.pass, pass: null };
  }
  return answer;
}

function codeReviewRefusal(item, answer) {
  const why = answer.source === "settings"
    ? "work.agents.codeReview is set"
    : answer.source === "plan"
      ? `its plan requires code-review${answer.planReason == null ? "" : ` (${answer.planReason})`}`
      : `the loop run ${answer.build} that built it had code review on`;
  const what = answer.stale != null
    ? `its clean code review (run ${answer.stale}) was for an earlier change, and its current change (build run ${answer.build ?? "none"}) has none`
    : answer.build == null ? "no clean code review is recorded for it" : `no clean code review is recorded for its current change (build run ${answer.build})`;
  const error = commandError(
    `Acceptance refused for ${item.ref}: it owes a code review (${why}), and ${what}. Run code review — \`aof work drive review ${item.ref}\`, or \`aof:review ${item.ref}\` for a story you built yourself — or accept it with --skip-code-review "<reason>".`,
    CODE_REVIEW_MISSING,
    409,
  );
  error.detail = { ref: item.ref, ...answer };
  throw error;
}

// The skip's reason is written into the story's own record doc, under its own heading, BEFORE the
// move — as `--gate-override` writes its row — so an accept never lands with its reason lost.
async function recordCodeReviewSkip(item, reason, now) {
  const day = (typeof now === "string" && now.length >= 10 ? now : new Date().toISOString()).slice(0, 10);
  await appendRecordLine(item, SKIP_HEADING, `- ${day} · ${reason.replace(/\s+/gu, " ")}`);
  return { reason, day };
}

// Core supplies configured resolution, execution, notification and transition services.
export function createItemStatusCommand({ gateChanges, checkTargeted, specContent, runRecordPath, runNodeRecordPath, checkDecisions, reviewCapture, resolveItem, resolveItemExact, requireLocalCheckout, transitionItemStatus, renderWithPropagationWarnings, threadPropagationWarnings, doctorWork, headCommit, buildNotifyEnvelope, notify, readRuns = async () => [], recordReviewResult = null, codeReviewConfigured = () => false, ratchetCommand = null, contractSnapshot = null, auditItem = null, askEnvFor = null }) {
// work:status — read or MOVE an item's lifecycle status, through the one guarded door.
//
// THE DEFECT THIS CLOSES (operator, 2026-08-16: "when it starts a story it doesn't mark it
// in-progress straight away — why not?"). Nothing in the codebase could write a status
// forward. `rollbackItemStatus` wrote BACK on failure, `migrate` inferred one at import,
// and every other transition was prose in the command bundles ("set `STORY.md`
// frontmatter `status`: in-progress when build starts") filed under bookkeeping AFTER the
// process steps — so an agent built the story, then reconciled the record on the way out,
// or forgot. The item read `not-started` for the whole time it was being built, and the
// failure rollback refused every from-state it was ever handed.
//
// So the forward move gets a DOOR, and the door is the same shape as every other write
// verb: exact-ref resolution (a typo never writes the wrong item), a local-checkout
// refusal, the lifecycle table's coded refusals, and the transition seam that raises
// `item-status.changed` so the projection the board/fleet read — and Notion, when
// configured — can never be left behind by a status that only moved on disk.
//
// Two faces, one verb:
//   aof work status <ref>            READ — the current status and its legal next moves
//   aof work status <ref> <status>   MOVE — one legal edge of the lifecycle
//
// …and ONE modifier on the move (74/00): `--if-applicable`, under which the expected
// refusal — `status-edge-not-applicable`, the item is already where you are putting it —
// is DATA (exit 0, `{ moved: false, code, status, edges }`) rather than a 409. The
// scripted callers hit that refusal as the ORDINARY case: anything the phase door or the
// run-mint reactor already started arrives at "mark it started" already started. Every
// other refusal keeps failing, under the flag as without it.
//
// The read form exists because "what may this item do next" is a question the lifecycle
// table can answer and an agent would otherwise guess at. The automatic
// `not-started -> in-progress` on a run mint (effects/table.mjs's run.started reactor)
// covers the machine-driven starts; this door covers the judgement transitions — built
// (`in-review`), accepted (`done`), and genuinely stuck (`blocked`).
//
// NOT item-locked, deliberately: an assignment holds an item's EXECUTION scope (no rival
// mint, no rival worktree), while a status correction is the operator's own record-keeping
// on their own checkout — and a worker's status writes ride its worktree, not this door.
//
// WHY IT IS REGISTERED — the comment that stood above this module's entry in `src/command-core.mjs`,
// moved here unedited (119/02, FF-11908: the registry cites, it does not explain).
//
//   2026-08-16 — work:status, the ITEM-lifecycle door (distinct from work:run-status, which
//   reads the RUN history). The forward half of the status lifecycle had no command at all:
//   the only programmatic writer was the failure rollback, so every forward move was prose
//   in the command bundles and an item read `not-started` while it was being built.

// THE RECORD IS READ THROUGH ITS OWN MODULE AND THROUGH NOTHING ELSE (ADR-008 §1). The heading, the
// header row, the divider, the four required facts and the door predicate all live there, so this
// door holds no second copy of any of them — a comparison site with its own literal freezes a
// belief about the record rather than the record.

// ── THE REGRESSION GATE'S DOOR (96/ADR-008 §3, §4, §5) ───────────────────────────────────────
//
// A GATE AN AGENT CAN REPORT AS PASSED IS NOT A GATE. Until this landed, the full-suite run at
// verify was prose in a phase prompt, executed and reported by the same agent that did the work —
// milestone 59's own thesis about `@manual` evidence, applied to the last thing that should carry
// it. 63/R7 is the escape that proves the gate is load-bearing: 63/06's positive-control import
// moved a census split with the story's own lane green, and the failure appeared only at the
// full-suite gate. Story 03 makes narrowing systematic, which makes this door the only thing
// standing between a narrowed lane and a false accept.
//
// AND IT LIVES HERE, IN THE COMMAND LAYER, WHICH IS NOT AN IMPLEMENTATION DETAIL (ADR-008 §3).
// `src/acceptance-horizon.mjs` imports nothing, deliberately (66/ARCHITECTURE ROUND 3/3), because
// 66/02's FF-6605 forbids the controls lane reaching `node:fs` through its direct imports. A
// predicate that reads a recorded result cannot live there and stay legal, so homing this "closer
// to the lifecycle" would fail 66/02 on arrival. It lands beside `--if-applicable`, which is the
// idiom the override below borrows.
//
// TWO CODES, AND THEY ARE DISJOINT FROM THE VOCABULARIES ALREADY IN SERVICE — doctor's
// `CONTROL_FINDING_CODES` and the audit's own set — because a shared code would let one command's
// severity table decide the other's meaning (the FF-5905 species).
const GATE_MISSING = "regression-gate-missing";
const GATE_RED = "regression-gate-red";
// 160/ADR-006 §4 — a run that stopped before it could answer. Its repair is the run's, never the code's.
const GATE_NOT_FINISHED = "regression-gate-not-finished";

// The override's own refusal, and it is a DIFFERENT repair: not "run the gate" but "say why you are
// not". A silent override is indistinguishable from no gate at all within two milestones — the gate
// would be present, always satisfied, and nobody could say when it had last actually run — so the
// reason is the whole mechanism and an empty one is refused.
const OVERRIDE_REASON_REQUIRED = "gate-override-reason-required";

function gateRefusal(ref, code, message, detail) {
  const error = commandError(`Acceptance refused for ${ref}: ${message}`, code, 409);
  error.detail = { ref, ...detail };
  throw error;
}

/**
 * The accept door's gate check, and — under an override — its recorded reason.
 *
 * MILESTONES ONLY (ADR-008 §5). A story's `done` is untouched: the gate is bought back at the
 * milestone door, which is where story 03 sold it, and putting it on every story would make a
 * narrowed story lane pointless twice over. Every other lifecycle edge is untouched too — this runs
 * only on the move to `done`, and only when that edge is legal, so an item that could not be
 * accepted anyway is refused by the lifecycle rather than by a gate it was never going to reach.
 *
 * THE ROW IS WRITTEN BEFORE THE MOVE, not after. The record is the evidence that PERMITTED the
 * accept, and a move that succeeded with its reason lost is the exact failure ADR-008 §4 exists to
 * prevent — where a stray row on a subsequent refusal is only noise. The gate answers the row and
 * `writeGateOverride` writes it once every later refusal of the verb is behind it (228/01: the scoped
 * audit refuses after this gate), so with the legal-edge guard above a stray row needs a genuine race.
 */
async function admitThroughRegressionGate(item, input, ctx) {
  const asked = Object.hasOwn(input, "gateOverride");
  const reason = typeof input.gateOverride === "string" ? input.gateOverride.trim() : "";

  const target = regressionRecordPath(item.dir);
  let existing = null;
  try {
    existing = await readFile(target, "utf8");
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
  }
  // A MALFORMED RECORD STOPS THE ACCEPT with the record's own coded refusal, and that is the point
  // of the record refusing rather than skipping: a row nobody can read and a gate nobody ran are the
  // same fact, and only one of them used to be visible.
  const rows = existing == null ? [] : parseRegressionRows(existing, target);
  const newest = newestRegressionRow(rows);

  if (!asked) {
    if (newest == null) {
      gateRefusal(
        item.ref,
        GATE_MISSING,
        `no regression gate has run — there is no ${REGRESSION_RECORD_BASENAME} beside its records. Run ${GATE_COMMAND} on a clean checkout, or accept with --gate-override "<reason>" and say why the run cannot happen here.`,
        { record: null },
      );
    }
    if (isRedRow(newest)) {
      gateRefusal(
        item.ref,
        GATE_RED,
        `the newest regression gate run (${newest.commit}, ${newest.instant}) was RED: ${newest.detail ?? "no detail recorded"}. An older green row does not rescue it — fix the suite and re-run ${GATE_COMMAND}, or accept with --gate-override "<reason>".`,
        { record: newest },
      );
    }
    if (isNotFinishedRow(newest)) {
      gateRefusal(
        item.ref,
        GATE_NOT_FINISHED,
        `the newest regression gate run (${newest.commit}, ${newest.instant}) did not finish: ${newest.detail ?? "no detail recorded"}. That is no verdict on the code — re-run ${GATE_COMMAND}, or speed the run up so it finishes inside its budget.`,
        { record: newest },
      );
    }
    const evidence = await checkTargeted?.(item, ctx.workspace);
    if (!satisfiesDoor(newest, evidence)) {
      if (evidence != null || newest.scope === TARGETED_SCOPE) {
        gateRefusal(item.ref, GATE_MISSING, "The targeted record no longer matches this milestone. Check the Testing plan and run " + GATE_COMMAND + ".", { record: newest });
      }
      gateRefusal(
        item.ref,
        GATE_MISSING,
        `the newest regression gate row ran as scope "${newest.scope}", which is not a whole-tree run — a partial run is recorded, and it does not satisfy this door. Re-run ${GATE_COMMAND} on a clean checkout, or accept with --gate-override "<reason>".`,
        { record: newest },
      );
    }
    return { gate: newest, override: null };
  }

  if (reason === "") {
    const error = commandError(
      `--gate-override requires a reason, and ${item.ref} was given none. The reason is the whole mechanism: it is written into the record as its own row, read at the next accept and diffable against the last one. A silent override is indistinguishable from no gate at all within two milestones.`,
      OVERRIDE_REASON_REQUIRED,
      400,
    );
    error.detail = { ref: item.ref };
    throw error;
  }

  const commit = await headCommit(ctx.workspace.projectRoot);
  if (commit == null) {
    const error = commandError(
      `${item.ref} cannot record an override here: this checkout could not name its HEAD, and a row without a commit is a row the record refuses to read back.`,
      COMMIT_UNKNOWN,
      409,
    );
    error.detail = { ref: item.ref };
    throw error;
  }

  // AN OVERRIDE OVER A RED GATE NAMES THE ROW IT OVERRODE, so the record says what was known at the
  // time rather than only what was decided.
  const overrode = isRedRow(newest) ? ` (overrides the red row ${newest.commit})` : "";
  const row = {
    commit,
    instant: gateInstant(input.now),
    scope: OVERRIDE_RESULT,
    result: OVERRIDE_RESULT,
    detail: detailCell(`${reason}${overrode}`),
  };
  return { gate: null, override: row };
}

// Only an admitted full run can reach this additional content check. Project
// settings can require stronger evidence but cannot supply a missing verdict.
async function requireTestedContent(item, workspace, gate) {
  const changed = await gateChanges(workspace.projectRoot, item, gate.commit);
  if (changed?.length === 0) return;
  const why = changed == null ? "Cannot compare the checkout with the tested commit" :
    "Changes since the green gate include " + changed.slice(0, 4).join(", ");
  gateRefusal(item.ref, "regression-gate-stale", why + ". Repeat the preflight and " +
    GATE_COMMAND + " on the current content.", { record: gate, changed });
}

// The override row the gate answered, appended to the record as it stands NOW: the audit that ran between the gate
// and this write takes seconds, and a gate run recorded meanwhile keeps its row.
async function writeGateOverride(item, row) {
  const target = regressionRecordPath(item.dir);
  let existing = null;
  try {
    existing = await readFile(target, "utf8");
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
  }
  await writeText(target, appendRegressionRow(existing, row, target));
}

// 222/03 (ADR-004) — `--skip-code-review` is the operator's, for ONE story, on its `done`, with a
// reason. A milestone ref is refused naming the stories that owe a review, and accepts nothing.
async function storiesOwingReview(milestone, ctx) {
  const view = await readWorkItemView(ctx.workspace);
  const settings = codeReviewConfigured(ctx.workspace.config) === true;
  const owing = [];
  for (const story of view.items.filter((child) => child.parent === milestone.ref && child.type === "story" && child.dir != null)) {
    const meta = await view.frontmatter(story);
    if (meta.status === "done") continue;
    // A story whose plan cannot be read is named too: whether it owes a review is unknown, and unknown owes.
    const plan = await readItemPlan(story).catch((error) => (error?.code === "plan-unreadable" ? { unreadable: true } : Promise.reject(error)));
    if (plan?.unreadable === true || (await checkedReview(story, await readRuns(story), settings, planCodeReview(plan?.plan), reviewCapture)).owed) owing.push(story.ref);
  }
  return owing;
}

async function refuseMisplacedSkip(item, toStatus, reason, ctx) {
  if (item.type !== "story") {
    const owing = item.type === "milestone" ? await storiesOwingReview(item, ctx) : [];
    const named = owing.length > 0
      ? ` Its stories that owe a code review: ${owing.join(", ")} — skip each by its own ref with \`aof work status <story> done --skip-code-review "<reason>"\`, or review it.`
      : item.type === "milestone" ? " None of its stories owes a code review." : "";
    const error = commandError(`--skip-code-review is refused on ${item.ref}: code review is a story-level function, and ${item.ref} is a ${item.type ?? "work item"}.${named}`, SKIP_SCOPE, 400);
    error.detail = { ref: item.ref, type: item.type ?? null, owing };
    throw error;
  }
  if (toStatus !== "done") {
    const error = commandError(`--skip-code-review skips a story's owed code review at acceptance; it applies to the move to done, and ${item.ref} was asked to move to ${toStatus}.`, SKIP_SCOPE, 400);
    error.detail = { ref: item.ref, asked: toStatus };
    throw error;
  }
  if (reason === "") {
    const error = commandError(`--skip-code-review requires a reason, and ${item.ref} was given none. The reason is written into the story's record; a skip without one is refused, and nothing is accepted.`, SKIP_REASON_REQUIRED, 400);
    error.detail = { ref: item.ref };
    throw error;
  }
}

// A clean hand-run `aof:review` records its verdict on the review's own running run, in the shape the
// loop's validated verdict carries, bound to the story's newest build run at the time of the review.
async function recordHandReview(item, toStatus, verdict, ctx) {
  const given = typeof verdict === "string" ? verdict.trim() : "";
  if (item.type !== "story" || toStatus !== "in-review" || !CODE_REVIEW_VERDICTS.includes(given)) {
    const error = commandError(
      `--reviewed records a clean code review's close of one story, on its move to in-review, as ${CODE_REVIEW_VERDICTS.join(" or ")}. A Blocker leaves the story in-progress and records nothing.`,
      "code-review-record-invalid",
      400,
    );
    error.detail = { ref: item.ref, asked: toStatus, verdict: given };
    throw error;
  }
  if (typeof recordReviewResult !== "function") throw commandError("This application records no review results.", "code-review-record-unavailable", 500);
  const runs = await readRuns(item);
  const running = [...runs].filter((run) => run?.state === "running").sort(byRunId).at(-1) ?? null;
  if (running == null) {
    const error = commandError(`${item.ref} has no running run to record its code review on. aof:review mints one first, with \`aof work run-start ${item.ref}\`.`, "code-review-run-missing", 409);
    error.detail = { ref: item.ref };
    throw error;
  }
  const build = currentBuildRun(runs, { except: running.runId });
  await recordReviewResult(item, {
    runId: running.runId,
    review: { status: "complete", verdict: given, ref: item.ref, buildRunId: build?.runId ?? null, changeId: null, reviewRunId: running.runId, findings: [], blockers: [], by: "aof:review" },
  });
}

// ── THE RATCHET'S DOOR (228/ADR-001 §3) ──────────────────────────────────────────────────────
//
// A BUILD THAT SHRANK ITS OWN CONTRACT DOES NOT REACH REVIEW. The move of a story from `in-progress` to
// `in-review` (and, because that edge is legal and skips review, from `in-progress` to `done`) runs the registered `work:ratchet` against the working tree, and a leg that FIRED and that
// no authority already standing at the base discharges refuses the move with that leg's own code and
// the paths it names. The move is the ONE seam (FF-22801): interactive and looped builds both pass
// through it, and the prompt calls nothing of its own. The check runs before anything is written, so a
// refusal leaves the story exactly where it was.
//
// `unclassified` is not a refusal (228/ADR-001, amended at build): it is the engine's honest third answer for
// an assertion edit its vocabulary cannot read, and no authority can discharge it (only a fired leg is
// discharged), so refusing on it would force `--base` onto the ordinary edit of an expected value. It rides
// the result as `ratchet.unclassified`, and review reads it there. Only a FIRED leg refuses.
const RATCHET_BASE_REASON_REQUIRED = "ratchet-base-reason-required";
const RATCHET_BASE_UNRESOLVED = "ratchet-base-unresolved";
const RATCHET_BASE_OWNER = "ratchet-base-owner";
const RATCHET_BASE_CANCELLED = "ratchet-base-cancelled";
const RATCHET_BASE_CHANGED = "ratchet-base-changed";
const BASE_HEADING = "## Ratchet base supplied";

function firedFindings(legs) {
  return legs.flatMap((leg) => leg.findings.filter((finding) => finding.disposition === "fired"));
}

function findingNames(finding) {
  return [...(finding.paths ?? []), ...(finding.path == null ? [] : [finding.path])]
    .map((file) => (finding.test == null ? file : `${file} (${finding.test})`));
}

function ratchetRefusal(item, result, toStatus) {
  const fired = firedFindings(result.legs);
  const first = fired[0];
  const named = fired.map((finding) => `${finding.code}: ${findingNames(finding).join(", ") || "(no path)"}`).join("; ");
  const error = commandError(
    `${toStatus === "done" ? "Acceptance" : "Review"} refused for ${item.ref}: the build weakened its own contract against its base ${result.base.commit} (${result.base.source}) — ${named}. Restore what it removed, or cite the ADR that authorises the change, then move it again.${fired.some((finding) => finding.code === RATCHET_CODES.CONTRACT_SHRANK) ? ` If the story's owner moved tasks out of it, they approve that once, in their own terminal: aof work rescope ${item.ref} --to <where> --reason "<why>". An agent cannot approve it.` : ""}`,
    first.code,
    409,
  );
  error.detail = { ref: item.ref, base: result.base, findings: fired };
  throw error;
}

// A supplied base that would REPLACE a pinned snapshot is the story owner's call: it carries a reason, as the
// gate override and the code-review skip do, and the owner types the story's ref to approve it. An agent's or a
// loop's session is refused (`../owner-approval.mjs`), or `--base HEAD` would be its way round `aof work rescope`.
// Where nothing is pinned, supplying one needs neither.
function baseReasonRefusal(item, base) {
  const error = commandError(
    `--base ${base} would replace the contract snapshot pinned for ${item.ref}, and no reason was given. Say why with --base-reason "<why>": it is written into the story's record so review and acceptance can see it.`,
    RATCHET_BASE_REASON_REQUIRED,
    409,
  );
  error.detail = { ref: item.ref, base };
  throw error;
}

// What the owner reads before they approve: both contracts, and what the pinned one refuses that this base does not.
async function approveSuppliedBase(terminal, item, { commit, pinned, supplied, given, reason, toStatus }) {
  const size = (result) => {
    const count = result.legs?.find((leg) => leg.id === "contract")?.before?.total;
    return count == null ? "" : `, ${count} executable scenario${count === 1 ? "" : "s"} and example rows`;
  };
  const set = firedFindings(pinned.legs ?? []);
  await typedApproval(terminal, item.ref, [
    `Move ${item.ref} ${line(item.title)} to ${toStatus} against a contract other than the one pinned when its build started`,
    "",
    `Pinned: ${commit}${size(pinned)}`,
    `Instead: ${supplied.base.commit}${size(supplied)} (given as ${line(given)})`,
    `Why: ${line(reason)}`,
    ...(pinned.ok !== true ? [`The pinned contract cannot be measured: ${line(pinned.why ?? pinned.code)}.`] : set.length === 0 ? ["The pinned contract refuses nothing in this build."] : [
      "What the pinned contract refuses, and this base lets through:",
      ...set.map((finding) => `  ${finding.code}: ${findingNames(finding).map(line).join(", ") || "(no path)"}`),
    ]),
  ], { code: RATCHET_BASE_CANCELLED, cancelled: `Cancelled. ${item.ref} did not move, and its pinned contract is unchanged.` });
}

async function recordSuppliedBase(item, base, reason, now) {
  const day = (typeof now === "string" && now.length >= 10 ? now : new Date().toISOString()).slice(0, 10);
  await appendRecordLine(item, BASE_HEADING, `- ${day} · base ${base.commit} (supplied as ${base.given}) · ${reason.replace(/\s+/gu, " ")}${base.approved ? " · approved by the owner at a terminal" : ""}`);
  return { base: base.commit, reason, day };
}

// ── THE ACCEPTANCE GATES (228/ADR-002) ───────────────────────────────────────────────────────────────────────
//
// §1 — a story's `done` refuses while any task holding a `@uat` scenario lacks a PASS sign-off. The sign-off is
// read from the sign-off block of the milestone's VERIFICATION.md for a story under a milestone, and of
// the story's own for a standalone one; the grammar lives in `uat-signoff.mjs` and nowhere else (FF-22802). There
// is no skip flag: the sign-off is the human's, and this only checks that it was recorded.
// §2 — a milestone's `done` runs the milestone's own scoped audit in process, BEFORE the move is written (a done
// item's audit findings are downgraded to warnings, so after the write every error would read as a warning). An
// error refuses; warnings ride the result. There is no override (228/01 Q1).
const UAT_UNSIGNED = "uat-unsigned";
const AUDIT_RED = "audit-red";
const VERIFICATION_DOC = "VERIFICATION.md";

// The two-digit numbers of the story's tasks whose feature holds a `@uat` scenario (feature, rule or scenario tag).
async function uatTasks(item) {
  const tasksDir = path.join(item.dir, "tasks");
  let names;
  try {
    names = await readdir(tasksDir);
  } catch (error) {
    if (error?.code === "ENOENT") return [];
    throw error;
  }
  const tasks = [];
  for (const name of names.filter((entry) => entry.endsWith(".feature")).sort()) {
    const number = /^(\d{2})_/u.exec(name)?.[1];
    if (number == null) continue;
    const { scenarios } = parseFeature(await readFile(path.join(tasksDir, name), "utf8"));
    if (scenarios.some((scenario) => scenario.verification.includes("@uat"))) tasks.push(number);
  }
  return tasks;
}

// The VERIFICATION.md a story's sign-off is read from: its milestone's (`<milestone>/stories/<story>`), or its own.
const signOffDoc = (item) => (item.parent == null ? path.join(item.dir, VERIFICATION_DOC) : path.join(path.dirname(path.dirname(item.dir)), VERIFICATION_DOC));

async function admitThroughSignOff(item, projectRoot) {
  const tasks = await uatTasks(item);
  if (tasks.length === 0) return null;
  const { SIGN_OFF_FORM, SIGN_OFF_HEADING_TEXT, taskLabel, unsignedTasks } = await import("../uat-signoff.mjs");
  const file = signOffDoc(item);
  // Named as the project names it, so the same move answers the same result wherever the project sits.
  const doc = path.relative(path.resolve(projectRoot), file).split(path.sep).join("/");
  let text = "";
  try {
    text = await readFile(file, "utf8");
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
  }
  const unsigned = unsignedTasks(text, item.ref, tasks).map((task) => taskLabel(item.ref, task));
  if (unsigned.length > 0) {
    const error = commandError(
      `Acceptance refused for ${item.ref}: ${unsigned.join(", ")} hold${unsigned.length === 1 ? "s" : ""} @uat work with no PASS sign-off under "${SIGN_OFF_HEADING_TEXT}" in ${doc}. Sign each as "${SIGN_OFF_FORM}" once the human has accepted it.`,
      UAT_UNSIGNED,
      409,
    );
    error.detail = { ref: item.ref, unsigned, signOffDoc: doc };
    throw error;
  }
  return { signed: tasks.map((task) => taskLabel(item.ref, task)), signOffDoc: doc };
}

// 228/ADR-002 §2, amended at build — EVERY error-severity finding refuses, with one exception. A milestone that declares
// no fitness register gets the `evidence-no-register` warning and, for the same reason, the evidence sweep's floor
// finding `audit-ran-on-nothing`, whose root is the bare scope exactly when no register was found. That error is the
// warning's fact told twice, so it is reported as explained by the warning and refuses nothing. Any other
// `audit-ran-on-nothing`, and every other error, still refuses.
function explainedByNoRegister(finding, findings, item) {
  return finding.code === "audit-ran-on-nothing"
    && finding.path === String(item.ref)
    && findings.some((other) => other.code === "evidence-no-register");
}

// A finding's path as the project names it. The audit anchors some findings at an absolute path, under the
// project root as given or under its real path (macOS answers `/private/var/…` for `/var/…`); the status result
// carries the project-relative one, so the same move answers the same result wherever the project sits.
function projectRelative(finding, roots) {
  if (typeof finding?.path !== "string" || !path.isAbsolute(finding.path)) return finding;
  for (const root of roots) {
    const relative = path.relative(root, finding.path);
    if (relative !== "" && !relative.startsWith("..") && !path.isAbsolute(relative)) return { ...finding, path: relative.split(path.sep).join("/") };
  }
  return finding;
}

async function admitThroughAudit(item, ctx, auditItem) {
  if (typeof auditItem !== "function") return null;
  const report = await auditItem(item.ref, ctx);
  const root = path.resolve(ctx.workspace.projectRoot);
  const roots = [root, await realpath(root).catch(() => root)];
  const findings = (Array.isArray(report?.findings) ? report.findings : []).map((finding) => projectRelative(finding, roots));
  const explained = findings.filter((finding) => finding.severity === "error" && explainedByNoRegister(finding, findings, item));
  const errors = findings.filter((finding) => finding.severity === "error" && !explained.includes(finding));
  const warnings = findings.filter((finding) => finding.severity !== "error");
  const named = (finding) => `${finding.code}: ${finding.message}`;
  if (errors.length > 0) {
    const error = commandError(
      `Acceptance refused for ${item.ref}: its scoped audit found ${errors.length} error(s) — ${errors.map(named).join("; ")}. Fix the control or the fitness register it re-ran; there is no override.`,
      AUDIT_RED,
      409,
    );
    error.detail = { ref: item.ref, errors, warnings, explained };
    throw error;
  }
  return { errors: 0, warnings, explained };
}

// The status the SELECTED work-item store holds for the story now: the store the writer moves the status
// through (`setItemStatus` → `mutateSelected`), read fresh, so the gate sees exactly the status the writer will
// move from (FF-20801). The resolver row's when the store holds none.
async function recordedStatus(item, workspace) {
  const meta = await readItemMeta(item, await readWorkItemView(workspace));
  return meta.status ?? item.status ?? null;
}

async function admitThroughRatchet(item, input, ctx, toStatus) {
  if (typeof ratchetCommand?.run !== "function" || typeof contractSnapshot?.read !== "function") {
    throw commandError(`This application wires no ratchet, so a story cannot move to ${toStatus}.`, "ratchet-unavailable", 500);
  }
  const asked = Object.hasOwn(input, "base");
  const given = typeof input.base === "string" ? input.base.trim() : "";
  const reason = typeof input.baseReason === "string" ? input.baseReason.trim() : "";
  if (Object.hasOwn(input, "baseReason") && !asked) {
    throw commandError("--base-reason explains a supplied --base, and none was given.", "ratchet-base-reason-without-base", 400);
  }
  if (asked && given === "") throw commandError("--base needs a commit.", "ratchet-base-invalid", 400);
  const pinned = asked ? await contractSnapshot.read(ctx.workspace.projectRoot, item.ref) : null;
  const terminal = pinned == null ? null : await ownerTerminal(ctx, askEnvFor(ctx), {
    act: `replace the contract pinned for ${item.ref} with --base`,
    instead: "Restore what the build removed, or give the owner this command to run in their own terminal.",
    code: RATCHET_BASE_OWNER,
  });
  if (pinned != null && reason === "") baseReasonRefusal(item, given);

  const measure = () => ratchetCommand.run({ ref: item.ref, ...(asked ? { base: given } : {}) }, ctx);
  const result = await measure();
  // NO GIT HISTORY, NO RATCHET. A project that is not a git work tree, and a repository whose branch has no
  // commit yet, have nothing to measure a contract against: no base can exist and no `--base <commit>` could be
  // named, so the move is admitted and the result says the ratchet did not run, and why. Any OTHER git failure is
  // refused by the snapshot service as `ratchet-git-unavailable` — a broken git never reads as "no git". A
  // repository with history whose story has no resolvable base still refuses (below).
  if (result.ok !== true && !asked && typeof contractSnapshot.inCheckout === "function") {
    const root = ctx.workspace.projectRoot;
    if (!await contractSnapshot.inCheckout(root)) return { skipped: "not-a-git-checkout", base: null, legs: [], unclassified: [] };
    if (typeof contractSnapshot.headCommit === "function" && await contractSnapshot.headCommit(root) == null) {
      return { skipped: "no-head-commit", base: null, legs: [], unclassified: [] };
    }
  }
  if (result.ok !== true) {
    const why = asked
      ? `the supplied base "${given}" does not name a commit`
      : result.why ?? "it has no contract snapshot and no commit at which its record reads in-progress";
    const error = commandError(
      `${toStatus === "done" ? "Acceptance" : "Review"} refused for ${item.ref}: no base commit could be resolved for its contract (${why}). Name one with \`aof work status ${item.ref} ${toStatus} --base <commit>\`, a commit whose task features match the contract you agreed to.`,
      RATCHET_BASE_UNRESOLVED,
      409,
    );
    error.detail = { ref: item.ref, base: asked ? given : null };
    throw error;
  }
  if (firedFindings(result.legs).length > 0) ratchetRefusal(item, result, toStatus);
  // Run by the caller once every check before the move has passed, so the owner is never asked for a move that is
  // refused anyway. The question can stand for minutes while a session works in the same tree, so what they approved
  // is measured again after they answer.
  const approve = terminal == null ? null : async () => {
    await approveSuppliedBase(terminal, item, { commit: pinned, pinned: await ratchetCommand.run({ ref: item.ref }, ctx), supplied: result, given, reason, toStatus });
    const same = await recordedStatus(item, ctx.workspace) === "in-progress"
      && await contractSnapshot.read(ctx.workspace.projectRoot, item.ref) === pinned
      && JSON.stringify(await measure()) === JSON.stringify(result);
    if (!same) throw commandError(`${item.ref} changed while this was being approved, so it did not move. Run it again.`, RATCHET_BASE_CHANGED, 409);
  };
  // The supplied base's record line is written by the caller, once the move is certain (see `run`).
  const supplied = asked && reason !== "" ? { base: { commit: result.base.commit, given, approved: terminal != null }, reason } : null;
  return {
    base: result.base,
    legs: result.legs.map((leg) => ({ id: leg.id, disposition: leg.disposition })),
    unclassified: result.legs.flatMap((leg) => leg.findings.filter((finding) => finding.disposition === "unclassified")),
    ...(supplied == null ? {} : { pendingRecord: supplied }),
    ...(approve == null ? {} : { approve }),
  };
}

const itemStatusCommand = {
  id: "work:status",
  input: {
    type: "object",
    properties: {
      ref: { type: "string" },
      // Absent ⇒ the READ face. Present ⇒ the move's target; validated against the
      // lifecycle table by work.mjs (never by a second copy of the vocabulary here).
      status: { type: "string" },
      evidence: { type: "boolean" },
      observe: { type: "string" },
      run: { type: "string" },
      // The SCRIPTED caller's declaration that it knows the item may already be where it
      // is asking to put it (74/00). Under it, `status-edge-not-applicable` — and ONLY
      // that code — is answered as DATA rather than thrown. See the run() body.
      ifApplicable: { type: "boolean" },
      // THE ONE ESCAPE FROM THE REGRESSION GATE (96/ADR-008 §4), and it is DATA rather than a
      // switch: the reason is written into the record as its own row. Present-with-an-empty-value
      // is refused, so the key's presence alone never permits the move.
      gateOverride: { type: "string" },
      // 222/03 (ADR-004) — the operator's one skip of a story's owed code review, on the move to
      // `done`. Like the gate override it is DATA: the reason is written into the story's record,
      // and an empty one is refused. A story-level function: refused on a milestone or any other ref.
      skipCodeReview: { type: "string" },
      // 229/ADR-004 §4 — the operator's waiver of steps the item's plan requires, on the move to `done`, with one
      // reason written into its record. `skipStep` repeats; an `approve` is never skipped.
      skipStep: { type: ["array", "string"] },
      skipReason: { type: "string" },
      // 222/03 (Q1) — a hand-run `aof:review` closing clean records its verdict (`clean` or
      // `findings`) on its own running run, bound to the story's current change, on the move to
      // `in-review`. The door then reads one kind of pass whichever way the review ran.
      reviewed: { type: "string" },
      // 228/ADR-001 §3 — a story's move to `in-review` or `done` runs the ratchet; `base` names the commit it
      // measures against (recorded as `supplied`), and `baseReason` is why it replaces a pinned snapshot, which only the owner can approve.
      base: { type: "string" },
      baseReason: { type: "string" },
      // `now` (ISO-8601 UTC-Z) is an INJECTED clock (the established white-box test
      // input, never a CLI flag): it stamps the record's `updated:` date, and a gate
      // row's instant.
      now: { type: "string" },
    },
    required: ["ref"],
    additionalProperties: false,
  },

  async run(input, ctx) {
    // Registry construction also runs for read-only lookup. Only status needs publication.
    const { withSpecClose, recoverSpecClose } = await import("../acceptor/spec-close.mjs");
    const { createSpecStatus } = await import("../acceptor/spec-status.mjs");
    const { deliveryStatus } = await import("../delivery-transition.mjs");
    const spec = createSpecStatus({ readRuns, specContent, runRecordPath, runNodeRecordPath });
    const ref = typeof input.ref === "string" ? input.ref.trim() : "";
    if (ref === "") throw commandError("A work ref is required.", "missing-ref", 400);
    const toStatus = typeof input.status === "string" ? input.status.trim() : "";

    // THE READ tolerates the slug-fallback resolver (like work:doc / work:run-status) and
    // answers from the cache for a ref this checkout does not hold — reporting whose view
    // it returned rather than pretending the item is absent.
    const observing = input.observe !== undefined || input.run !== undefined;
    if (observing && (toStatus || !input.observe || !input.run)) {
      throw commandError("Record checks with work status <ref> --observe <file> --run <verify-id>.", "spec-observe-scope", 400);
    }
    if (toStatus === "") {
      const item = observing ? await resolveItemExact(ctx, ref) : await resolveItem(ctx, ref);
      if (!item) throw commandError(`No item resolves to ref "${ref}".`, "ref-not-found", 404);
      const method = await deliveryStatus(item);
      let specEvidence;
      if (observing || input.evidence || (method.delivery === "spec" && item.status === "in-review")) {
        requireLocalCheckout(item, ref);
        if (method.delivery !== "spec" || item.status === "done") {
          throw commandError("Live evidence requires an open spec milestone.", "spec-observe-scope", 400);
        }
        try {
          const read = () => spec.inspect(item, ctx, input);
          specEvidence = (await (observing ? withSpecClose(item, read) : read())).report;
        } catch (error) {
          if (observing || input.evidence) throw error;
          specEvidence = { missing: [error.message] };
        }
      }
      return {
        ref: item.ref,
        status: item.status ?? null,
        edges: itemStatusEdges(item.status, item.type),
        ...method,
        ...(specEvidence ? { specEvidence } : {}),
        ...(item.dir ? await guidanceSummary(ctx.workspace, item.ref) : {}),
        answeredFrom: item.answeredFrom ?? "disk",
        ...(item.reportedBy ? { reportedBy: item.reportedBy } : {}),
      };
    }

    // THE WRITE resolves by EXACT ref — never the free-text slug fallback the read
    // tolerates — and refuses a ref whose folder is not on this node (ADR-010/R6.4): the
    // record doc is the item's own authority, and there is no honest way to move a status
    // in a checkout you do not have.
    const item = await resolveItemExact(ctx, ref);
    if (!item) throw commandError(`No item resolves to ref "${ref}".`, "ref-not-found", 404);
    requireLocalCheckout(item, ref);

    // 222/03 — the skip and the review record are checked before anything is read or written, so a
    // refused flag accepts nothing.
    const direct = (await deliveryStatus(item)).delivery === "spec";
    const closing = direct && toStatus === "done";
    if (!direct) return move();
    return withSpecClose(item, async () => {
      if (!closing) return move();
      const recovered = await recoverSpecClose(item);
      if (recovered || (await recordedStatus(item, ctx.workspace)) === "done") {
        return { ref: item.ref, status: "done", moved: false, asked: toStatus, edges: [], recovered };
      }
      if (["gateOverride", "skipStep", "skipCodeReview"].some(key => Object.hasOwn(input, key))) {
        throw commandError("Complete the required checks for " + item.ref + " before spec sign-off.", "spec-check-required", 409);
      }
      return move();
    });

    async function move() {
      const skipAsked = Object.hasOwn(input, "skipCodeReview");
      const skipReason = typeof input.skipCodeReview === "string" ? input.skipCodeReview.trim() : "";
      if (skipAsked) await refuseMisplacedSkip(item, toStatus, skipReason, ctx);
      // 229/ADR-004 — the item's plan, read from the working tree on a move to done, and the operator's step skip,
      // checked against it before anything is written.
      // Read only on a legal move to done (or to check a skip), so an illegal one is the lifecycle's refusal, not the plan's.
      const legalDone = toStatus === "done" && itemStatusEdges(item.status, item.type).includes("done");
      const itemPlan = legalDone || (toStatus === "done" && (Object.hasOwn(input, "skipStep") || Object.hasOwn(input, "skipReason"))) ? await readItemPlan(item) : null;
      if (legalDone && item.type === "milestone") await checkDeliveryPlan(item, itemPlan?.plan, ctx.workspace, readRuns);
      const proof = closing && legalDone ? await spec.requireProof(item, ctx) : null;
      const stepSkip = checkStepSkip(item, { toStatus, plan: itemPlan?.plan ?? null, input });
      // 228/ADR-001 §3 — THE RATCHET'S DOOR: a story's `in-progress → in-review` or `in-progress → done`, checked before anything is
      // written (the hand review's record included), so a refusal leaves the story where it stood. It is decided
      // from the record doc on disk, which is what the writer moves — never from the resolver row, which can be a
      // cache or peer answer and would let the ratchet be skipped while the move is still applied.
      let ratchetAdmission = (toStatus === "in-review" || toStatus === "done") && item.type === "story" && await recordedStatus(item, ctx.workspace) === "in-progress"
        ? await admitThroughRatchet(item, input, ctx, toStatus)
        : null;
      if ((!(toStatus === "in-review" || toStatus === "done") || item.type !== "story") && (Object.hasOwn(input, "base") || Object.hasOwn(input, "baseReason"))) {
        throw commandError(`--base and --base-reason apply to a story's move to in-review or done, and ${item.ref} was asked to move to ${toStatus}.`, "ratchet-base-scope", 400);
      }
      const approveBase = async () => {
        if (ratchetAdmission?.approve == null) return;
        const { approve, ...admitted } = ratchetAdmission;
        await approve();
        ratchetAdmission = admitted;
      };
      // Before the first write, which for a hand review is its own record.
      if (Object.hasOwn(input, "reviewed")) await approveBase();
      if (Object.hasOwn(input, "reviewed")) await recordHandReview(item, toStatus, input.reviewed, ctx);

      // ADR-007 — acceptance is the ONE place an artifact budget binds. The ordinary
      // doctor surface remains advisory; this exact-item preflight runs the SAME group,
      // over the SAME snapshot measurement and resolved config budgets, with only the
      // accepting ref injected. No other status edge pays or applies this gate.
      // A prototype's `done` is the operator's "good enough", not an acceptance (168/ADR-003), so
      // no budget binds it.
      if (toStatus === "done" && item.type !== "prototype" && itemStatusEdges(item.status, item.type).includes("done")) {
        const findings = await doctorWork(ctx.workspace.workDir, ctx.workspace.config, item.ref, {
          groups: [budgetGroup],
          acceptingRef: item.ref,
          projectRoot: ctx.workspace.projectRoot,
          workspace: ctx.workspace,
        });
        const refused = findings.filter((finding) => finding.code === "doc-over-budget" && finding.severity === "error");
        if (refused.length > 0) {
          const error = commandError(
            `Acceptance refused for ${item.ref}: ${refused.map((finding) => finding.message).join("; ")}`,
            "artifact-budget-exceeded",
            409,
          );
          error.detail = { ref: item.ref, findings: refused };
          throw error;
        }
      }

      // ADR-008 §3, §5 — THE REGRESSION GATE. Scoped to MILESTONES and to the one edge, guarded by
      // the same legal-edge test the budget preflight uses so an unacceptable item is refused by the
      // lifecycle rather than by a gate it was never going to reach. Nothing else in this verb is
      // touched: the read face, every other edge and a story's `done` all behave exactly as before.
      let gateAdmission = null;
      if (toStatus === "done" && item.type === "milestone" && itemStatusEdges(item.status, item.type).includes("done")) {
        gateAdmission = await admitThroughRegressionGate(item, input, ctx);
      }

      // 228/ADR-002 §2 — the milestone's own scoped audit, after the cheaper refusals and before the write.
      let auditAdmission = null;
      if (toStatus === "done" && item.type === "milestone" && itemStatusEdges(item.status, item.type).includes("done")) {
        auditAdmission = await admitThroughAudit(item, ctx, auditItem);
      }

      // 228/ADR-002 §1 — a story's @uat work is accepted only over a recorded PASS sign-off. It only reads, so it runs
      // before the code-review door, whose skip writes a line into the story's record.
      let signOffAdmission = null;
      if (toStatus === "done" && item.type === "story" && itemStatusEdges(item.status, item.type).includes("done")) {
        signOffAdmission = await admitThroughSignOff(item, ctx.workspace.projectRoot);
      }

      // A spec owner owes the build review itself. ACD discharges each review on its story.
      // The plan is its third source (229/ADR-004 §2), and `--skip-step code-review` waives it as `--skip-code-review` does.
      const accepting = legalDone;
      const decision = accepting ? await checkDecisions?.(ctx, item) : null;
      const acceptRuns = proof?.runs ?? (accepting ? await readRuns(item) : []);
      let codeReviewAdmission = null;
      if (accepting && (item.type === "story" || itemPlan?.plan.assessed?.delivery === "spec")) {
        const answer = await checkedReview(item, acceptRuns, codeReviewConfigured(ctx.workspace.config) === true, planCodeReview(itemPlan?.plan), reviewCapture);
        if (answer.owed && !skipAsked && stepSkip?.steps.includes("code-review") !== true) codeReviewRefusal(item, answer);
        codeReviewAdmission = answer.owed || answer.source != null ? answer : null;
      }

      // 229/ADR-004 — THE PLAN GATE: each step the item's plan requires has a passing record, or the operator skipped it.
      // It reads only, and its evidence rules live in plan-gate.mjs (FF-22904).
      let planAdmission = null;
      if (accepting) {
        planAdmission = admitThroughPlan(item, { decision, plan: itemPlan, runs: acceptRuns, build: currentBuildRun(acceptRuns)?.runId ?? null, skip: stepSkip, projectRoot: ctx.workspace.projectRoot, gates: await rangeGates(item, itemPlan, ctx.workspace.workDir) });
      }

      const checkFullGate = gateAdmission?.gate != null && gateAdmission.gate.scope !== TARGETED_SCOPE &&
        ctx.workspace.config?.work?.regressionPreflight === true;
      if (checkFullGate && !proof) {
        const current = await admitThroughRegressionGate(item, input, ctx);
        if (current.gate.line !== gateAdmission.gate.line) {
          throw commandError("Regression evidence changed during acceptance.", "regression-gate-stale", 409);
        }
        await requireTestedContent(item, ctx.workspace, current.gate);
      }

      await approveBase();
      // The supplied base's line goes into the story's record only now, with every refusal before the move behind
      // us, so a refused move leaves no line and a retry does not repeat it. A milestone's override row likewise, and
      // each skip's reason.
      if (gateAdmission?.override != null) await writeGateOverride(item, gateAdmission.override);
      if (codeReviewAdmission?.owed && skipAsked) codeReviewAdmission = { ...codeReviewAdmission, skipped: await recordCodeReviewSkip(item, skipReason, input.now) };
      // Only on an accept, and only the steps it really waived.
      const waived = accepting ? waivedSteps(stepSkip, { planAdmission, codeReviewOwed: codeReviewAdmission?.owed === true && !skipAsked }) : [];
      if (waived.length > 0) {
        const recorded = await recordStepSkip(item, { steps: waived, reason: stepSkip.reason }, input.now);
        planAdmission = { ...(planAdmission ?? {}), skipped: recorded };
        if (waived.includes("code-review")) codeReviewAdmission = { ...codeReviewAdmission, skipped: { reason: recorded.reason, day: recorded.day, step: "code-review" } };
      }
      if (ratchetAdmission?.pendingRecord != null) {
        const { pendingRecord, ...admitted } = ratchetAdmission;
        ratchetAdmission = { ...admitted, supplied: await recordSuppliedBase(item, pendingRecord.base, pendingRecord.reason, input.now) };
      }
      try {
        // The writer is bound to what the gate saw (`expectFrom`): from in-progress when the ratchet ran, from
        // in-review for an acceptance the ratchet did not run on, and unconstrained otherwise.
        const sawFrom = item.type !== "story" ? null : ratchetAdmission != null ? ["in-progress"] : toStatus === "done" ? ["in-review"] : null;
        const specClose = proof && await spec.prepare(item, ctx, proof, async () => {
          const current = await admitThroughRegressionGate(item, input, ctx);
          if (JSON.stringify(gateAdmission) !== JSON.stringify(current)) {
            throw commandError("Regression evidence changed during acceptance.", "spec-check-required", 409);
          }
          if (checkFullGate) await requireTestedContent(item, ctx.workspace, current.gate);
          await admitThroughAudit(item, ctx, auditItem);
          admitThroughPlan(item, { decision: await checkDecisions?.(ctx, item), plan: itemPlan, runs: acceptRuns,
            build: currentBuildRun(acceptRuns)?.runId ?? null, skip: null, projectRoot: ctx.workspace.projectRoot,
            gates: await rangeGates(item, itemPlan, ctx.workspace.workDir) });
        });
        if (!proof && gateAdmission?.gate?.scope === TARGETED_SCOPE) {
          const current = await admitThroughRegressionGate(item, input, ctx);
          if (current.gate.line !== gateAdmission.gate.line) {
            throw commandError("Targeted evidence changed during acceptance.", GATE_MISSING, 409);
          }
        }
        const { record, effects } = await transitionItemStatus(
          item,
          { toStatus, now: input.now, ...(specClose ? { specClose } : {}), ...(sawFrom == null ? {} : { expectFrom: sawFrom }) },
          {
            workspace: ctx.workspace,
            publisherOptions: ctx,
            journalOptions: ctx.effectsJournalOptions ?? {},
          },
        );
        // 228/ADR-001 — the contract snapshot is dropped once the story is accepted, after the move is written.
        const snapshotDrop = item.type === "story" && record.status === "done" && typeof contractSnapshot?.drop === "function"
          ? await contractSnapshot.drop(ctx.workspace.projectRoot, item.ref)
          : null;
        // 131/ADR-005 §4 — AN ACCEPTED MILESTONE IS ANNOUNCED, once, from this door and no other, after
        // the move has been written. A direct awaited call, not an effects reactor: a notification
        // mutates no store, and an at-least-once redelivered post is the volume problem. Awaited
        // because an un-awaited promise in an exiting CLI is dropped. `notify` never throws, so a
        // failing webhook never fails the accept, and the result below carries nothing about it.
        if (item.type === "milestone" && record.status === "done") {
          const envelope = buildNotifyEnvelope("milestone-accepted", { ref: item.ref, outcome: { title: item.title ?? null } }, { config: ctx.workspace.config });
          await notify(ctx.workspace, envelope, { ...(ctx.notifyOptions ?? {}) });
        }
        return threadPropagationWarnings(
          {
            ...record,
            moved: true,
            edges: itemStatusEdges(record.status, item.type),
            // The gate's own answer, reported on the RESULT so `--json` carries the claim the
            // operator reads: an accept that went through the gate names the row that let it, and one
            // that went through the override names the reason it recorded. Absent on every other
            // move, which is exactly the set of moves the gate does not govern.
            ...(gateAdmission?.gate ? { regressionGate: gateAdmission.gate } : {}),
            ...(gateAdmission?.override ? { gateOverride: gateAdmission.override } : {}),
            // 222/03 — present only when a code review was required: the pass that admitted it, or the
            // skip and its recorded reason.
            ...(codeReviewAdmission == null ? {} : { codeReview: codeReviewAdmission }),
            // 229/ADR-004 — present only when the item's plan requires a step the plan gate checks, or a step was
            // skipped: each step's passing run, and the skip with its recorded reason.
            ...(planAdmission == null ? {} : { planGate: planAdmission }),
            // 228/ADR-001 §3 — the ratchet's answer on the move to review: its base, each leg's disposition,
            // and the base and reason a supplied `--base` recorded.
            ...(ratchetAdmission == null ? {} : { ratchet: ratchetAdmission }),
            ...(snapshotDrop?.dropped === true ? { contractSnapshotDropped: snapshotDrop.ref } : {}),
            // 228/ADR-002 — present only on the moves the acceptance gates govern: the tasks a sign-off admitted, and
            // the scoped audit's warnings (an error never reaches here, it refused).
            ...(signOffAdmission == null ? {} : { uatSignOff: signOffAdmission }),
            ...(auditAdmission == null ? {} : { audit: auditAdmission }),
          },
          effects,
        );
      } catch (error) {
        // `--if-applicable` — THE EXPECTED REFUSAL AS DATA (74/00). The phase door already
        // works this way (`startedHere`, commands/continue.mjs: `{ statusMoved: false,
        // statusCode }`, and the act still succeeds); this is the same reading on the write
        // face, taken only when the caller asks for it.
        //
        // ONE CODE, AND NO MORE. `ref-not-found`, `invalid-status`, the no-local-checkout
        // refusal and `record-doc-unusable` all mean "stop and look", and they reach an agent
        // through this same channel — narrowing any of them would put the interesting
        // failures back into the bucket the flag exists to empty. The bare verb is unchanged:
        // a refusal an operator TYPED is worth surfacing loudly.
        if (input.ifApplicable !== true || error?.code !== "status-edge-not-applicable") throw error;
        const actualStatus = Object.hasOwn(error?.detail ?? {}, "status") ? error.detail.status : item.status ?? null;
        return {
          ref: item.ref,
          // The writer re-read the record doc at the transition door. Prefer that observed
          // state over a cache-first resolver row that may be older than the checkout.
          status: actualStatus,
          moved: false,
          code: error.code,
          reason: error.message,
          asked: toStatus,
          edges: itemStatusEdges(actualStatus, item.type),
        };
      }
    }
  },

  cli: {
    route: ["work", "status"],
    spec: {
      usage: "aof work status <ref> [--evidence | --observe <file> --run <verify-id>] [<status> [--if-applicable] [--gate-override \"<reason>\"] [--skip-code-review \"<reason>\"] [--skip-step <step>... --skip-reason \"<why>\"] [--reviewed clean|findings] [--base <commit> [--base-reason \"<why>\"]]] [--json]",
      flags: {
        evidence: { type: "boolean", description: "show the current spec checks and unmet obligations" },
        observe: { type: "string", description: "JSON array of agent checks with id, procedure, observed and pass or fail verdict" },
        run: { type: "string", description: "active verify run recording these observations" },
        ifApplicable: {
          type: "boolean",
          description: "on the move form: report an inapplicable move as data (exit 0) instead of failing",
        },
        // A STRING FLAG, AND THAT IS THE MECHANISM. Declared `string` rather than `boolean`, so
        // `--gate-override` with nothing after it is the face's own `missing-flag-value` refusal
        // before this command runs at all — there is no bare switch spelling of an override.
        gateOverride: {
          type: "string",
          description: "accept a milestone without a green regression gate, recording this reason as its own row",
        },
        // 222/03 — string flags for the same reason: a bare `--skip-code-review` is the face's own
        // `missing-flag-value` refusal, so there is no switch spelling of a skip.
        skipCodeReview: {
          type: "string",
          description: "accept one story that owes a code review without one, writing this reason into its record",
        },
        // 229/ADR-004 §4 — string flags, so a bare one is the face's own `missing-flag-value` refusal.
        skipStep: {
          type: "string",
          repeatable: true,
          description: "repeatable: on the move to done, accept the item without a step its plan requires (never approve); needs --skip-reason",
        },
        skipReason: {
          type: "string",
          description: "why the --skip-step steps are waived; written into the item's record",
        },
        reviewed: {
          type: "string",
          description: "on a story's move to in-review: record a hand-run aof:review's clean close (clean or findings) on its run",
        },
        // 228/ADR-001 §3 — string flags: a bare `--base` is the face's own `missing-flag-value` refusal.
        base: {
          type: "string",
          description: "on a story's move to in-review or done: the commit the contract ratchet measures against (recorded as supplied)",
        },
        baseReason: {
          type: "string",
          description: "why --base replaces the story's pinned contract, which only the owner can approve, at a terminal; written into the story's record",
        },
      },
    },

    // `aof work status <ref> [<status>] [--if-applicable]` — the second positional is the
    // move's target; omitted, the verb reads (and the flag is inert: a read raises no edge
    // refusal to narrow). An unknown word is refused by the lifecycle table with the legal
    // values named, so no vocabulary is duplicated in this adapter.
    argv: (positionals, options = {}) => ({
      ref: positionals[0],
      ...(options.evidence ? { evidence: true } : {}),
      ...(options.observe !== undefined ? { observe: options.observe } : {}),
      ...(options.run !== undefined ? { run: options.run } : {}),
      ...(typeof positionals[1] === "string" && positionals[1] !== "" ? { status: positionals[1] } : {}),
      ...(options.ifApplicable === true ? { ifApplicable: true } : {}),
      // Passed through VERBATIM, whitespace included — the emptiness test is the command's, so
      // `--gate-override "   "` reaches the same refusal a programmatic caller's `""` does rather
      // than being tidied into absence here.
      ...(typeof options.gateOverride === "string" ? { gateOverride: options.gateOverride } : {}),
      // Verbatim too: `--skip-code-review "   "` reaches the command's own no-reason refusal.
      ...(typeof options.skipCodeReview === "string" ? { skipCodeReview: options.skipCodeReview } : {}),
      ...(options.skipStep === undefined ? {} : { skipStep: options.skipStep }),
      ...(typeof options.skipReason === "string" ? { skipReason: options.skipReason } : {}),
      ...(typeof options.reviewed === "string" ? { reviewed: options.reviewed } : {}),
      ...(typeof options.base === "string" ? { base: options.base } : {}),
      ...(typeof options.baseReason === "string" ? { baseReason: options.baseReason } : {}),
    }),

    render: (result) => {
      const edges = result.edges?.length > 0 ? result.edges.join(", ") : "none (terminal)";
      if (result.moved) {
        return renderWithPropagationWarnings(
          `${result.ref} — ${result.from ?? "none"} → ${result.status}. Next legal moves: ${edges}.${result.codeReview?.skipped && result.codeReview.skipped.step !== "code-review" ? ` Code review skipped, reason recorded: ${result.codeReview.skipped.reason}.` : result.codeReview?.pass ? ` Code review: clean pass on run ${result.codeReview.pass}.` : ""}${(result.planGate?.steps ?? []).filter((step) => step.run != null).map((step) => ` ${step.label ?? step.step}: passed on run ${step.run}.`).join("")}${result.planGate?.skipped ? ` Skipped ${result.planGate.skipped.steps.join(", ")}, reason recorded: ${result.planGate.skipped.reason}.` : ""}${result.audit ? ` Scoped audit: 0 errors, ${result.audit.warnings.length} warning(s)${result.audit.warnings.map((finding) => `\n  warn: ${finding.code} — ${finding.message}`).join("")}${result.audit.explained.map((finding) => `\n  explained by evidence-no-register: ${finding.code} — ${finding.message}`).join("")}` : ""}`,
          result,
        );
      }
      // The `--if-applicable` answer — a plain statement of where the item already is. It
      // must never read as a move: the whole point is that an agent (and a hook reading the
      // exit code) can tell "already there" from "it moved" without parsing prose.
      if (result.moved === false) {
        return `${result.ref} — already ${result.status ?? "no status"}; nothing moved (asked for ${result.asked}). Legal moves: ${edges}.`;
      }
      const method = result.delivery ? " · " + [result.delivery, result.deliveryReason].filter(Boolean).join(" — ") : "";
      const evidence = result.specEvidence ? [
        ...result.specEvidence.missing,
        ...(result.specEvidence.checks ?? []).map(check => "[" + check.id + "] " + check.observed + " · " + check.href),
      ].map(message => "\n  " + message).join("") : "";
      return `${result.ref} — ${result.status ?? "no status"}${method}. Legal moves: ${edges}.${evidence}` + evidenceNotice(result);
    },

    // No path in the result (the record carries its ref) — passes through unchanged.
    json: (result) => result,
  },
};

return { CODE_REVIEW_MISSING, GATE_MISSING, GATE_RED, OVERRIDE_REASON_REQUIRED, SKIP_REASON_REQUIRED, SKIP_SCOPE, codeReviewOwed, itemStatusCommand };
}
