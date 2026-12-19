import { promotionPointers } from "../../memory-vocabulary.mjs";
import { listItems } from "../../discovery.mjs";
import { results } from "./results.mjs";
import { parse, readHistory } from "../history.mjs";
import { hasTarget, historyFile, historyNames, projectRelative, readLesson, readText } from "../project.mjs";
import { checkoutText, controlsFor, digest, matchesText, qualified, requireThat, snapshot } from "../proposal.mjs";

const repairs = {
  absent: "Restore the missing target or review the existing approval.",
  stale: "Reconcile the reviewed revision with the project and regenerate affected outputs.",
  skipped: "Repair registration or scope and verify selection with a fresh run.",
  ineffective: "Replay the missed case and narrow or repair this guardrail first.",
  overridden: "Review the override and its reason before changing the guardrail.",
  unknown: "Collect fresh execution or delivery evidence for this guardrail.",
  current: "Replay the recurrence before proposing another rule.",
};

async function inspectTarget(workspace, source, guidance, state, delivery, controls) {
  const observed = await inspectDelivery(workspace, source, guidance, state, delivery, controls);
  if (!state.draft || !["current", "unknown"].includes(observed.diagnosis)) return observed;
  const rows = await results(workspace.projectRoot, source, guidance === true);
  const last = rows.findLast(row => row.revision === state.draft.revision && row.status !== "invalidated");
  if (!last) return guidance && observed.diagnosis === "current"
    ? { ...observed, diagnosis: "unknown", targetState: "current", evidence: "no paired replay" }
    : observed;
  const missed = last.summaries.some(s => s.misses || s.falseAlarms);
  const skipped = last.trials.some(t => t.arm === "with" && t.skipped);
  const unproven = guidance && last.summaries.some(s => !s.prevented);
  const diagnosis = skipped ? "skipped" : missed ? "ineffective" :
    last.status === "inconclusive" || unproven ? "unknown" : observed.diagnosis;
  return { ...observed, targetState: observed.diagnosis, diagnosis,
    replay: { id: last.id, status: last.status, summaries: last.summaries } };
}

async function inspectDelivery(workspace, source, guidance, state, delivery, controls) {
  const { status, draft, lesson } = state;
  if (!draft || ["declined", "reverted", "retired"].includes(status)) return { diagnosis: "absent", target: "approval" };
  if (!matchesText(lesson.evidence, draft.evidence)) return { diagnosis: "stale", target: "lesson" };
  if (guidance) {
    if (status !== "approved") return { diagnosis: "absent", target: "approval" };
    if (!draft.proposal.guidance.rule || !delivery) return { diagnosis: "unknown", target: "runtime rule" };
    const outputs = await delivery(workspace, source);
    const states = [outputs.claude, outputs.codex];
    const diagnosis = states.includes("absent") ? "absent" : states.every(s => s === "current") ? "current" : "stale";
    return { diagnosis, delivery: outputs };
  }
  const p = draft.proposal;
  if (p.approach === "guidance") return { diagnosis: "unknown", target: "open concern" };
  const now = await snapshot(workspace.projectRoot, p, await controls());
  for (const key of ["check", "registration", "fitness"]) {
    const expected = key === "fitness" ? p.fitness.trim() : digest(checkoutText(p[key].content));
    if (now[key]?.trim() === expected) continue;
    const missing = key === "fitness" ? now[key] === null : now[key] === digest(null);
    const diagnosis = key === "registration" ? "skipped" : missing ? "absent" : "stale";
    return { diagnosis, target: key };
  }
  if (draft.toolchain !== digest(workspace.config?.work?.test ?? null)) return { diagnosis: "stale", target: "runner" };
  if (status !== "verified" || lesson.promotion !== "control:" + p.control) {
    return { diagnosis: "unknown", target: "verification" };
  }
  return { diagnosis: "current", selection: "previously verified" };
}

// Preserve the recorded decision. Implementation and protection are live facts.
export async function checkAdoption(workspace, source, state, controls) {
  const { status, draft, lesson } = state;
  const stage = (adoption, next) => ({ adoption, next, protected: adoption === "verified" });
  if (!draft || ["declined", "deferred", "reverted", "retired"].includes(status)) return stage(status, null);
  if (draft.proposal.approach === "guidance") return stage("open", "Review as guidance.");
  if (!matchesText(lesson.evidence, draft.evidence) ||
      draft.toolchain !== digest(workspace.config?.work?.test ?? null)) return stage("stale", repairs.stale);
  if (status === "proposed") {
    const now = await snapshot(workspace.projectRoot, draft.proposal, await controls(), draft.before);
    return digest(now) === digest(draft.before) ? stage(status, "Review this revision before approval.")
      : stage("stale", "Reconcile the changed baseline before approval.");
  }
  const observed = await inspectTarget(workspace, source, false, state, null, controls);
  if (observed.diagnosis === "current") return stage("verified", null);
  if (observed.replay) return stage(observed.diagnosis, repairs[observed.diagnosis]);
  if (status === "failed") return stage(status, "Inspect the failed proof before retrying.");
  if (status === "approved") {
    if (observed.target === "verification") return stage("implemented", "Verify only the approved suite.");
    return stage(status, "Reconcile the approved " + observed.target + " before verification.");
  }
  return stage(observed.diagnosis, repairs[observed.diagnosis]);
}

export async function diagnose(workspace, input, state, delivery, controls) {
  const { source, guidance } = input;
  const revision = state.draft?.revision ?? null;
  const observed = await inspectTarget(workspace, source, guidance, state, delivery, controls);
  let recurrence;
  if (input.input) {
    recurrence = parse(await readText(workspace.projectRoot, input.input, 8192));
    requireThat(revision && recurrence?.revision === revision &&
      ["skipped", "overridden", "ineffective"].includes(recurrence.observation) &&
      typeof recurrence.evidence === "string" && recurrence.evidence.trim() && Object.keys(recurrence).length === 3,
    "Supply the matching revision, observation and evidence for this recurrence.");
  }
  const diagnosis = recurrence?.observation ?? observed.diagnosis;
  const repair = guidance && diagnosis === "unknown" && observed.targetState === "current"
    ? "Replay a failure and a legitimate decision. Confirm prevention on both runtimes." : repairs[diagnosis];
  return { source, revision, status: state.status, targetState: observed.diagnosis, ...observed,
    recurrence, diagnosis, protected: diagnosis === "current", repair, exit: 0 };
}

// Resolve only ranked lessons. Reuse discovery and the fitness register within a
// single recall, never between calls. A broken history cannot hide its lesson.
export async function lessonProtection(workspace, candidates, delivery) {
  const { projectRoot: root, workDir } = workspace;
  const names = new Set((await historyNames(root)).map(name => ".aof/guardrails/" + name));
  const protectedSources = new Set();
  let items, register;
  const controls = () => register ??= controlsFor(root, items.filter(item => item.type === "milestone"));
  for (const { source, pointers } of candidates) {
    try {
      const check = names.has(historyFile(source, false));
      const rule = names.has(historyFile(source, true));
      if (!check && !rule) {
        // Older file pointers can be checked for existence. A fitness ID
        // without verification evidence cannot establish protection.
        if (pointers.length && pointers.every(p => p.kind !== "control") &&
          (await Promise.all(pointers.map(p => hasTarget(root, p.path)))).every(Boolean)) {
          protectedSources.add(source);
        }
        continue;
      }
      const ref = qualified(source, "R");
      items ??= (await listItems(workDir)).filter(item => item.dir && item.number != null)
        .map(item => ({ ...item, dir: projectRelative(root, item.dir) }));
      const owners = items.filter(item => item.ref === ref.item && ["story", "milestone"].includes(item.type));
      if (owners.length !== 1) continue;
      const lesson = await readLesson(root, owners[0].dir + "/RETROSPECTIVE.md", ref.id);
      // Guidance approval is independent of a promoted check. Require both
      // indexed and live pointers, including when one history disappeared.
      const required = [...pointers, ...promotionPointers(lesson.promotion)];
      let verifiedControl;
      const evidence = [];
      for (const guidance of [false, true]) {
        if (!(guidance ? rule : check)) continue;
        const state = readHistory(await readText(root, historyFile(source, guidance)), source, guidance);
        if (!guidance && state.draft?.proposal.approach === "guidance") continue;
        const target = await inspectTarget(workspace, source, guidance, { ...state, lesson }, delivery, controls);
        if (!guidance && target.diagnosis === "current") verifiedControl = state.draft.proposal.control;
        evidence.push(target);
      }
      if (!evidence.length || evidence.some(row => row.diagnosis !== "current")) continue;
      const covered = await Promise.all(required.map(p => p.kind === "control"
        ? p.path === verifiedControl : hasTarget(root, p.path)));
      if (covered.every(Boolean)) protectedSources.add(source);
    } catch { /* Unknown protection leaves the lesson eligible. */ }
  }
  return protectedSources;
}
