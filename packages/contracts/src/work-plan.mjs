// An item's plan (229/ADR-001): which steps it runs, in which order, and why each one beyond the
// default is there. THE ONE HOME of the step vocabulary, its canonical order, the scope each step
// runs at, the default plan by type, `validatePlan` and `requiredSteps` (FF-22901). A pure leaf for
// the reason `loop-bounds.mjs` is one: the loop and the work package both read the plan, and neither
// may import the other.

export const PLAN_SCHEMA = 1;
export const PLAN_FILE = "plan.json";
export const PLAN_DIR = "execution";

// The closed vocabulary, in its canonical order (ADR-001 §3). `approve` is the one step placed by
// its `before` rather than by this order: it sits immediately before the step it names, or before
// `verify` when it names none.
export const PLAN_STEPS = Object.freeze([
  "refine",
  "decision-review",
  "build",
  "code-review",
  "security-review",
  "benchmark",
  "approve",
  "verify",
]);

// THE RANGE'S RECORD (229/ADR-005 §4): what a range's run settled, beside its plan in `execution/<range>/`.
// Its runner writes it and the accept gate reads its approvals, so the file's name and the answers it holds
// are spelled here, once, for both packages.
export const RANGE_RECORD_FILE = "record.json";
export const RANGE_ANSWERS = Object.freeze({ go: "go", noGo: "no-go", approve: "approve", reject: "reject" });

// Each step by name, for a module that needs one step rather than the list (229/03: the accept gate's
// evidence table), so no other module spells a plan-only step (FF-22901).
export const STEP = Object.freeze(Object.fromEntries(PLAN_STEPS.map((name) => [name.replace(/-([a-z])/gu, (_, letter) => letter.toUpperCase()), name])));

// The scope each step runs at is the vocabulary's, never the plan's (ADR-001 §4).
export const PLAN_STEP_SCOPES = Object.freeze({
  refine: "item",
  "decision-review": "item",
  build: "story",
  "code-review": "story",
  "security-review": "story",
  benchmark: "item",
  approve: "item",
  verify: "story-then-item",
});

export const PLAN_STAGES = Object.freeze(["intake", "refined"]);
// The stage a first assessment records. The word is spelled here alone: elsewhere it names the backlog config key
// (`work.intake`), whose readers FF-12704 bounds, so every other module names this stage by this constant.
export const INITIAL_PLAN_STAGE = PLAN_STAGES[0];
export const PLAN_SOURCES = Object.freeze(["default", "signal", "model"]);

// The default plan by type (ADR-001 §5): what `aof work loop` runs today, plus the two types it
// halts on. Code review is not here: it joins through the signal table (ADR-002 §2).
export const DEFAULT_PLAN_STEPS = Object.freeze({
  milestone: Object.freeze(["refine", "build", "verify"]),
  story: Object.freeze(["refine", "build", "verify"]),
  spike: Object.freeze(["build", "verify"]),
  chore: Object.freeze(["build", "verify"]),
  uat: Object.freeze(["verify"]),
});

// The loop phase each step drives (ADR-003 §2), read by the loop for a step's ceiling and by
// `runtime-selection.mjs` for a step's session. `build` is the phase of the same name (229/06). The steps 229/08 adds are not phases of their own: `security-review` runs on the
// review phase's session with the security lens, and `benchmark` and `approve` start no session at all.
export const PLAN_STEP_PHASES = Object.freeze({ refine: "refine", build: "build", "code-review": "review", verify: "verify" });

// Judgement is needed for a milestone or a story and for no other type (ADR-002 §3).
export const JUDGEMENT_TYPES = Object.freeze(["milestone", "story"]);

// Code review runs on each story, so it belongs to a type that has stories or is one.
export const CODE_REVIEW_TYPES = Object.freeze(["milestone", "story"]);

// The signal table (ADR-002 §2): the step each mechanical signal adds. The assessment reads the
// signals; which step a signal names is the vocabulary's, so it is written here and nowhere else.
export const PLAN_SIGNAL_STEPS = Object.freeze({
  decisionReview: "decision-review",
  codeReview: "code-review",
  securityDocument: "security-review",
  tags: Object.freeze({ "@security": "security-review", "@benchmark": "benchmark" }),
});

// The plan's findings (ADR-001 vocabulary and order, ADR-008's three control rules). Each is an error.
export const PLAN_FINDING_CODES = Object.freeze([
  "plan-unreadable",
  "plan-malformed",
  "plan-step-unknown",
  "plan-step-duplicate",
  "plan-step-out-of-order",
  "plan-step-unexplained",
  "plan-step-unbudgeted",
  "plan-producer-unverified",
  "plan-irreversible-unapproved",
  // The judgement half's own refusals (229/ADR-002 §4): an additions file that is not one, and an
  // addition that would remove or weaken what the plan already holds. A model only adds.
  "plan-additions-unreadable",
  "plan-weakened",
  // A range plan's nodes (229/ADR-005 §3, 229/04): a kind outside the four, an id used twice, an
  // `after` naming no node, a cycle among the nodes, and a node that waits with no reason to.
  "plan-node-kind-unknown",
  "plan-node-duplicate",
  "plan-node-after-unknown",
  "plan-node-cycle",
  "plan-node-unexplained",
]);

// A range plan (229/ADR-005 §3): `type: "range"`, a `members` list and `nodes` in place of `steps`. The
// four node kinds are the whole vocabulary, and a node's `source` says who drew it: the assessment
// from `depends` and graph impact, the operator by a flag, or a model by an addition (229/04).
export const RANGE_PLAN_TYPE = "range";
export const RANGE_NODE_KINDS = Object.freeze(["item", "decision", "join", "gate"]);
export const RANGE_NODE_SOURCES = Object.freeze(["assessment", "operator", "model"]);
const RANGE_NODE_KEYS = Object.freeze(["id", "kind", "ref", "members", "after", "source", "reason"]);

// A range plan holds nodes. One typed "range" that still lists `steps` and no nodes is the item plan's own
// shape under another type, and it is judged as that, as it was before range plans had nodes.
export const isRangePlan = (plan) => plan != null && typeof plan === "object" && plan.type === RANGE_PLAN_TYPE && !Array.isArray(plan.steps);

// A producing step and the later steps that independently verify it (ADR-008 §1).
const VERIFIERS = Object.freeze({
  refine: Object.freeze([STEP.decisionReview, "verify"]),
  build: Object.freeze(["code-review", "security-review", "verify"]),
});

const rank = (name) => PLAN_STEPS.indexOf(name);
const known = (name) => PLAN_STEPS.includes(name);

// The position a step takes in a plan: its rank, except `approve`, which takes the rank of the step
// it stands before, less a half, so it sorts immediately ahead of that step.
function position(step) {
  if (step.step !== "approve") return rank(step.step);
  const target = known(step.before) && step.before !== "approve" ? step.before : "verify";
  return rank(target) - 0.5;
}

// A step's identity in a plan: its name, except `approve`, which is one step per step it stands before
// (`verify` when it names none). Every rule that asks "is this the same step" asks this.
export const stepKey = (step) => (step?.step === "approve" ? `approve:${step.before ?? "verify"}` : step?.step);

export function planStep(step, { source = "default", reason = null, attempts } = {}) {
  return { step, required: true, source, reason, budget: { attempts } };
}

// The default plan for an item of `type`, before any signal. `attempts` is the resolved per-step
// drive ceiling; the caller resolves it, because this leaf reads no config.
export function isSpecMilestone(type, delivery) {
  return type === "milestone" && delivery === "spec";
}

export function executionScopes(type, delivery) {
  if (type === "story") return ["story"];
  if (type === "milestone" && !isSpecMilestone(type, delivery)) return ["item"];
  return ["story", "item"];
}

export function defaultPlan({ item, type, at, stage = INITIAL_PLAN_STAGE, attempts, delivery }) {
  const names = isSpecMilestone(type, delivery) ? ["build", "verify"] : DEFAULT_PLAN_STEPS[type] ?? [];
  const steps = names.map((name) => planStep(name, { attempts }));
  return { schema: PLAN_SCHEMA, item, type, assessed: { at, stage, ...(delivery ? { delivery } : {}) }, range: null, steps };
}

// The plan with `step` added in its canonical place. A step already in the plan is kept as it is:
// an addition never replaces, weakens or duplicates what is there.
export function addPlanStep(plan, step) {
  if (plan.steps.some((existing) => stepKey(existing) === stepKey(step))) return plan;
  const steps = [...plan.steps, step].sort((left, right) => position(left) - position(right));
  return { ...plan, steps };
}

// A story with no plan of its own runs, and is accepted against, the story steps its milestone's plan
// requires (software-factory 02 F-3, 2026-12-21). Without this a milestone built story by story enforced
// its `security-review` on nothing: the milestone checks only its item steps, and a story with no plan
// ran its default one. A spec milestone has no stories, so it hands nothing down; null when nothing is.
export function inheritedStoryPlan(parent, { item }) {
  if (!isObject(parent) || parent.type !== "milestone" || !Array.isArray(parent.steps)) return null;
  if (isSpecMilestone(parent.type, parent.assessed?.delivery)) return null;
  const carried = parent.steps.filter((step) => isObject(step) && step.required === true
    && PLAN_STEP_SCOPES[step.step] === "story" && !DEFAULT_PLAN_STEPS.story.includes(step.step));
  if (carried.length === 0) return null;
  const own = (name) => parent.steps.find((step) => isObject(step) && step.step === name);
  const steps = DEFAULT_PLAN_STEPS.story.map((name) => own(name) ?? planStep(name, { attempts: carried[0].budget?.attempts }));
  const plan = { schema: PLAN_SCHEMA, item, type: "story", assessed: { at: parent.assessed?.at ?? null, stage: parent.assessed?.stage ?? null }, range: null, steps };
  return carried.reduce((next, step) => addPlanStep(next, step), plan);
}

export const planNeedsJudgement = (type) => JUDGEMENT_TYPES.includes(type);

// Every step of `prior` that `next` drops or weakens (ADR-002 §4): a step gone, made optional, moved
// to another source, given another reason, made reversible again, or given fewer attempts.
export function weakenedSteps(prior, next) {
  const after = new Map((next?.steps ?? []).map((step) => [stepKey(step), step]));
  const weakened = [];
  for (const step of prior?.steps ?? []) {
    const now = after.get(stepKey(step));
    if (now == null || now.required !== step.required || now.source !== step.source || (now.reason ?? null) !== (step.reason ?? null)
      || (step.irreversible === true && now.irreversible !== true) || (now.budget?.attempts ?? 0) < (step.budget?.attempts ?? 0)) {
      weakened.push(step.step);
    }
  }
  return weakened;
}

// The steps an item's acceptance requires (ADR-004 reads this).
export function requiredSteps(plan) {
  return (plan?.steps ?? []).filter((step) => step.required === true).map((step) => step.step);
}

// What the plan says of its own assessment (ADR-001 §2, amended at 229/00 and 229/01): when, at
// which stage, the judgement marker, and the decisions it was assessed against — the milestone's ADR
// ids and whether its SECURITY.md was there — so a re-assessment can tell new decisions from the same.
const ASSESSED_KEYS = Object.freeze(["at", "stage", "judgement", "adrs", "security", "delivery", "deliveryReason", "revision"]);

// The judgement marker (ADR-002 §1): `pending` until a model's judgement is added, `done` once it is,
// `not-needed` for a type that resolves from signals alone.
export const PLAN_JUDGEMENTS = Object.freeze(["pending", "done", "not-needed"]);

const STEP_KEYS = Object.freeze(["step", "required", "source", "reason", "budget", "model", "effort", "runtime", "irreversible", "before"]);

// The plan's canonical text: the keys in ADR-001 §2's order, two-space JSON, one trailing newline.
// A plan written twice from the same facts is byte-identical.
export function serializePlan(plan) {
  if (isRangePlan(plan)) return serializeRangePlan(plan);
  const steps = plan.steps.map((step) => Object.fromEntries(STEP_KEYS.filter((key) => step[key] !== undefined).map((key) => [key, step[key]])));
  const assessed = Object.fromEntries(ASSESSED_KEYS.filter((key) => plan.assessed?.[key] !== undefined || key === "at" || key === "stage").map((key) => [key, plan.assessed?.[key] ?? null]));
  const ordered = { schema: plan.schema, item: plan.item, type: plan.type, assessed, range: plan.range ?? null, steps };
  return `${JSON.stringify(ordered, null, 2)}\n`;
}

// A range plan's canonical text (229/04): schema, item, type, assessed, members, nodes, each node's
// keys in RANGE_NODE_KEYS order, two-space JSON, one trailing newline.
export function serializeRangePlan(plan) {
  const nodes = plan.nodes.map((node) => Object.fromEntries(RANGE_NODE_KEYS.filter((key) => node[key] !== undefined).map((key) => [key, node[key]])));
  const assessed = { at: plan.assessed?.at ?? null, stage: plan.assessed?.stage ?? null };
  const ordered = { schema: plan.schema, item: plan.item, type: plan.type, assessed, members: plan.members, nodes };
  return `${JSON.stringify(ordered, null, 2)}\n`;
}

function finding(code, path, step, message) {
  return { code, severity: "error", path, step, message };
}

const isObject = (value) => value != null && typeof value === "object" && !Array.isArray(value);
const attemptsOf = (step) => step?.budget?.attempts;

// Every finding a plan earns (ADR-001's vocabulary, order and reasons; ADR-008's three rules).
// `path` is carried onto each finding so a report names the file. The assess writer runs this
// before writing, so a plan it writes never earns one; the rules exist to catch a hand edit.
export function validatePlan(plan, { path = null } = {}) {
  const where = path ?? "the plan";
  if (isRangePlan(plan)) return validateRangePlan(plan, { path, where });
  if (!isObject(plan) || plan.schema !== PLAN_SCHEMA || typeof plan.item !== "string" || typeof plan.type !== "string" || !Array.isArray(plan.steps)) {
    return [finding("plan-malformed", path, null, `${where} is not a schema ${PLAN_SCHEMA} plan: it needs "schema", "item", "type" and a "steps" list.`)];
  }
  const findings = [];
  const steps = plan.steps.filter(isObject);
  if (plan.assessed?.delivery !== undefined) {
    const method = plan.assessed.delivery;
    const invalid = plan.type !== "milestone" || !["spec", "acceptance-criteria"].includes(method);
    const mandatory = isSpecMilestone(plan.type, method) ? [STEP.build, STEP.verify] : DEFAULT_PLAN_STEPS.milestone;
    if (invalid || mandatory.some(name => !steps.some(step => step.step === name && step.required === true))) {
      findings.push(finding("plan-malformed", path, null, where + " must include the required phases of its recorded delivery method."));
    }
  }
  if (steps.length !== plan.steps.length) findings.push(finding("plan-malformed", path, null, `${where} lists a step that is not an object.`));

  const seen = new Set();
  for (const step of steps) {
    const name = step.step;
    if (!known(name)) {
      findings.push(finding("plan-step-unknown", path, name ?? null, `${where} names the step "${name}", which is not one of ${PLAN_STEPS.join(", ")}.`));
      continue;
    }
    const key = stepKey(step);
    if (seen.has(key)) findings.push(finding("plan-step-duplicate", path, name, `${where} lists "${name}" more than once.`));
    seen.add(key);
    if (step.source !== undefined && !PLAN_SOURCES.includes(step.source)) {
      findings.push(finding("plan-malformed", path, name, `${where} gives "${name}" the source "${step.source}", which is not one of ${PLAN_SOURCES.join(", ")}.`));
    }
    if (step.source !== "default" && (typeof step.reason !== "string" || step.reason.trim() === "")) {
      findings.push(finding("plan-step-unexplained", path, name, `${where} has "${name}" from source "${step.source ?? "(none)"}" with no reason; only a default step may go without one.`));
    }
    if (!Number.isSafeInteger(attemptsOf(step)) || attemptsOf(step) < 1) {
      findings.push(finding("plan-step-unbudgeted", path, name, `${where} gives "${name}" no budget: every step needs "budget": { "attempts": N }.`));
    }
  }

  const listed = steps.filter((step) => known(step.step));
  for (const [index, step] of listed.entries()) {
    if (listed.slice(index + 1).some((later) => position(later) < position(step))) {
      findings.push(finding("plan-step-out-of-order", path, step.step, `${where} lists "${step.step}" before a step that comes ahead of it; the order is ${PLAN_STEPS.join(", ")}.`));
    }
  }

  for (const [index, step] of listed.entries()) {
    const verifiers = VERIFIERS[step.step];
    if (verifiers && !listed.slice(index + 1).some((later) => verifiers.includes(later.step))) {
      findings.push(finding("plan-producer-unverified", path, step.step, `${where} has "${step.step}" with no later ${verifiers.join(" or ")} to check it.`));
    }
  }

  for (const step of listed) {
    if (step.irreversible !== true) continue;
    const approved = listed.some((other) => other.step === "approve" && (other.before ?? "verify") === step.step);
    if (!approved) findings.push(finding("plan-irreversible-unapproved", path, step.step, `${where} marks "${step.step}" irreversible with no "approve" whose "before" names it.`));
  }
  return findings;
}

// A range plan's findings (229/04). The nodes are judged for the shape the executor walks: a kind from
// the four, one id each, every `after` naming a node, no cycle, and a reason wherever a node waits.
function validateRangePlan(plan, { path, where }) {
  if (plan.schema !== PLAN_SCHEMA || typeof plan.item !== "string" || !Array.isArray(plan.members) || !Array.isArray(plan.nodes)) {
    return [finding("plan-malformed", path, null, `${where} is not a schema ${PLAN_SCHEMA} range plan: it needs "schema", "item", a "members" list and a "nodes" list.`)];
  }
  const findings = [];
  const nodes = plan.nodes.filter(isObject);
  if (nodes.length !== plan.nodes.length) findings.push(finding("plan-malformed", path, null, `${where} lists a node that is not an object.`));
  const ids = new Set();
  for (const node of nodes) {
    const id = typeof node.id === "string" ? node.id : null;
    if (id === null || id === "") {
      findings.push(finding("plan-malformed", path, null, `${where} has a node with no "id".`));
      continue;
    }
    if (ids.has(id)) findings.push(finding("plan-node-duplicate", path, id, `${where} lists the node "${id}" more than once.`));
    ids.add(id);
  }
  for (const node of nodes) {
    const id = node.id ?? null;
    if (!RANGE_NODE_KINDS.includes(node.kind)) {
      findings.push(finding("plan-node-kind-unknown", path, id, `${where} gives "${id}" the kind "${node.kind}", which is not one of ${RANGE_NODE_KINDS.join(", ")}.`));
    }
    if (!RANGE_NODE_SOURCES.includes(node.source)) {
      findings.push(finding("plan-malformed", path, id, `${where} gives "${id}" the source "${node.source}", which is not one of ${RANGE_NODE_SOURCES.join(", ")}.`));
    }
    if (node.kind === "gate" && (!Array.isArray(node.members) || node.members.length === 0 || node.members.some((member) => typeof member !== "string"))) {
      findings.push(finding("plan-malformed", path, id, `${where} gives the gate "${id}" no "members" list: a joint gate names the members it holds.`));
    }
    if (!Array.isArray(node.after)) {
      findings.push(finding("plan-malformed", path, id, `${where} gives "${id}" no "after" list.`));
      continue;
    }
    for (const waited of node.after) {
      if (!ids.has(waited)) findings.push(finding("plan-node-after-unknown", path, id, `${where} has "${id}" waiting on "${waited}", which is not a node.`));
    }
    const explained = typeof node.reason === "string" && node.reason.trim() !== "";
    if (node.kind !== "join" && node.after.length > 0 && !explained) {
      findings.push(finding("plan-node-unexplained", path, id, `${where} has "${id}" waiting on ${node.after.join(", ")} with no reason.`));
    }
  }
  const waits = new Map(nodes.filter((node) => typeof node.id === "string" && Array.isArray(node.after)).map((node) => [node.id, node.after]));
  const state = new Map();
  const walk = (id, trail) => {
    if (state.get(id) === "done") return null;
    if (state.get(id) === "open") return [...trail.slice(trail.indexOf(id)), id];
    state.set(id, "open");
    for (const next of waits.get(id) ?? []) {
      if (!waits.has(next)) continue;
      const found = walk(next, [...trail, id]);
      if (found) return found;
    }
    state.set(id, "done");
    return null;
  };
  for (const id of waits.keys()) {
    const cycle = walk(id, []);
    if (cycle) {
      findings.push(finding("plan-node-cycle", path, cycle[0], `${where} has a cycle among its nodes: ${cycle.join(" → ")}.`));
      break;
    }
  }
  return findings;
}
