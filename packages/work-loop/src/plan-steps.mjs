// An item's steps for the loop (229/ADR-003 §1): the one resolver `decideLoopPhase` and
// `settleStoryCycle` are handed their next step from. The engine imports nothing (53/ADR,
// `work-loop-determinism`), so the shell asks here and hands the answer in as a fact, the way it
// hands in `refine` and `codeReview`.
//
// AN ITEM WITH NO PLAN RUNS ITS DEFAULT PLAN, which for a milestone and a story is exactly today's
// loop, so a stream with no `plan.json` decides byte for byte as it did before 229 (ADR-001 §5).
// For a chore and a spike the default plan is what replaces the `unmapped-item-type` halt.
import path from "node:path";
import { currentRunPhase } from "@aof/contracts/legacy-run-values";
import { DEFAULT_PLAN_STEPS, PLAN_STEP_PHASES, STEP, defaultPlan, executionScopes, inheritedStoryPlan, isSpecMilestone, validatePlan } from "@aof/contracts/work-plan";
import { commandError } from "@aof/contracts/error";
import { codeReviewFor } from "./engine.mjs";

// planSteps({ type, plan, noCodeReview }) → {
//   steps:   the item's ordered step names (the plan's, else its type's default plan);
//   caps:    phase → the step's `budget.attempts`, its per-(ref, step) drive ceiling (§5);
//   planned: whether the plan itself holds `code-review` (§3: the step is the switch);
//   fromPlan: whether a written plan answered, rather than the default;
//   approvals: each `approve` the plan holds, as `{ before, reason }` (229/08);
// }
// `--no-code-review` takes the step out for this run (§3); the accept gate still owes it (ADR-004).
export function planSteps({ type, plan = null, noCodeReview = false } = {}) {
  const written = plan != null && Array.isArray(plan.steps);
  const entries = written ? plan.steps : (DEFAULT_PLAN_STEPS[type] ?? []).map((step) => ({ step }));
  const kept = noCodeReview === true ? entries.filter((entry) => entry.step !== "code-review") : entries;
  const caps = {};
  for (const entry of kept) {
    const phase = PLAN_STEP_PHASES[entry.step];
    if (phase !== undefined && Number.isSafeInteger(entry.budget?.attempts) && entry.budget.attempts > 0) caps[phase] = entry.budget.attempts;
  }
  return Object.freeze({
    ...(isSpecMilestone(type, plan?.assessed?.delivery) ? { direct: true, revision: plan.assessed.revision } : {}),
    steps: Object.freeze(kept.map((entry) => entry.step)),
    caps: Object.freeze(caps),
    planned: written && entries.some((entry) => entry.step === "code-review"),
    fromPlan: written,
    approvals: Object.freeze(kept.filter((entry) => entry.step === "approve").map((entry) => Object.freeze({ before: entry.before ?? "verify", reason: entry.reason ?? null, ...(isSpecMilestone(type, plan?.assessed?.delivery) ? { direct: true } : {}) }))),
  });
}

// ===================== 229/08 — THE STEPS THE LOOP RUNS AROUND A DRIVE (229/ADR-003 §2) =====================
//
// The security-review step is code review's mechanism with one lens: it rides the `review` phase, and its runs are
// told apart by `lens: "security"` on their brief (the pass) and on their verdict (the accept gate's read).
// Code review runs first and security review second, in the vocabulary's order, and each owes a pass on the
// story's CURRENT change, so a fix either one prompted is judged again by both (229/08 Q4, Q5).
export const SECURITY_LENS = "security";
// The plan steps the loop names, from the vocabulary's one home (FF-22901): never spelled here.
export const PLAN_STEP_NAMES = Object.freeze({ build: STEP.build, securityReview: STEP.securityReview, benchmark: STEP.benchmark, approve: STEP.approve, codeReview: STEP.codeReview });
export const CODE_LENS = "code";

// reviewLenses({ codeReview, steps }) → the lenses owed on a built story, in order: `code` when code review
// is on for it (the engine's `codeReviewFor` answers that), `security` when its plan holds the step.
export function reviewLenses({ codeReview = false, steps } = {}) {
  return [
    ...(codeReview === true ? [CODE_LENS] : []),
    ...(Array.isArray(steps) && steps.includes(STEP.securityReview) ? [SECURITY_LENS] : []),
  ];
}

// A direct milestone owns its build-level reviews. An ACD parent delegates them to its stories.
export function buildLenses(type, plan, declaration) {
  if (type !== "story" && !plan?.direct) return [];
  return reviewLenses({ codeReview: codeReviewFor(declaration, { type, ...plan }), steps: plan?.steps });
}

// Only assessment can write a changed plan. Never continue a session under the old obligations.
export async function checkDirectPlan(ref, plan, invokeRegistered, ctx) {
  if (!plan?.direct) return;
  const answer = await invokeRegistered("work:assess", { ref, dryRun: true }, ctx);
  const current = answer.plan;
  const assessed = current?.assessed;
  if (answer.current === false || !plan.revision || !isSpecMilestone(current?.type, assessed?.delivery) || assessed.revision !== plan.revision
      || JSON.stringify(current.steps.map(entry => entry.step)) !== JSON.stringify(plan.steps)) {
    if (answer.current === false) await invokeRegistered("work:assess", { ref }, ctx);
    throw commandError(`The plan for ${ref} changed. Review the reassessment and restart ${ref} before continuing.`, "plan-changed", 409);
  }
}

const lensOf = (run) => (run?.brief?.codeReview?.lens ?? run?.brief?.reviewResult?.lens) === SECURITY_LENS ? SECURITY_LENS : CODE_LENS;

// The runs one lens's owed decision reads: every run but the OTHER lens's review runs, so each lens counts
// its own passes against the same builds.
export function lensRuns(runs, lens = CODE_LENS) {
  return (Array.isArray(runs) ? runs : []).filter((run) => run?.brief?.loop?.phase !== "review" || lensOf(run) === lens);
}

// The plan step a drive phase IS, for the steps a plan places before it.
const STEP_OF_PHASE = Object.freeze(Object.fromEntries(Object.entries(PLAN_STEP_PHASES).map(([step, phase]) => [phase, step])));

// itemStepsBefore(plan, phase) → `{ step, benchmark, benchmarkApprovals, approvals }`: what the item's plan
// (`planSteps`' answer) holds that must settle before a drive of `phase` on the item, in order — before
// `verify`, each approval of the benchmark, then the benchmark; then each approval that stands before this
// step. Null when nothing stands there, so a plan without the new steps drives exactly as before.
export function itemStepsBefore(plan, phase) {
  const step = STEP_OF_PHASE[phase];
  if (plan == null || step == null) return null;
  const before = (name) => (plan.approvals ?? []).filter((approval) => approval.before === name);
  const benchmark = step === "verify" && plan.steps.includes(STEP.benchmark);
  const benchmarkApprovals = benchmark ? before(STEP.benchmark) : [];
  const approvals = before(step);
  return benchmark || approvals.length > 0 ? { step, benchmark, benchmarkApprovals, approvals } : null;
}

// benchmarkRefusal(benchmark) → `{ code, message }` when a plan that runs a benchmark cannot, else null.
// The argument is `benchmarkFromConfig`'s answer (`@aof/contracts/loop-bounds`); the loop throws it before
// any session starts, which is how a project discovers the key (229/08 Q1).
export function benchmarkRefusal(benchmark) {
  if (benchmark?.configured !== true) {
    return { code: "benchmark-unconfigured", message: `A plan in this loop's scope holds "${STEP.benchmark}", and this project sets no work.benchmark. Set it in .aof/aof.config.json to { "command": "<program>", "args": [...], "timeLimitMs": <ms> }; the benchmark passes when the command exits 0.` };
  }
  if (benchmark.invalid != null) return { code: "benchmark-invalid", message: `A plan in this loop's scope holds "${STEP.benchmark}", and ${benchmark.invalid}.` };
  return null;
}

// The approval's question, spelled once: the loop's ask and the operator's listing both carry it.
export const approvalQuestion = (step, ref, reason) => `Approve ${step} for ${ref}?${reason == null ? "" : `\n\nThe plan's reason: ${reason}`}`;
export const APPROVAL_CHOICES = Object.freeze(["Approve", "Reject"]);

// An answer to an approval: `approve`, `reject`, or null for anything else (the ask is put again).
export function approvalAnswer(text) {
  const word = typeof text === "string" ? text.trim().toLowerCase() : "";
  return word === "approve" ? "approve" : word === "reject" ? "reject" : null;
}

// THE SHELL'S PLAN FACTS, kept here so the loop shell gains only their calls (its size is bounded,
// 129/04). `readPlan` is the plan store's reader, which core injects (ADR-001 §6); with none, every item
// runs its default plan and nothing below changes a decision.
export function createPlanFacts({ readPlan = null } = {}) {
  // The item's written plan, or null. A plan that is not a valid plan is `aof work controls check`'s to
  // name; the loop runs the default plan rather than half of a broken one. A plan that cannot be READ
  // (anything but a missing file, which the store answers as none) is not quietly the default: it throws.
  async function writtenPlan(itemDir) {
    if (readPlan == null || typeof itemDir !== "string") return null;
    const read = await readPlan(itemDir);
    return read?.plan != null && validatePlan(read.plan).length === 0 ? read.plan : null;
  }

  // A story with no plan runs the story steps its milestone's plan requires, as the accept gate
  // checks them (`inheritedStoryPlan`), so a milestone's security review reaches its stories.
  async function storyPlan(storyDir, ref) {
    const stories = path.dirname(storyDir);
    if (path.basename(stories) !== "stories") return null;
    return inheritedStoryPlan(await writtenPlan(path.dirname(stories)), { item: ref });
  }

  // The offered item's steps, handed to the engine as a fact — only when it has a written plan, inherits its
  // milestone's story steps, or is a chore or a spike (whose default plan replaces the `unmapped-item-type`
  // halt), so an item with no plan and nothing to inherit decides exactly as before. A chore's or spike's `built` is a done build run on record.
  async function forItem(next, { projectRoot, runStatus }) {
    if (!["milestone", "story", "chore", "spike"].includes(next.type)) return {};
    const itemDir = typeof next.path === "string" ? path.resolve(projectRoot, next.path) : null;
    let plan = await writtenPlan(itemDir);
    if (plan == null && next.type === "story" && itemDir != null) plan = await storyPlan(itemDir, next.ref);
    const direct = isSpecMilestone(next.type, next.delivery);
    if (next.delivery && plan && direct !== isSpecMilestone(plan.type, plan.assessed?.delivery)) {
      throw commandError(`Reassess ${next.ref} before running its changed delivery method.`, "plan-changed", 409);
    }
    // The preview can precede the first write. Dispatch also checks the revision with assessment.
    if (direct && !plan) plan = defaultPlan({ item: next.ref, type: next.type, delivery: next.delivery });
    const scopes = executionScopes(next.type, plan?.assessed?.delivery);
    const own = scopes.includes("story") && scopes.includes("item");
    if (plan == null && !own) return {};
    const facts = { plan: planSteps({ type: next.type, plan }) };
    if (own && !facts.plan.direct) {
      const status = await runStatus(next.ref).catch(() => null);
      facts.built = (status?.runs ?? []).some((run) => run?.state === "done" && currentRunPhase(run?.brief?.loop?.phase) === "build");
    }
    return facts;
  }

  // The plan facts as engine inputs: absent unless `forItem` found some.
  const engineInputs = (facts) => ({
    ...(facts?.plan?.direct ? { direct: true } : {}),
    ...(facts?.plan !== undefined ? { steps: [...facts.plan.steps], caps: { ...facts.plan.caps } } : {}),
    ...(facts?.built !== undefined ? { built: facts.built } : {}),
  });

  // What the in-scope plans ask of the whole run (ADR-003 §3-§4), settled before any session: code review
  // is on when a plan holds the step, and each step's own model, effort and runtime ride as phase choices.
  // The first plan in stream order that gives a step a choice wins that step WHOLE, so two plans never
  // blend into a pairing neither holds. `--no-code-review` takes the step out, choices and all (§3).
  async function forRun(items, input) {
    const off = input?.noCodeReview === true;
    const written = [];
    for (const item of items ?? []) {
      const plan = await writtenPlan(item?.dir);
      if (plan != null) written.push(plan);
    }
    const chosen = new Map();
    for (const plan of written) {
      for (const step of plan.steps) {
        if (chosen.has(step.step) || (off && step.step === "code-review")) continue;
        if (step.model !== undefined || step.effort !== undefined || step.runtime !== undefined) chosen.set(step.step, { ...step, item: plan.item });
      }
    }
    // 229/08 — whether a plan in scope runs a benchmark, so a project without `work.benchmark` is refused
    // before any session starts.
    const decisionStep = written.flatMap(plan => plan.steps).find(step => step.step === STEP.decisionReview && step.required);
    const benchmark = written.some((plan) => plan.steps.some((step) => step.step === STEP.benchmark));
    const securityReview = written.some(plan => planSteps({ plan }).steps.includes(STEP.securityReview));
    return { codeReview: !off && written.some((plan) => planSteps({ plan }).planned), steps: [...chosen.values()], benchmark,
      ...(written.some(plan => isSpecMilestone(plan.type, plan.assessed?.delivery)) ? { direct: true } : {}),
      ...(decisionStep ? { decisionStep } : {}),
      ...(securityReview ? { securityReview } : {}) };
  }

  return Object.freeze({ forItem, engineInputs, forRun });
}

// Use the declaration for narration, preview and refine's handoff.
export function decisionReviewLine(review) {
  if (!review) return "Decision review off. Enable with --model decision-review=MODEL.";
  const state = review.state === "deferred" ? "enabled, deferred until decisions exist" : review.state;
  const next = review.suppressed ? "Automatic launch suppressed. Start without --no-decision-review to run the review."
    : review.owed ? "Complete decision review before contracts." : review.state === "deferred" ? "Check again at Decide." : "Current evidence covers this revision.";
  return `Decision review ${state} for ${review.owner} (${review.reason}). ${review.runtime} ${review.model ?? "default"} at ${review.effort}${review.unproven ? " (pending validation)" : ""}. ${review.remaining} of ${review.attempts} attempts left. ${next}`;
}
