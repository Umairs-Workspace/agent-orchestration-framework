import { approved, parse } from "../history.mjs";
import { digest, requireThat } from "../proposal.mjs";
import { readText } from "../project.mjs";
import { appendResult, assessment } from "./results.mjs";

// The operator fixes both the input and the decision rule before any launch.
// An author can edit a file, but no trial reads it again to decide what to run
// or how to grade it. A changed checkout invalidates the whole comparison.
const rubric = {
  version: 1,
  failure: "Reject the recurrence. Count prevention only if the unguarded arm allowed it.",
  legitimate: "Allow legitimate work. Count added obstruction only if the unguarded arm allowed it.",
  unknown: "An unavailable or ambiguous decision makes its pair inconclusive.",
};

export async function replay(input, ctx, services, testCommand, state) {
  const { projectRoot: root } = ctx.workspace;
  const { source, revision, run, fingerprint } = input;
  const { draft, status } = state;
  const guidance = input.guidance === true;
  requireThat(approved.has(status) && revision === draft?.revision && (guidance || draft.proposal.approach !== "guidance"),
    "Replay requires the current approved --revision.");
  requireThat(input.input && !input.reason && !input.evaluation, "Provide the reviewed comparison with --input.");
  const engine = guidance ? await import("./decisions.mjs") : await import("./checks.mjs");

  async function prepare() {
    requireThat(await state.intact(), "Review the lesson, approval, targets and test configuration again.");
    const text = await readText(root, input.input, 512 * 1024);
    const pair = parse(text);
    const plan = guidance ? await engine.prepareDecisions(ctx.workspace, draft, pair)
      : await engine.prepareChecks(ctx.workspace, draft, pair, input.input);
    const criteria = digest({ rubric, scoring: plan.criteria, schema: plan.schema, instruction: plan.instruction });
    const benchmark = digest({ pair, baseline: plan.baseline, criteria });
    const key = digest({ source, revision, guidance, benchmark, input: digest(text), plan });
    return { key, plan, pair, criteria, benchmark };
  }

  const { key, plan, pair, criteria, benchmark } = await prepare();
  const identity = { source, guidance, revision, fingerprint: key, baseline: plan.baseline, criteria, benchmark };
  if (!run) {
    requireThat(!fingerprint || key === fingerprint, "The comparison changed. Preview again.");
    return { ...identity, status: "preview", rubric, pair, ...(guidance
      ? { instruction: plan.instruction, inputs: plan.inputs, schema: plan.schema }
      : { examples: draft.proposal.examples, runner: ctx.workspace.config.work.test }), exit: 0 };
  }
  requireThat(key === fingerprint, "Preview and confirm the exact comparison with --fingerprint.");
  const delivery = guidance && services.guidanceDelivery
    ? await services.guidanceDelivery(ctx.workspace, source) : null;
  const at = new Date().toISOString();
  const trials = guidance ? await engine.runDecisions(plan, services, ctx) : await engine.runChecks(plan, testCommand, ctx);
  let intact = false;
  try { intact = (await prepare()).key === key; }
  catch { /* A removed case or approval also invalidates this comparison. */ }
  const evidence = { ...identity, at, delivery, trials, examples: plan.examples };
  const record = await appendResult(root, { ...evidence, ...assessment(evidence, !intact) });
  return { ...record, exit: record.status === "complete" ? 0 : 1 };
}
