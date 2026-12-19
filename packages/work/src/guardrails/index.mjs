import { listItems } from "../discovery.mjs";
import { historyFile, projectRelative, readLesson, readText, saveText, withLock } from "./project.mjs";
import {
  checkChoice, checkoutText, controlsFor, digest, landed, matchesText, portableProposal, passed, qualified, requireThat, snapshot, validateProposal,
} from "./proposal.mjs";

import { approved, parse, readHistory } from "./history.mjs";
export { readText as readGuardrailText } from "./project.mjs";
export async function harnessInventory(root, workDir, config, delivery) {
  return (await import("./inventory.mjs")).harnessInventory(root, workDir, config, delivery);
}
export { listApprovedGuidance } from "./guidance.mjs";

export async function lessonProtection(...args) {
  return (await import("./effectiveness/health.mjs")).lessonProtection(...args);
}

const decisions = ["replace", "retire", "rollback"];
const actions = [...decisions, "compare", "replay", "results", "diagnose", "evaluate", "evaluations", "brief", "evidence", "inspect", "propose", "approve", "defer", "decline", "verify", "revert"];
const pending = new Set(["proposed", "deferred", "open"]);

async function guardrail(input, ctx, testCommand, evaluation) {
  const { action, source } = input;
  const { projectRoot: root, workDir, config } = ctx.workspace;
  const deciding = decisions.includes(action);
  requireThat(input.target === undefined || action === "rollback", "Only rollback accepts --target.");
  requireThat(input.fingerprint === undefined || deciding || action === "replay", "Unexpected --fingerprint.");
  const selected = input.evaluation !== undefined;
  requireThat(!selected || action === "propose", "Only propose accepts --evaluation.");
  if (action === "evaluations") {
    requireThat(!input.run && !input.input && !input.guidance && !input.runtime && !input.incident &&
      !input.phase && !input.area && !input.decision && !input.reason && !input.revision, "Name only an item.");
    const { evaluations } = await import("./evaluation.mjs");
    return evaluations(root, source);
  }
  if (action === "evaluate") {
    requireThat(!input.input && !input.guidance && !input.phase && !input.area && !input.decision &&
      !input.reason, "Use evaluate with an incident, revision or explicit runtime.");
    const { evaluate } = await import("./evaluation.mjs");
    return evaluate(input, ctx, evaluation);
  }
  requireThat(!input.incident && !input.runtime, "Only evaluate accepts an incident or runtime.");
  if (action === "brief" || action === "evidence") {
    const { guidanceAction } = await import("./brief.mjs");
    return guidanceAction(ctx.workspace, input);
  }
  requireThat(!input.phase && !input.area && !input.decision, "Phase selectors belong to brief or evidence.");
  const ref = qualified(source, "R");
  const guidance = input.guidance === true;
  const file = historyFile(source, guidance);
  requireThat(!guidance || action !== "verify", "Guidance cannot run tests or verify protection.");
  requireThat(actions.includes(action), "Unknown guardrail action.");
  requireThat(!input.run || ["verify", "replay"].includes(action), "Verification and replay require explicit --run.");
  if (selected || !["inspect", "diagnose", "results", "compare", "propose"].includes(action)) {
    const env = ctx.env ?? process.env;
    requireThat(!ctx.loopDrive && !env.AOF_LOOP_RUN_ID && !env.AOF_LOOP_RESULT_FILE && !env.AOF_RUN_ID && !env.AOF_ADVISOR_ACTIVE,
      "Guardrail decisions require a direct operator action.");
  }
  const items = (await listItems(workDir)).filter(item => item.number != null)
    .map(item => ({ ...item, dir: projectRelative(root, item.dir) }));
  const owners = items.filter(item => item.ref === ref.item);
  requireThat(owners.length === 1 && ["story", "milestone"].includes(owners[0].type),
    "Expected one local lesson owner.");
  const lessonPath = owners[0].dir + "/RETROSPECTIVE.md";
  const registers = items.filter(item => item.type === "milestone");

  async function perform() {
    const original = await readText(root, file);
    let { history, status, draft } = readHistory(original, source, guidance);
    const lesson = await readLesson(root, lessonPath, ref.id);
    let controls = guidance ? [] : await controlsFor(root, registers);
    const runner = guidance ? null : digest(config.work?.test ?? null);
    const evidence = digest(checkoutText(lesson.evidence));
    const unchanged = () => runner === draft.toolchain && matchesText(lesson.evidence, draft.evidence);

    const current = before => snapshot(root, draft.proposal, controls, before);
    const atBaseline = async () => digest(await current(draft.before)) === digest(draft.before);
    const promotion = () => "control:" + draft.proposal.control;
    function result(protectedNow = false, exit = 0) {
      return { source, status, revision: draft?.revision ?? null, proposal: draft?.proposal ?? null,
        ...(draft?.evaluation ? { evaluation: draft.evaluation } : {}),
        ...(guidance ? { active: status === "approved" && unchanged() } : {}),
        protected: protectedNow, controls, history, exit };
    }
    async function inspect() {
      if (!draft) return result();
      const { checkAdoption, diagnose } = await import("./effectiveness/health.mjs");
      try {
        if (guidance) {
          const health = await diagnose(ctx.workspace, { source, guidance }, { status, draft, lesson },
            evaluation.guidanceDelivery, () => controls);
          return { ...result(), ...health };
        }
        return { ...result(), ...await checkAdoption(ctx.workspace, source, { status, draft, lesson }, () => controls) };
      } catch {
        return { ...result(), adoption: "unknown", next: "Inspect unreadable evidence with guardrail diagnose." };
      }
    }

    async function record(next, details = {}, pointer = lesson.promotion) {
      status = next;
      history.push({ status, revision: draft.revision, at: new Date().toISOString(), ...details });
      const updated = JSON.stringify(history, null, 2) + "\n";
      if (deciding) readHistory(updated, source, guidance);
      const changed = pointer !== lesson.promotion;
      const text = changed ? lesson.replace(pointer) : lesson.text;
      requireThat(await readText(root, lessonPath) === lesson.text, "Lesson changed during review.");
      if (changed) await saveText(root, lessonPath, text, lesson.text);
      try { await saveText(root, file, updated, original); }
      catch (error) {
        if (changed) await saveText(root, lessonPath, lesson.text, text);
        throw error;
      }
      if (status === "verified") {
        // Inspect the persisted pointer, not the pre-verification lesson.
        lesson.promotion = pointer;
        return inspect();
      }
      return result(false, status === "failed" ? 1 : 0);
    }

    if (action === "compare") {
      const { compare } = await import("./effectiveness/revisions.mjs");
      return compare(root, source, guidance, history, lesson);
    }
    if (deciding) {
      const { revisionDecision } = await import("./effectiveness/revisions.mjs");
      const change = await revisionDecision(root, input, { history, draft, status, evidence, lesson });
      if (change.preview) return change.preview;
      draft = change.draft;
      return record(change.status, change.decision);
    }
    if (action === "results") {
      const { results } = await import("./effectiveness/results.mjs");
      return { source, guidance, entries: await results(root, source, guidance), exit: 0 };
    }
    if (action === "replay") {
      const { replay } = await import("./effectiveness/replay.mjs");
      const intact = async () => unchanged() && await readText(root, file) === original &&
        await readText(root, lessonPath) === lesson.text &&
        (guidance || landed(draft.proposal, await snapshot(root, draft.proposal, await controlsFor(root, registers))));
      return replay(input, ctx, evaluation, testCommand, { draft, status, intact });
    }
    if (action === "diagnose") {
      const { diagnose } = await import("./effectiveness/health.mjs");
      return diagnose(ctx.workspace, input, { status, draft, lesson }, evaluation.guidanceDelivery, () => controls);
    }
    if (action === "inspect") return inspect();
    if (action === "propose") {
      const edits = parse(await readText(root, input.input));
      const review = selected
        ? await (await import("./evaluation.mjs")).selectedProposal(root, ref.item, input, edits)
        : { proposal: edits };
      const { proposal } = review;
      validateProposal(proposal, source, guidance);
      const sameOrigin = !selected || draft?.evaluation?.id === review.evaluation.id;
      if (draft && sameOrigin && unchanged() &&
          digest(portableProposal(proposal)) === digest(portableProposal(draft.proposal)) &&
          (status !== "proposed" || guidance || await atBaseline())) return inspect();
      requireThat(!selected || !draft, "Keep the existing draft or decision. Inspect it before any human revision.");
      requireThat(!approved.has(status) && (guidance || lesson.promotion === "none"),
        "Revert the current approval before replacing it.");
      const concern = proposal.approach === "guidance";
      let before = null;
      if (!concern) {
        const owner = qualified(proposal.control, "FF").item;
        requireThat(registers.filter(item => item.ref === owner).length === 1, "Unknown fitness register owner.");
        before = await snapshot(root, proposal, controls);
        checkChoice(proposal, controls, before);
      }
      if (!selected) review.proposal = portableProposal(proposal);
      Object.assign(review, { before, toolchain: runner, evidence });
      draft = { ...review, revision: digest(review) };
      return record(concern && !guidance ? "open" : "proposed", review);
    }

    requireThat(draft && input.revision === draft.revision, "Inspect and specify the current --revision.");
    const p = draft.proposal;
    if (["defer", "decline", "revert"].includes(action)) {
      requireThat(input.reason?.trim(), "Give a --reason for this decision.");
      if (action !== "revert") {
        requireThat(pending.has(status), "Only pending proposals may be deferred or declined.");
        return record(action === "defer" ? "deferred" : "declined", { reason: input.reason });
      }
      if (guidance) {
        requireThat(status === "approved", "Only approved guidance can be withdrawn.");
        requireThat(history.filter(e => e.status === "approved" && e.revision === draft.revision).length === 1,
          "This revision has been approved more than once. Preview retire to withdraw its current approval.");
        return record("reverted", { reason: input.reason });
      }
      requireThat(approved.has(status) && ["none", promotion()].includes(lesson.promotion),
        "Only this lesson's approved change can be reverted.");
      requireThat(await atBaseline(),
        "Restore the prior check, registration and fitness entry through project review first.");
      return record("reverted", { reason: input.reason }, "none");
    }

    requireThat(guidance || p.approach !== "guidance", "A judgement call stays open for guidance.");
    requireThat(unchanged(), "The lesson or test configuration changed. Review a new revision.");
    if (action === "approve") {
      if (guidance) {
        requireThat(pending.has(status), "Expected pending guidance.");
        return record("approved");
      }
      requireThat(pending.has(status) && lesson.promotion === "none", "Expected an unpromoted proposal.");
      requireThat(await atBaseline(), "Project changed since proposal.");
      return record("approved");
    }

    requireThat(approved.has(status) && input.run === true, "Verification needs approval and explicit --run.");
    requireThat(["none", promotion()].includes(lesson.promotion), "Lesson already promotes another control.");
    if (!landed(p, await current())) return record("failed", { reason: "Approved change is missing or differs." }, "none");

    // The approved revision authorizes one fresh selection. Do not escalate
    // missing proof or unavailable selection into a regression run.
    const out = await testCommand.run({
      files: [p.check.path], reason: "Verify guardrail " + source, fresh: true,
    }, { ...ctx, guardrailProof: true });
    controls = await controlsFor(root, registers);
    const ok = passed(out, p) && landed(p, await current());
    const proof = { run: out.recorded?.id ?? null, exit: out.exit, cases: p.examples };
    if (!ok) {
      proof.reason = out.refusal?.message ?? (out.runner?.outcome === "deadline-expired"
        ? "The named test run exceeded its deadline. No verification verdict."
        : "Expected the approved change and a fresh pass for each named case.");
    }
    return record(ok ? "verified" : "failed", proof, ok ? promotion() : "none");
  }
  const lock = ".aof/guardrails/" + ref.item.replaceAll("/", "-") + ".lock";
  return ["inspect", "diagnose", "results", "compare"].includes(action) ? perform() : withLock(root, lock, perform);
}

export function createGuardrailCommand(testCommand, evaluation = {}) {
  const string = { type: "string" };
  return {
    id: "guardrail",
    input: {
      type: "object", additionalProperties: false, required: ["action", "source"],
      properties: { action: { enum: actions }, source: string, target: string, fingerprint: string, evaluation: string, incident: string, runtime: string, revision: string, input: string, reason: string, phase: string, area: string, decision: string, guidance: { type: "boolean" }, run: { type: "boolean" } },
    },
    run: async (input, ctx) => guardrail(input, ctx, testCommand, evaluation),
    cli: {
      route: ["guardrail"],
      spec: {
        usage: "aof guardrail evaluate <item> [--incident path] [--run --runtime codex|claude] [--revision hash] [--json]\n       aof guardrail evaluations <item> [--json]\n       aof guardrail <brief|evidence> <item> --phase <phase> [--area path] [--decision phrase] [--input file] [--json]\n       aof guardrail replay <item/Rn> --revision hash --input cases.json [--guidance] [--run --fingerprint hash] [--json]\n       aof guardrail <replace|retire|rollback> <item/Rn> --guidance --revision hash --reason text [--input proposal.json | --target hash] [--fingerprint hash] [--json]\n       aof guardrail <compare|results|diagnose|inspect|propose|approve|defer|decline|verify|revert> <item/Rn> [--evaluation opinion-id] [--input file] [--revision hash] [--reason text] [--guidance] [--run] [--json]",
        flags: {
          target: { type: "string", description: "approved revision to restore" },
          fingerprint: { type: "string", description: "confirm the exact replay or rule decision preview" },
          evaluation: { type: "string", description: "select a recorded opinion for a proposal" },
          runtime: { type: "string", description: "one independent evaluation with claude or codex" },
          incident: { type: "string", description: "project-relative incident report (.md or .txt)" },
          phase: { type: "string", description: "refine, build, review or verify" },
          area: { type: "string", description: "additional project path discovered during the phase" },
          decision: { type: "string", description: "additional decision under consideration" },
          input: { type: "string", description: "project-relative proposal, recurrence or evidence JSON" },
          revision: { type: "string", description: "reviewed revision from inspect or evaluate" },
          reason: { type: "string", description: "reason for deferral, decline or reversion" },
          guidance: { type: "boolean", description: "review guidance independently of the lesson’s check" },
          run: { type: "boolean", description: "launch evaluation or verify through the project runner" },
        },
      },
      argv: ([action, source], { input, target, fingerprint, evaluation, incident, runtime, revision, reason, phase, area, decision, guidance, run }) => ({ action, source, input, target, fingerprint, evaluation, incident, runtime, revision, reason, phase, area, decision, guidance, run }),
      render: out => JSON.stringify(out, null, 2),
      json: out => out,
      exit: out => out.exit,
    },
  };
}
