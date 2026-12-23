import path from "node:path";
import { commandError } from "@aof/contracts/error";
import { currentRunPhase } from "@aof/contracts/legacy-run-values";
import { PLAN_STEPS, PLAN_STEP_SCOPES, RANGE_ANSWERS, STEP, executionScopes, inheritedStoryPlan, requiredSteps, validatePlan } from "@aof/contracts/work-plan";
import { listRangePlans, readPlan, readRangeRecord } from "./plan-store.mjs";
import { isLiveStreamRow } from "./discovery.mjs";
import { readWorkItemView } from "./store/work-item-store.mjs";
import { appendRecordLine } from "./records.mjs";

// THE PLAN GATE (229/ADR-004) — an item's move to `done` is refused until each step its plan requires
// has a passing record, whichever door built it. The status verb calls `admitThroughPlan` on that move,
// after its own gates and before the write, and gains nothing else: the evidence rules below live here
// and nowhere else (FF-22904).
//
// A story checks the steps that run on each story, and a milestone the steps that run on the item: a
// milestone does not re-check its stories' steps, because each story already had to be `done` (§3). A type
// with no stories (a chore, a spike, a uat session) is its own story, so it checks both.
// `code-review` is owed through 222's gate in the verb, with the plan as a third source of "owed"
// (`planCodeReview`), so it is never checked twice. `refine`, `build` and `verify` are not checked at
// all: verify is the move itself, and a move to done already implies the other two.
//
// The plan is read from the working tree, as every other gate in the verb reads (229/03 Q3). An item
// with no plan runs its type's default plan, which requires none of the steps checked here, so it is
// accepted exactly as before (E4).

export const PLAN_STEP_MISSING = "plan-step-missing";
export const STEP_SKIP_REASON_REQUIRED = "step-skip-reason-required";
export const STEP_SKIP_REASON_WITHOUT_STEP = "step-skip-reason-without-step";
export const STEP_SKIP_MISPLACED = "step-skip-misplaced";
export const STEP_NOT_SKIPPABLE = "step-not-skippable";
export const STEP_SKIP_UNKNOWN = "plan-step-unknown";
export const STEP_SKIP_NOT_REQUIRED = "step-skip-not-required";
const PLAN_UNREADABLE = "plan-unreadable";
const SKIP_HEADING = "## Plan steps skipped";

// A step's run is the loop's (its declaration names the phase) or an operator verb's (its own brief does).
const phaseOf = (run) => currentRunPhase(run?.brief?.loop?.phase ?? run?.brief?.phase) ?? null;
const byRunId = (left, right) => (left.runId < right.runId ? -1 : left.runId > right.runId ? 1 : 0);
const verdictOf = (run) => (run?.brief?.reviewResult?.status === "complete" ? run.brief.reviewResult : null);
// An approve run's answer is the newest answered ask on it (229/ADR-003 §2: the approval is a loop ask).
const answerOf = (run) => [...(Array.isArray(run?.asks) ? run.asks : [])].reverse().find((ask) => ask?.answeredAt != null && typeof ask.answer === "string")?.answer ?? null;
const approves = (run) => answerOf(run)?.trim().toLowerCase() === "approve";
const approvedStep = (run) => run?.brief?.approve?.before ?? "verify";

// THE EVIDENCE TABLE (ADR-004 §2): for each step this gate checks, which runs are that step's runs, and
// which of them is the passing record. Each answers `{ run }` for a pass, or `{ found }` naming what the
// runs hold instead.
//   - security-review: the newest complete verdict bound to the story's current change (its newest build
//     run, as 222's gate reads it) holds no Blocker. Its run is the loop's security-review phase, or any
//     review result carrying `lens: "security"` (ADR-003 §2).
//   - benchmark: the newest benchmark run that recorded a result recorded `pass`.
//   - approve: the newest approve run standing before the same step was answered Approve.
const EVIDENCE = Object.freeze({
  [STEP.securityReview]: Object.freeze({
    isRun: (run) => phaseOf(run) === STEP.securityReview || run?.brief?.reviewResult?.lens === "security",
    judge(runs, { build }) {
      const verdicts = runs.filter((run) => verdictOf(run) != null);
      const current = verdicts.filter((run) => (verdictOf(run).buildRunId ?? null) === build).at(-1) ?? null;
      if (current != null && verdictOf(current).verdict !== "blockers") return { run: current.runId };
      if (current != null) return { found: `its newest security review of the current change (run ${current.runId}) holds a Blocker` };
      if (verdicts.length > 0) return { found: `its security review (run ${verdicts.at(-1).runId}) was for an earlier change, and its current change (build run ${build ?? "none"}) has none` };
      if (runs.length > 0) return { found: `its security-review run ${runs.at(-1).runId} recorded no verdict` };
      return { found: "no security-review run is recorded for it" };
    },
  }),
  [STEP.benchmark]: Object.freeze({
    isRun: (run) => phaseOf(run) === STEP.benchmark || run?.brief?.benchmark != null,
    judge(runs) {
      const latest = runs.filter((run) => typeof run.brief?.benchmark?.result === "string").at(-1) ?? null;
      if (latest?.brief.benchmark.result === "pass") return { run: latest.runId };
      if (latest != null) return { found: `its newest benchmark (run ${latest.runId}) recorded ${latest.brief.benchmark.result}` };
      return { found: "no benchmark run with a result is recorded for it" };
    },
  }),
  approve: Object.freeze({
    isRun: (run) => phaseOf(run) === "approve",
    judge(runs, { step }) {
      const before = step.before ?? "verify";
      const latest = runs.filter((run) => approvedStep(run) === before && answerOf(run) != null).at(-1) ?? null;
      if (latest != null && approves(latest)) return { run: latest.runId };
      if (latest != null) return { found: `its approval of ${before} (run ${latest.runId}) was answered ${answerOf(latest)}` };
      return { found: `no answered approval of ${before} is recorded for it` };
    },
  }),
});

// The verb that produces each step's record, runnable by hand: the loop runs these same verbs, so a step
// never needs a loop (2026-12-21). A security review reviews one story's change; an approval is the human's.
const STEP_VERBS = Object.freeze({
  [STEP.securityReview]: (ref) => `\`aof work drive review ${ref} --lens security\``,
  [STEP.benchmark]: (ref) => `\`aof work benchmark ${ref}\``,
  approve: (ref, step) => `\`aof work approve ${ref}${(step.before ?? "verify") === "verify" ? "" : ` --before ${step.before}`}\``,
});

const NEVER_SKIPPED = Object.freeze({
  [STEP.decisionReview]: "only a reasoned operator exception on the current decision revision can waive review",
  approve: "an approval's record is the human's: record it with `aof work approve`",
  refine: "a move to done already implies it",
  build: "a move to done already implies it",
  verify: "it is the move to done itself",
});

// A plan step's successful run is distinct from the work item's lifecycle.
export const completedStepRun = run => run?.state === "done";

// A run of a step this gate checks. Such a run is neither a build nor a code review, so 222's gate asks
// here before it counts a run as either.
export const isPlanStepRun = (run) => Object.values(EVIDENCE).some((rule) => rule.isRun(run));

// Whether a milestone's plan was assessed against its delivery contract as it stands. Acceptance and the
// regression gate both ask here, so a gate never spends a launch on a plan acceptance would send back.
export async function deliveryPlanIsCurrent(item, plan, { config, readRuns }) {
  const { planDelivery } = await import("./delivery-transition.mjs");
  const expected = await planDelivery(item, plan, { config, readRuns, accepting: true });
  if (!expected) return true;
  const held = plan?.assessed;
  return held?.delivery === expected.record.delivery && held.revision === expected.record.revision;
}

// The scopes whose steps an item's acceptance checks (ADR-004 §3): a story's own, a milestone's item steps,
// and both for a type that has no stories to run the story steps on.
// Reassessment never turns the old direct run into evidence for new stories.
export async function checkDeliveryPlan(item, plan, workspace, readRuns) {
  if (!await deliveryPlanIsCurrent(item, plan, { config: workspace.config, readRuns })) {
    throw commandError("Reassess " + item.ref + " against the current delivery contract before acceptance.", "delivery-conflict", 409);
  }
  if (plan?.assessed?.delivery === "acceptance-criteria") {
    const view = await readWorkItemView(workspace);
    const stories = view.items.filter(row => row.type === "story" && row.parent === item.ref && isLiveStreamRow(row));
    const statuses = await Promise.all(stories.map(row => view.frontmatter(row)));
    if (!stories.length || statuses.some(meta => meta?.status !== "done")) {
      throw commandError("Refine and accept the stories of " + item.ref + " before accepting the milestone.", PLAN_STEP_MISSING, 409);
    }
  }
}

const scopesOf = (item, plan) => executionScopes(item.type, plan?.assessed?.delivery);
// A step as the operator reads it: an approval names the step it stands before.
const stepLabel = (step) => (step.step === "approve" ? `approve (before ${step.before ?? "verify"})` : step.step);

// The item's plan, `{ path, plan }`, or null when it has none. A plan file that is not a plan — not JSON,
// or a shape `validatePlan` calls malformed — is refused rather than read as none: a hand-broken plan must
// not accept what its steps would refuse.
export async function readItemPlan(item) {
  if (typeof item?.dir !== "string") return null;
  const read = await readPlan(item.dir);
  if (read == null) return item.type === "story" ? await readInheritedPlan(item) : null;
  if (read.plan == null || validatePlan(read.plan).some((finding) => finding.code === "plan-malformed")) {
    const error = commandError(
      `Acceptance refused for ${item.ref}: its plan at ${read.path} cannot be read as a plan. \`aof work controls check\` names what is wrong with it; fix it, or write it again with \`aof work assess ${item.ref}\`.`,
      PLAN_UNREADABLE,
      409,
    );
    error.detail = { ref: item.ref, plan: read.path };
    throw error;
  }
  return read;
}

// A story with no plan of its own is accepted against the story steps its milestone's plan requires
// (`inheritedStoryPlan`); `path` names the milestone's plan, the file that asks for them.
async function readInheritedPlan(story) {
  const stories = path.dirname(story.dir);
  if (path.basename(stories) !== "stories") return null;
  const parent = await readPlan(path.dirname(stories));
  if (parent?.plan == null || validatePlan(parent.plan).length > 0) return null;
  const plan = inheritedStoryPlan(parent.plan, { item: story.ref });
  return plan == null ? null : { path: parent.path, plan, inherited: parent.plan.item };
}

// The plan's `code-review` requirement, `{ reason }`, or null: the third source of an owed code review
// beside settings and the building run (ADR-004 §2). 222's gate owns what satisfies it.
export function planCodeReview(plan) {
  if (!requiredSteps(plan).includes("code-review")) return null;
  return { reason: plan.steps.find((step) => step.step === "code-review" && step.required === true)?.reason ?? null };
}

const skipList = (value) => (Array.isArray(value) ? value : value === undefined ? [] : [value]).map((name) => (typeof name === "string" ? name.trim() : ""));

function skipRefusal(item, code, message, detail = {}) {
  const error = commandError(message, code, 400);
  error.detail = { ref: item.ref, ...detail };
  throw error;
}

// checkStepSkip(item, { toStatus, plan, input }) -> `{ steps, reason }`, or null when no skip was asked.
// `--skip-step` waives a step the item's own plan requires, on its move to done, with a reason the verb
// writes into its record (ADR-004 §4). Checked before anything is written, so a refused skip accepts nothing.
export function checkStepSkip(item, { toStatus, plan, input }) {
  const steps = [...new Set(skipList(input.skipStep))];
  const reason = typeof input.skipReason === "string" ? input.skipReason.trim() : "";
  if (steps.length === 0) {
    if (Object.hasOwn(input, "skipReason")) {
      skipRefusal(item, STEP_SKIP_REASON_WITHOUT_STEP, `--skip-reason explains a --skip-step, and ${item.ref} was given no step to skip. Name it with --skip-step <step>.`);
    }
    return null;
  }
  if (toStatus !== "done") {
    skipRefusal(item, STEP_SKIP_MISPLACED, `--skip-step waives a step at acceptance; it applies to the move to done, and ${item.ref} was asked to move to ${toStatus}.`, { asked: toStatus });
  }
  const required = requiredSteps(plan);
  for (const step of steps) {
    if (!PLAN_STEPS.includes(step)) {
      skipRefusal(item, STEP_SKIP_UNKNOWN, `--skip-step "${step}" is not a step: a plan's steps are ${PLAN_STEPS.join(", ")}.`, { step });
    }
    if (Object.hasOwn(NEVER_SKIPPED, step)) {
      skipRefusal(item, STEP_NOT_SKIPPABLE, `--skip-step ${step} is refused on ${item.ref}: ${step} is never skipped, because ${NEVER_SKIPPED[step]}.`, { step });
    }
    if (!scopesOf(item, plan).includes(PLAN_STEP_SCOPES[step])) {
      const where = PLAN_STEP_SCOPES[step] === "story" ? "on each story, so skip it on the story" : "on the item, not on one of its stories, so skip it on the item";
      skipRefusal(item, STEP_SKIP_MISPLACED, `--skip-step ${step} is refused on ${item.ref}: ${step} runs ${where}.`, { step, scope: PLAN_STEP_SCOPES[step] });
    }
    if (!required.includes(step)) {
      skipRefusal(item, STEP_SKIP_NOT_REQUIRED, `--skip-step ${step} is refused on ${item.ref}: ${plan == null ? "it has no plan" : "its plan does not require it"}, so there is nothing to skip.`, { step });
    }
  }
  if (reason === "") {
    skipRefusal(item, STEP_SKIP_REASON_REQUIRED, `--skip-step ${steps.join(", ")} requires --skip-reason "<why>", and ${item.ref} was given none. The reason is written into its record; a skip without one is refused, and nothing is accepted.`, { steps });
  }
  return { steps, reason };
}

// THE JOINT GATE (ADR-004 §5, 229/04 Q2): a member of a range whose plan holds a `gate` node over it is not
// accepted until the operator's Approve of that gate is recorded on the range (`execution/<range>/record.json`,
// which the range's run writes). `rangeGates(item, plan, workDir)` -> the gates over the item, each with its
// recorded answer, or [] for an item in no range.
// Every range plan is read, not only the one the member's own plan names: re-assessing the member in a second range
// moves that name, and must not release it from the first range's gate.
export async function rangeGates(item, plan, workDir) {
  if (plan?.plan == null || typeof workDir !== "string") return [];
  const gates = [];
  for (const { range, plan: rangePlan } of await listRangePlans(workDir)) {
    const over = (rangePlan.nodes ?? []).filter((node) => node.kind === "gate" && Array.isArray(node.members) && node.members.includes(item.ref));
    if (over.length === 0) continue;
    const record = await readRangeRecord({ workDir, range });
    for (const node of over) gates.push({ range, id: node.id, members: node.members, reason: node.reason ?? null, answer: record?.gates?.[node.id]?.answer ?? null });
  }
  return gates;
}

// admitThroughPlan(item, { plan, runs, build, skip, projectRoot, gates }) -> the admission, or null when the item's
// plan requires none of the steps this gate checks. `plan` is `readItemPlan`'s answer, `build` the story's
// current build run id as 222's gate reads it, and `skip` `checkStepSkip`'s answer. Refuses `plan-step-missing`
// naming every step with no passing record that was not skipped.
export function admitThroughPlan(item, { decision = null, plan = null, runs = [], build = null, skip = null, projectRoot = null, gates = [] } = {}) {
  if (plan?.plan == null) return null;
  if (requiredSteps(plan.plan).includes(STEP.decisionReview) && (!decision || decision.subject.owed)) {
    throw commandError(decision?.message ?? "Review outstanding. Run aof work drive decision-review " + item.ref.split("/")[0],
      "decision-review-missing", 409);
  }
  // A joint gate is the human's approval of the set: it is never skipped, and nothing else stands in for it.
  const unapproved = gates.filter((gate) => gate.answer !== RANGE_ANSWERS.approve);
  if (unapproved.length > 0) {
    const named = unapproved.map((gate) => `the joint gate over ${gate.members.join(" and ")} in range ${gate.range} (${gate.answer == null ? "unanswered" : `answered ${gate.answer}`})`).join("; ");
    const error = commandError(
      `Acceptance refused for ${item.ref}: its plan requires ${named}. Approve the set with \`aof work answer ${unapproved[0].members[0]} "Approve"\`, then run \`aof work start ${unapproved[0].range}\`.`,
      PLAN_STEP_MISSING,
      409,
    );
    error.detail = { ref: item.ref, missing: unapproved.map((gate) => ({ step: "joint-gate", range: gate.range, id: gate.id, members: gate.members, found: gate.answer == null ? "unanswered" : `answered ${gate.answer}` })) };
    throw error;
  }
  if (plan.plan.assessed?.delivery === "spec") {
    const run = runs.find(entry => entry.runId === build);
    if (!completedStepRun(run) || !plan.plan.assessed.revision || run.brief?.deliveryRevision !== plan.plan.assessed.revision) {
      throw commandError("Build " + item.ref + " against its current spec before acceptance.", PLAN_STEP_MISSING, 409);
    }
  }
  const scopes = scopesOf(item, plan.plan);
  const names = [...new Set(requiredSteps(plan.plan))].filter((name) => Object.hasOwn(EVIDENCE, name) && scopes.includes(PLAN_STEP_SCOPES[name]));
  const steps = names.flatMap((name) => plan.plan.steps.filter((step) => step.step === name && step.required === true));
  if (steps.length === 0 && skip == null) return null;
  const ordered = [...(Array.isArray(runs) ? runs : [])].filter((run) => typeof run?.runId === "string").sort(byRunId);
  const answers = steps.map((step) => {
    const rule = EVIDENCE[step.step];
    return { step: step.step, ...(step.before === undefined ? {} : { before: step.before }), reason: step.reason ?? null, ...rule.judge(ordered.filter(rule.isRun), { build, step }) };
  });
  const skipped = skip?.steps ?? [];
  const missing = answers.filter((answer) => answer.run == null && !skipped.includes(answer.step));
  if (missing.length > 0) {
    const named = missing.map((answer) => `${stepLabel(answer)}${answer.reason == null ? "" : ` (${answer.reason})`}: ${answer.found}`).join("; ");
    const skippable = missing.filter((answer) => !Object.hasOwn(NEVER_SKIPPED, answer.step)).map((answer) => answer.step);
    const verbs = [...new Set(missing.map((answer) => STEP_VERBS[answer.step](item.ref, answer)))];
    const error = commandError(
      `Acceptance refused for ${item.ref}: its plan requires ${missing.map(stepLabel).join(", ")}, with no passing record — ${named}. Run ${verbs.join(", then ")}${skippable.length > 0 ? `, or accept it with ${skippable.map((step) => `--skip-step ${step}`).join(" ")} --skip-reason "<why>"` : ""}.`,
      PLAN_STEP_MISSING,
      409,
    );
    error.detail = { ref: item.ref, missing, run: verbs };
    throw error;
  }
  const where = projectRoot == null ? plan.path : path.relative(path.resolve(projectRoot), plan.path).split(path.sep).join("/");
  return { plan: where, steps: answers.map(({ found, ...answer }) => (answer.run == null ? { ...answer, label: stepLabel(answer), skipped: true } : { ...answer, label: stepLabel(answer) })) };
}

// The skipped steps that were really waived: each one the gate found with no passing record, and `code-review`
// when 222's gate found it owed. A skip of a step that passed waives nothing, and is not recorded as a waiver.
export function waivedSteps(skip, { planAdmission = null, codeReviewOwed = false } = {}) {
  const missing = new Set((planAdmission?.steps ?? []).filter((step) => step.skipped === true).map((step) => step.step));
  return (skip?.steps ?? []).filter((step) => (step === "code-review" ? codeReviewOwed : missing.has(step)));
}

// The skip's reason, written into the item's own record doc under its own heading — only on an accept, once
// every refusal before the move is behind the verb, so a refused move leaves no line (the 222/03 shape).
export async function recordStepSkip(item, { steps, reason }, now) {
  const day = (typeof now === "string" && now.length >= 10 ? now : new Date().toISOString()).slice(0, 10);
  await appendRecordLine(item, SKIP_HEADING, `- ${day} · ${steps.join(", ")} · ${reason.replace(/\s+/gu, " ")}`);
  return { steps, reason, day };
}
