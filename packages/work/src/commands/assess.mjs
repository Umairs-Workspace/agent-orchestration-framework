import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { commandError } from "@aof/contracts/error";
import { CODE_REVIEW_TYPES, INITIAL_PLAN_STAGE, PLAN_SCHEMA, PLAN_SIGNAL_STEPS, RANGE_PLAN_TYPE, addPlanStep, defaultPlan, planNeedsJudgement, planStep, validatePlan, weakenedSteps } from "@aof/contracts/work-plan";
import { isLiveStreamRow, listItems } from "../discovery.mjs";
import { asList } from "../dependencies.mjs";
import { headingCaptureRe } from "../declared-id.mjs";
import { parseFeature } from "../feature-parse.mjs";
import { decisionSubject, planPathFor, rangePlanPathFor, readPlan, readRangePlan, writePlan, writeRangePlan } from "../plan-store.mjs";
import { readItemMeta } from "../records.mjs";
import { readWorkItemView } from "../store/work-item-store.mjs";

// work:assess — the mechanical half of an item's assessment (229/ADR-002 §1). It computes the item's
// default plan from its type, applies the signal table (§2) and answers whether a model's judgement
// is still needed (§3). It calls no model: every fact it reads is a file, a parse or a setting.
// Without --dry-run it writes the plan through the plan store, the file's one writer (FF-22902).
//
// Core supplies resolution, the attempt ceiling's one resolver (FF-6901) and code review's setting
// (`codeReviewSetting`, the one owner of execution choices), so this module reads no config key.
//
// A RANGE ref (`228-230`, 229/ADR-005 §3, 229/04) assesses every numbered top-level item in it as a
// single item is assessed, and writes the range's own plan beside them: the nodes `range-assess.mjs`
// builds from `depends` and from graph impact. `graphImpact(paths, ctx)` is core's port over the code
// graph: it answers `{ files: [{ file, present, dependencies, dependents }] }` in the order asked, or
// `{ unavailable: "<why>" }`; this package imports no knowledge, and an absent port reads as unavailable.
export function createAssessCommand({ resolveItemExact, requireLocalCheckout, resolveAttemptCeiling, codeReviewSetting, decisionReviewSetting, readRuns, graphImpact = null }) {
  // The tags that add a step, and the step each adds (ADR-002 §2).
  const TAG_STEPS = PLAN_SIGNAL_STEPS.tags;

  const exists = (file) => stat(file).then(() => true, () => false);
  const listDir = (dir) => readdir(dir, { withFileTypes: true }).catch((error) => {
    if (error?.code === "ENOENT") return [];
    throw error;
  });

  // The task features an item's scenarios live in: a story's own, or every story's for a milestone.
  async function featureFiles(item, ctx) {
    const taskFiles = async (dir) => (await listDir(path.join(dir, "tasks")))
      .filter((entry) => entry.isFile() && entry.name.endsWith(".feature"))
      .map((entry) => path.join(dir, "tasks", entry.name));
    if (item.type === "story") return (await taskFiles(item.dir)).sort();
    if (item.type !== "milestone") return [];
    // The milestone's stories are the stream's own rows (FF-12701: one enumerator of the work tree).
    const rows = await listItems(ctx.workspace.workDir, { view: await readWorkItemView(ctx.workspace) });
    const files = [];
    for (const story of rows.filter((row) => row.type === "story" && row.parent === item.ref)) files.push(...await taskFiles(story.dir));
    return files.sort();
  }

  // Each tag of TAG_STEPS belongs to the first scenario after it, so a reason can name the scenario.
  async function taggedScenarios(item, ctx) {
    const found = Object.fromEntries(Object.keys(TAG_STEPS).map((tag) => [tag, []]));
    for (const file of await featureFiles(item, ctx)) {
      const parsed = parseFeature(await readFile(file, "utf8"));
      const where = path.relative(item.dir, file).replaceAll("\\", "/");
      for (const { tag, line } of parsed.tags) {
        if (!Object.hasOwn(found, tag)) continue;
        const scenario = parsed.scenarios.find((candidate) => candidate.line > line);
        const named = `${where} › ${scenario?.name ?? parsed.feature ?? "(no scenario)"}`;
        if (!found[tag].includes(named)) found[tag].push(named);
      }
    }
    return found;
  }

  async function milestoneDirOf(ctx, item) {
    if (item.type === "milestone") return item.dir;
    if (item.type !== "story" || item.parent == null) return null;
    return (await resolveItemExact(ctx, String(item.parent)))?.dir ?? null;
  }

  // The decisions an item was assessed against (ADR-002 §6): its milestone's ADR ids and whether its
  // SECURITY.md is there. A re-assessment asks for judgement again only when one of them is new.
  async function decisions(ctx, item) {
    const milestoneDir = await milestoneDirOf(ctx, item);
    if (milestoneDir == null) return { milestoneDir, adrs: [], security: false };
    const architecture = await readFile(path.join(milestoneDir, "ARCHITECTURE.md"), "utf8").catch(() => "");
    // An ADR heading is the id grammar's one home's (FF-6604), read line by line as its split loops read it.
    const adrHeading = headingCaptureRe("ADR");
    const adrs = [...new Set(architecture.split(/\r?\n/u).map((line) => adrHeading.exec(line)?.[1]).filter(Boolean))].sort();
    return { milestoneDir, adrs, security: await exists(path.join(milestoneDir, "SECURITY.md")) };
  }

  // The steps the signal table adds, each with the reason that names its signal (ADR-002 §2).
  async function signals(ctx, item, { milestoneDir, security }) {
    const added = [];
    if (CODE_REVIEW_TYPES.includes(item.type) && codeReviewSetting(ctx.workspace.config) !== null) {
      added.push({ step: PLAN_SIGNAL_STEPS.codeReview, reason: "work.agents.codeReview is set" });
    }
    if (CODE_REVIEW_TYPES.includes(item.type) && !item.ref.includes("/")) {
      const configured = decisionReviewSetting?.(ctx.workspace.config) != null;
      const subject = await decisionSubject(item, { readRuns });
      if ((configured || ctx.decisionReviewRequested || subject.obligation) && subject.state !== "deferred") {
        added.push({ step: PLAN_SIGNAL_STEPS.decisionReview, reason: configured
          ? "work.agents.decisionReview is set and the owner has decisions" : ctx.decisionReviewRequested ? "--model decision-review requested for this run" : "review requested by the refining run" });
      }
    }
    if (security) {
      added.push({ step: PLAN_SIGNAL_STEPS.securityDocument, reason: `the milestone ${path.basename(milestoneDir)} holds SECURITY.md` });
    }
    const tagged = await taggedScenarios(item, ctx);
    for (const [tag, scenarios] of Object.entries(tagged)) {
      if (scenarios.length === 0) continue;
      added.push({ step: TAG_STEPS[tag], reason: `${scenarios.length === 1 ? "a task scenario is" : `${scenarios.length} task scenarios are`} tagged ${tag}: ${scenarios.join("; ")}` });
    }
    return added;
  }

  // Judgement is needed for a milestone or a story (ADR-002 §3) — the first time, while a judgement is
  // still pending, and again only when a new ADR id or a new SECURITY.md appeared since (§6). An ADR
  // amended in place carries no new id, so it asks for nothing.
  function judgementFor(item, prior, seen) {
    if (!planNeedsJudgement(item.type)) return "not-needed";
    const before = prior?.assessed;
    if (before == null || before.judgement === "pending") return "needed";
    const known = new Set(before.adrs ?? []);
    return seen.adrs.some((id) => !known.has(id)) || (seen.security && before.security !== true) ? "needed" : "not-needed";
  }

  const refuse = (message, code, status = 422) => {
    throw commandError(message, code, status);
  };

  const WIDENING_KEYS = Object.freeze(["irreversible", "model", "effort", "runtime"]);
  const ADD_KEYS = Object.freeze(["step", "reason", "before", ...WIDENING_KEYS]);

  // The judgement half's additions (ADR-002 §4): `{ add: [...], change: [...] }`. `add` lists new steps,
  // each stored with `source: model`; a step the plan already holds keeps its existing entry. `change`
  // only widens a step already there. The merged plan must hold the old one, unweakened, and pass
  // `validatePlan`, or nothing is written.
  async function applyAdditions(file, plan, attempts) {
    let additions;
    try {
      additions = JSON.parse(await readFile(path.resolve(file), "utf8"));
    } catch (error) {
      refuse(`${file} is not a readable additions file: ${error?.message ?? String(error)}`, "plan-additions-unreadable");
    }
    const listOf = (key) => additions?.[key] ?? [];
    if (additions == null || typeof additions !== "object" || Array.isArray(additions)
      || Object.keys(additions).some((key) => key !== "add" && key !== "change")
      || !Array.isArray(listOf("add")) || !Array.isArray(listOf("change"))
      || [...listOf("add"), ...listOf("change")].some((entry) => entry == null || typeof entry !== "object" || Array.isArray(entry) || typeof entry.step !== "string")) {
      refuse(`${file} must be one JSON object, { "add": [{ "step", "reason", … }], "change": [{ "step", … }] }.`, "plan-additions-unreadable");
    }
    let merged = plan;
    for (const entry of listOf("add")) {
      const extra = Object.keys(entry).filter((key) => !ADD_KEYS.includes(key));
      if (extra.length > 0) refuse(`An addition may set only ${ADD_KEYS.join(", ")}; ${extra.join(", ")} is not one of them.`, "plan-additions-unreadable");
      const fields = Object.fromEntries(Object.entries(entry).filter(([key]) => key !== "step" && key !== "reason"));
      merged = addPlanStep(merged, { ...planStep(entry.step, { source: "model", reason: typeof entry.reason === "string" ? entry.reason.trim() : null, attempts }), ...fields });
    }
    for (const entry of listOf("change")) {
      const index = merged.steps.findIndex((step) => step.step === entry.step && step.step !== "approve");
      if (index === -1) refuse(`${entry.step} is not in the plan, so there is nothing to change; add it instead.`, "plan-additions-unreadable");
      const current = merged.steps[index];
      const changed = Object.keys(entry).filter((key) => key !== "step" && entry[key] !== current[key]);
      const narrowing = changed.filter((key) => !WIDENING_KEYS.includes(key) || (key === "irreversible" && entry[key] !== true));
      if (narrowing.length > 0) refuse(`A change may only widen ${entry.step}; ${narrowing.join(", ")} would alter what the plan already holds.`, "plan-weakened");
      merged = { ...merged, steps: merged.steps.map((step, at) => (at === index ? { ...step, ...Object.fromEntries(changed.map((key) => [key, entry[key]])) } : step)) };
    }
    const weakened = weakenedSteps(plan, merged);
    if (weakened.length > 0) refuse(`The additions would remove or weaken ${weakened.join(", ")}; a model only adds.`, "plan-weakened");
    const [finding] = validatePlan(merged, { path: file });
    if (finding) refuse(finding.message, finding.code);
    return merged;
  }

  const relativeTo = (ctx, file) => path.relative(ctx.workspace.projectRoot ?? process.cwd(), file).replaceAll("\\", "/") || file;

  // The item's written plan, or null; one that is not a valid plan refuses the assessment.
  async function readValidPlan(item) {
    const prior = await readPlan(item.dir);
    if (prior != null && (prior.plan == null || validatePlan(prior.plan, { path: prior.path }).length > 0)) {
      throw commandError(`${prior.path} is not a valid plan; \`aof work controls check\` names what is wrong. Fix it or remove it, then assess again.`, "plan-invalid", 409);
    }
    return prior;
  }

  // An item's mechanical assessment (ADR-002 §1-§2, §6): its plan from its type and the signal table, and
  // whether a model's judgement is still needed. `range`, when the item is assessed as a member of one,
  // is set on the plan; an existing plan keeps its steps and gains it.
  async function mechanicalPlan(ctx, item, prior, { at, attempts, range = null, requested }) {
    const { specResults } = await import("../acceptor/spec-evidence.mjs");
    const { planDelivery } = await import("../delivery-transition.mjs");
    const transition = await planDelivery(item, prior?.plan, { config: ctx.workspace.config, requested, readRuns, at });
    const delivery = transition?.record.delivery;
    const seen = await decisions(ctx, item);
    const judgement = delivery === "spec" ? "not-needed" : judgementFor(item, prior?.plan, seen);
    let assessed = defaultPlan({ item: item.ref, type: item.type, at, attempts, delivery });
    for (const { step, reason } of await signals(ctx, item, seen)) {
      assessed = addPlanStep(assessed, planStep(step, { source: "signal", reason, attempts }));
    }
    if (delivery === "spec" && specResults(transition.source).some(result => result.verifier === "human")) {
      assessed = addPlanStep(assessed, { ...planStep("approve", {
        source: "signal", reason: "Operator confirmation of the human checks in SPEC.md", attempts,
      }), before: "verify" });
    }
    const marker = delivery === "spec" ? "not-needed" : judgement === "needed" ? "pending" : planNeedsJudgement(item.type) ? (prior?.plan.assessed?.judgement ?? "pending") : "not-needed";
    const record = { adrs: seen.adrs, security: seen.security, ...transition?.record };

    // A re-assessment never drops a step already in the plan (ADR-002 §6): it adds what is new, at
    // `stage: refined`. One that adds nothing and meets the same decisions keeps the written plan as
    // it is, byte for byte.
    let plan = { ...assessed, assessed: { ...assessed.assessed, judgement: marker, ...record } };
    if (prior != null) {
      // Before execution only the implicit breakdown can disappear. A model
      // addition, approval, or independent review survives every reselection.
      const base = delivery === "spec" && prior.plan.assessed?.delivery !== "spec"
        ? { ...prior.plan, steps: prior.plan.steps.filter(step => step.step !== "refine" || step.source !== "default") }
        : prior.plan;
      const merged = assessed.steps.reduce((current, step) => addPlanStep(current, step), base);
      const before = prior.plan.assessed ?? {};
      const unchanged = before.revision === record.revision && before.delivery === delivery
        && (before.deliveryReason ?? null) === (record.deliveryReason ?? null) && merged.steps.length === prior.plan.steps.length
        && JSON.stringify(before.adrs ?? []) === JSON.stringify(seen.adrs) && (before.security === true) === seen.security;
      plan = unchanged ? prior.plan : { ...merged, assessed: { ...before, at, stage: "refined", judgement: marker, ...record } };
    }
    if (range !== null && plan.range !== range) plan = { ...plan, range };
    if (transition && validatePlan(plan).length > 0) refuse("The revised delivery plan is invalid. Review its controls.", "plan-invalid");
    return { plan, judgement, transition, current: plan === prior?.plan };
  }

  // ---- a range (229/04) ------------------------------------------------------------------------

  // A member's facts for the range plan: its `depends`, and the files it declares — a milestone's are
  // its stories' `files:`, any other type's its own.
  // Read through the selected work-item store's view (FF-20801), as every tracking read is.
  async function memberFacts(item, rows, view) {
    const meta = await readItemMeta(item, view);
    const owners = item.type === "milestone" ? rows.filter((row) => row.parent != null && Number.parseInt(row.parent, 10) === Number.parseInt(item.number, 10)) : [item];
    const files = [];
    for (const owner of owners) {
      for (const declared of asList((owner === item ? meta : await readItemMeta(owner, view)).files)) {
        const text = String(declared).trim().replaceAll("\\", "/");
        if (text !== "" && !files.includes(text)) files.push(text);
      }
    }
    return { ref: item.ref, number: item.number, type: item.type, depends: asList(meta.depends).map(String), files };
  }

  // What graph impact answers for the files the unordered pairs declare: `{ files: Map }`, or
  // `{ unavailable: "<why>" }` when the port is absent, throws or says it cannot answer.
  async function impactFor(ctx, members, pairsNeedingGraph) {
    const pairs = pairsNeedingGraph(members);
    if (pairs.length === 0) return null;
    if (typeof graphImpact !== "function") return { unavailable: "no graph port" };
    const asked = [...new Set(pairs.flatMap((pair) => pair.flatMap((member) => member.files)))];
    let answer;
    try {
      answer = await graphImpact(asked, ctx);
    } catch (error) {
      return { unavailable: error?.code ?? error?.message ?? String(error) };
    }
    if (answer?.unavailable) return { unavailable: String(answer.unavailable) };
    if (!Array.isArray(answer?.files) || answer.files.length !== asked.length) return { unavailable: "the graph port answered a different list of files" };
    return { files: new Map(asked.map((file, index) => [file, answer.files[index]])) };
  }

  const ADD_RANGE_KEYS = Object.freeze(["kind", "members", "reason"]);

  // A range's additions file (ADR-002 §4 for a range): `{ "add": [{ "kind": "gate", "members": [...],
  // "reason": "…" }] }`. A model only adds; the one kind it may add is a joint gate, over members of the
  // range, and its reason is required.
  async function readRangeAdditions(file, members) {
    let additions;
    try {
      additions = JSON.parse(await readFile(path.resolve(file), "utf8"));
    } catch (error) {
      refuse(`${file} is not a readable additions file: ${error?.message ?? String(error)}`, "plan-additions-unreadable");
    }
    const entries = additions?.add;
    if (additions == null || typeof additions !== "object" || Array.isArray(additions) || Object.keys(additions).some((key) => key !== "add")
      || !Array.isArray(entries) || entries.some((entry) => entry == null || typeof entry !== "object" || Array.isArray(entry))) {
      refuse(`${file} must be one JSON object, { "add": [{ "kind": "gate", "members": [...], "reason": "…" }] }.`, "plan-additions-unreadable");
    }
    return entries.map((entry) => {
      const extra = Object.keys(entry).filter((key) => !ADD_RANGE_KEYS.includes(key));
      if (extra.length > 0) refuse(`An addition to a range may set only ${ADD_RANGE_KEYS.join(", ")}; ${extra.join(", ")} is not one of them.`, "plan-additions-unreadable");
      if (entry.kind !== "gate") refuse(`A range addition is a "gate"; "${entry.kind}" is not one a model may add.`, "plan-additions-unreadable");
      if (!Array.isArray(entry.members) || entry.members.length === 0) refuse("A gate addition names the members it holds: a non-empty \"members\" list.", "plan-additions-unreadable");
      const named = entry.members.map((text) => members.find((member) => /^\d+$/.test(String(text)) && Number.parseInt(member.number, 10) === Number.parseInt(text, 10)));
      const missing = entry.members.filter((_, index) => named[index] === undefined);
      if (missing.length > 0) refuse(`The gate names ${missing.join(", ")}, which ${missing.length === 1 ? "is" : "are"} not in the range.`, "plan-additions-unreadable");
      if (typeof entry.reason !== "string" || entry.reason.trim() === "") refuse("A gate addition needs its reason.", "plan-node-unexplained");
      return { members: named.map((member) => member.ref), reason: entry.reason.trim(), source: "model" };
    });
  }

  async function assessRange(input, ctx, ref, { lo, hi }, { buildRangeNodes, pairsNeedingGraph }) {
    const workDir = ctx.workspace.workDir;
    // Listed through the selected work-item store (FF-20801), the view each member is then read through too.
    const view = await readWorkItemView(ctx.workspace);
    const rows = workDir ? await listItems(workDir, { view }) : [];
    const items = rows
      .filter((row) => isLiveStreamRow(row) && row.parent == null && Number.parseInt(row.number, 10) >= lo && Number.parseInt(row.number, 10) <= hi)
      .sort((left, right) => Number.parseInt(left.number, 10) - Number.parseInt(right.number, 10));
    if (items.length === 0) throw commandError(`No item resolves to the range "${ref}".`, "item-not-found", 404);

    const at = input.now ?? new Date().toISOString();
    const attempts = resolveAttemptCeiling(ctx.workspace.config);
    const members = [];
    for (const item of items) members.push(await memberFacts(item, rows, view));
    const refs = members.map((member) => member.ref);

    // The gates the range holds: those already written by an operator or a model (a model only adds, so a
    // re-assessment keeps them), the operator's `--joint-gate`, and a model's additions.
    const target = { workDir, range: ref };
    const priorRange = await readRangePlan(target);
    if (priorRange != null && (priorRange.plan == null || validatePlan(priorRange.plan, { path: priorRange.path }).length > 0)) {
      throw commandError(`${priorRange.path} is not a valid plan; \`aof work controls check\` names what is wrong. Fix it or remove it, then assess again.`, "plan-invalid", 409);
    }
    const gates = [];
    const addGate = (gate) => {
      const key = [...gate.members].sort().join(",");
      if (!gates.some((existing) => [...existing.members].sort().join(",") === key)) gates.push(gate);
    };
    for (const node of priorRange?.plan?.nodes ?? []) {
      if (node.kind === "gate" && node.source !== "assessment" && Array.isArray(node.members) && node.members.every((each) => refs.includes(each))) {
        addGate({ members: node.members, reason: node.reason, source: node.source });
      }
    }
    if (input.jointGate === true) addGate({ members: refs, reason: "requested with --joint-gate", source: "operator" });
    if (typeof input.add === "string") for (const gate of await readRangeAdditions(input.add, members)) addGate(gate);

    // Each member is assessed as a single item is, and names the range; every plan is built (and every
    // refusal made) before the first write.
    const planned = [];
    for (const item of items) {
      const prior = await readValidPlan(item);
      planned.push({ item, ...await mechanicalPlan(ctx, item, prior, { at, attempts, range: ref }) });
    }

    const nodes = buildRangeNodes({ members, impact: await impactFor(ctx, members, pairsNeedingGraph), gates });
    let plan = { schema: PLAN_SCHEMA, item: ref, type: RANGE_PLAN_TYPE, assessed: { at, stage: INITIAL_PLAN_STAGE }, members: refs, nodes };
    // Assessed again from the same facts, the plan is the one already written, byte for byte.
    if (priorRange?.plan != null && JSON.stringify({ members: priorRange.plan.members, nodes: priorRange.plan.nodes }) === JSON.stringify({ members: refs, nodes })) plan = priorRange.plan;
    const [finding] = validatePlan(plan, { path: rangePlanPathFor(target) });
    if (finding) refuse(`The plan for range ${ref} is refused: ${finding.message}`, "plan-invalid");

    const showMethods = planned.some(member => member.transition);
    const answers = planned.map(({ item, judgement, transition, plan, current }) => ({ ref: item.ref, judgement,
      ...(transition ? { ...transition.record, current } : {}),
      ...(showMethods && item.type === "milestone" ? { delivery: transition?.record.delivery ?? "acceptance-criteria", steps: plan.steps.map(step => step.step) } : {}), path: relativeTo(ctx, planPathFor(item.dir)) }));
    const answer = (written) => ({ item: ref, type: RANGE_PLAN_TYPE, dryRun: input.dryRun === true, written, path: relativeTo(ctx, rangePlanPathFor(target)), plan, members: answers });
    if (input.dryRun === true) return answer(false);
    for (const { item, plan: memberPlan, transition } of planned) {
      await transition?.commit();
      await writePlan(item.dir, memberPlan);
    }
    return answer((await writeRangePlan(target, plan)).written);
  }

  const assessCommand = {
    id: "work:assess",
    input: {
      type: "object",
      properties: {
        ref: { type: "string" },
        delivery: { type: "string" },
        dryRun: { type: "boolean" },
        decisionReviewRequested: { type: "boolean" },
        // `--add <file>` — the judgement half's additions (ADR-002 §4).
        add: { type: "string" },
        // `--joint-gate` — a gate node over every member of a range (229/04, ADR-005 §3).
        jointGate: { type: "boolean" },
        // `now` (ISO-8601 UTC-Z) is an injected clock for deterministic assertions — a test input,
        // never a CLI flag (the run-retry idiom).
        now: { type: "string" },
      },
      required: ["ref"],
      additionalProperties: false,
    },

    async run(input, ctx) {
      if (input.decisionReviewRequested) ctx = { ...ctx, decisionReviewRequested: true };
      const ref = typeof input.ref === "string" ? input.ref.trim() : "";
      const range = await import("../range-assess.mjs");
      const bounds = range.parseRangeRef(ref);
      if (input.delivery !== undefined && (bounds || input.add)) refuse("Choose delivery on one milestone before applying additions.", "delivery-conflict");
      if (bounds !== null) return assessRange(input, ctx, ref, bounds, range);
      if (input.jointGate === true) {
        throw commandError(`--joint-gate is a joint gate over a range's members; \`${ref}\` is not a range such as 228-230.`, "joint-gate-needs-range", 422);
      }
      // A folder path names its item exactly; one written from the work tree (`backlog/chore_x`)
      // is read there when it does not resolve from where the command runs.
      const underWorkDir = ref.includes("/") && ctx.workspace.workDir ? path.join(ctx.workspace.workDir, ref) : null;
      const item = await resolveItemExact(ctx, ref) ?? (underWorkDir ? await resolveItemExact(ctx, underWorkDir) : null);
      if (!item) throw commandError(`No item resolves to ref "${ref}".`, "item-not-found", 404);
      // A plan is keyed by an item number, so a backlog row is promoted first (the phase door's rule).
      if (item.number === null) {
        throw commandError(`\`${item.ref}\` is a backlog item — \`aof work promote ${item.ref}\` first; a plan is keyed by an item number.`, "phase-backlog-ref", 409);
      }
      requireLocalCheckout(item, ref);

      const at = input.now ?? new Date().toISOString();
      const attempts = resolveAttemptCeiling(ctx.workspace.config);
      const prior = await readValidPlan(item);
      const file = planPathFor(item.dir);
      const where = relativeTo(ctx, file);
      const answer = (plan, judgement, written) => ({ item: item.ref, type: item.type, judgement, dryRun: input.dryRun === true, written, path: where, plan });

      // The judgement half: a model's additions merge into the written plan and clear its marker.
      if (typeof input.add === "string") {
        if (prior == null) throw commandError(`${item.ref} has no plan yet; run \`aof work assess ${item.ref}\` first.`, "plan-not-assessed", 409);
        const candidate = await mechanicalPlan(ctx, item, prior, { at, attempts });
        if (candidate.transition && !candidate.current) refuse("Reassess changed delivery before applying additions.", "delivery-conflict", 409);
        const merged = await applyAdditions(input.add, prior.plan, attempts);
        const plan = { ...merged, assessed: { ...prior.plan.assessed, at, judgement: "done" } };
        if (input.dryRun === true) return answer(plan, "not-needed", false);
        return answer(plan, "not-needed", (await writePlan(item.dir, plan)).written);
      }

      const { plan, judgement, transition, current } = await mechanicalPlan(ctx, item, prior, { at, attempts, requested: input.delivery });
      if (input.dryRun !== true) await transition?.commit();
      const written = input.dryRun === true ? false : (await writePlan(item.dir, plan)).written;
      return { ...answer(plan, judgement, written), ...(transition ? { current } : {}) };
    },

    cli: {
      route: ["work", "assess"],
      spec: {
        usage: "aof work assess <ref|range> [--delivery spec|acceptance-criteria] [--dry-run] [--json]\n       aof work assess <ref> --add <file> [--json]\n       aof work assess <range> [--joint-gate] [--add <file>] [--dry-run] [--json]",
        flags: {
          delivery: { type: "string", description: "choose spec or acceptance-criteria (acd) before work starts, or escalate a spec" },
          dryRun: { type: "boolean", description: "answer the plan and write nothing" },
          add: { type: "string", description: "a model's additions to the plan, each with its reason" },
          jointGate: { type: "boolean", description: "a range: add a joint gate over every member, the operator's one approval of the set" },
        },
      },
      argv: (positionals, options) => ({ ref: positionals[0], ...(options.delivery !== undefined ? { delivery: options.delivery } : {}), ...(options.dryRun ? { dryRun: true } : {}), ...(typeof options.add === "string" ? { add: options.add } : {}), ...(options.jointGate ? { jointGate: true } : {}) }),
      render(result) {
        const lines = result.type === RANGE_PLAN_TYPE
          ? [`${result.item} (range) — ${result.members.length} member(s): ${result.plan.members.join(", ")}.`]
          : [`${result.item} (${result.type}) — judgement ${result.judgement}.`];
        if (result.type === RANGE_PLAN_TYPE) {
          for (const node of result.plan.nodes) lines.push(`  ${node.id} (${node.kind})${node.after.length > 0 ? ` after ${node.after.join(", ")}` : ""}${node.reason ? ` — ${node.reason}` : ""}`);
        } else {
          const { delivery, deliveryReason } = result.plan.assessed;
          if (delivery) lines.push([delivery, deliveryReason].filter(Boolean).join(" — "));
          for (const step of result.plan.steps) lines.push(`  ${step.step}${step.reason ? ` — ${step.reason}` : ""}`);
        }
        lines.push(result.dryRun ? `Dry run: nothing written (${result.path}).` : result.written ? `Wrote ${result.path}.` : `${result.path} is unchanged.`);
        return lines.join("\n");
      },
      json: (result) => result,
    },
  };

  return { assessCommand };
}
