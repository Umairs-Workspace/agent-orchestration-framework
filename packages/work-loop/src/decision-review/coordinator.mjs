import { createHash } from "node:crypto";
import { commandError } from "@aof/contracts/error";
import { phaseChoiceOf } from "@aof/contracts/loop-bounds";
import { STEP } from "@aof/contracts/work-plan";
import { decisionAnswer } from "../ask-request.mjs";

const invalid = message => commandError(message, "decision-review-invalid", 409);
const phase = run => run?.brief?.loop?.phase ?? run?.brief?.phase;
const selection = run => run.brief?.loop?.decisionReview ?? run.brief?.decisionReview;
const report = run => run.brief?.decisionReviewResult;
const resolution = run => run.brief?.decisionProgress;
const review = "decision-review";
const resolving = "decision-resolution";

// ADR-010. Only the underlying concern identifies an answer across revisions.
// A changed question or ordinal is harmless. Ambiguity requires the operator.
function retained(history, current) {
  const prior = history.findLast(run => run.state === "done" && phase(run) === resolving && resolution(run)?.reviewRunId);
  const progress = prior && resolution(prior);
  const source = progress && history.find(run => run.runId === progress.reviewRunId && phase(run) === review && run.state === "done");
  const old = source && report(source);
  if (!old || old.status !== "complete" || old.reviewRunId !== source.runId || old.revision !== progress.revision
      || old.owner !== current.owner || progress.owner !== current.owner || old.revision === current.revision) return [];
  const normal = text => text?.trim().replace(/\s+/gu, " ");
  const same = (a, b) => a.decisionId === b.decisionId && ["citation", "affected", "consequence"]
    .every(key => normal(a[key]) && normal(a[key]) === normal(b[key]));
  const hash = (pass, id) => pass.members.find(member => member.id === id)?.hash;
  return current.findings.flatMap(f => {
    const digest = hash(current, f.decisionId);
    if (!digest || digest !== hash(old, f.decisionId)) return [];
    const matches = old.findings.filter(other => same(f, other));
    if (matches.length !== 1 || current.findings.some(other => other !== f && same(f, other))) return [];
    const answer = progress.answers.find(a => a.id === matches[0].id && a.decisionId === f.decisionId && a.action === "keep" && a.reason?.trim());
    return answer ? [{ ...answer, id: f.id, from: old.reviewRunId }] : [];
  });
}

// 237 D5. The one renderer of a parked finding: the ask stores it, every reader prints it.
function disposition(report, checked) {
  const opinions = checked.findings.map(f => [f.citation, f.consequence, f.question].join(" — "));
  return { id: "challenge", decisionId: report.decision, citation: report.clause,
    affected: report.affected.join(", "), consequence: report.consequence,
    question: [report.counterexample, "Independent review: " + checked.verdict, ...opinions,
      "Retain with supporting evidence or request a superseding clause?"].join("\n") };
}

function question(ref, finding, token) {
  const challenge = finding.id === "challenge";
  return [challenge ? "Decision challenge" : "Finding: " + finding.id, "Decision: " + finding.decisionId, "Citation: " + finding.citation,
    "Affected: " + finding.affected, "Consequence: " + finding.consequence, "Question: " + finding.question,
    "Keep: aof work answer " + ref + ' "' + token + (challenge ? ' keep <reason> | <evidence>"' : ' keep <reason>"'), "Return: aof work answer " + ref + ' "' + token + ' return"'].join("\n");
}

export async function coordinateDecision(ports, input, ctx, mode) {
  const { ref } = input;
  if (mode === "checkpoint" && (typeof input.checkpoint !== "string" || input.checkpoint.split("/")[0] !== ref)) {
    throw invalid("Checkpoint scope must belong to the named owner.");
  }
  const skip = Object.hasOwn(input, "skipDecisionReview");
  const env = ports.askEnvFor(ctx);
  if (!/^\d+$/u.test(ref) || (mode === "direct" && Object.keys(input).some(k => !["ref", "skipDecisionReview"].includes(k)))
      || (skip && (mode !== "direct" || ctx.loopDrive || env.AOF_RUN_ID || env.AOF_LOOP_RUN_ID || env.AOF_LOOP_RESULT_FILE
        || typeof input.skipDecisionReview !== "string" || !input.skipDecisionReview.trim()))) {
    throw invalid("Name one owner. Only an operator can skip with a nonblank reason.");
  }
  const item = await ports.resolveItemExact(ctx, ref);
  if (!item || !["milestone", "story"].includes(item.type)) {
    if (mode === "resume") return null;
    throw invalid("Name the owning milestone or standalone story.");
  }
  ports.requireLocalCheckout(item, ref);
  const dir = ports.askRequests.loopAsksDir(env);
  const workspaceId = ports.resolveWorkspaceId(ctx.workspace);
  const key = createHash("sha256").update(workspaceId + "/" + item.ref).digest("hex");
  const lock = await ports.lock({ paths: { meshRoot: dir }, lockName: key + ".decision.lock" });
  if (!lock.acquired) return { ref, state: "active", message: "Decision review already active on " + ref };
  try {
    return await recover(ports, { item, input, ctx, mode, dir, workspaceId, skip: skip ? input.skipDecisionReview.trim() : null });
  } finally { await lock.release(); }
}

async function recover(ports, { item, input, ctx, mode, dir, workspaceId, skip }) {
  const { ref } = item;
  const { askRequests, runs, readRuns } = ports;
  const { challengeSubject, decisionHistory, decisionSubject, readPlan, resolveDecisionReview } = await ports.selection();
  const records = await readRuns(item);
  const active = records.find(run => ["running", "queued"].includes(run.state));
  // An existing ordinary question keeps its token. New challenges queue behind it.
  const ordinary = decisionHistory(records);
  const pending = phase(active) === resolving && !selection(active)?.challenge ? null
    : await challengeSubject?.(ctx.workspace.workDir, ref, records);
  if (pending && skip) throw invalid("A contradiction requires an operator answer and reconciliation.");
  const history = pending ? decisionHistory(records, pending.revision) : ordinary;
  let checkpoint = pending ? null : history.findLast(run => run.brief?.decisionCheckpoint)?.brief.decisionCheckpoint;
  if (!pending && mode === "resume" && !checkpoint && !history.some(run => [review, resolving].includes(phase(run)))) return null;
  if (active && !history.includes(active)) return { ref, state: "active", message: ref + " already active on run " + active.runId };
  const inspect = () => pending ? challengeSubject(ctx.workspace.workDir, ref) : decisionSubject(item, { readRuns });
  const subject = pending ?? await inspect();
  const { revision, used } = subject;
  const remedy = "aof work drive decision-review " + ref;
  const scope = input.checkpoint ?? checkpoint?.scope ?? ref;
  const handoff = checkpoint?.loop ? "aof work resume " + scope : "$aof-refine " + scope
    + (checkpoint?.all === true ? " --all" : "") + (checkpoint?.autonomous === true ? " --autonomous" : "");
  const done = (state, returned = []) => pending ? { ref, revision, state, returned,
    message: pending.challenge.decision + " " + state + ". Reconcile " + pending.challenge.affected.join(", ")
      + " with " + remedy + " --reconcile <file> for " + revision } : ({ ref, revision, state, returned,
    message: ref + " decision review " + state + ". " + (returned.length ? "Supersede only " + returned.join(", ") + " in refine. " : "")
      + handoff + (checkpoint?.unfinished?.length ? " for " + checkpoint.unfinished.join(", ") : "") });
  const config = ctx.workspace.config;
  const atBoundary = mode === "checkpoint" || mode === "loop";
  // An explicit `--cap` lifts the step's attempt budget and never lowers it, as it lifts every other
  // plan step's (voice-vox-web 406, 2026-12-16: a review lost to a removed handoff spent the last
  // attempt, and only a skip was offered).
  const lift = count => Number.isSafeInteger(input.cap) && input.cap > count ? input.cap : count;
  const plan = (await readPlan(item.dir))?.plan;
  const step = plan?.steps?.find(s => s.step === STEP.decisionReview && s.required);
  const prior = history.map(selection).findLast(c => c?.owner === ref && c.revision === revision && c.owed);
  const pinned = input.choice ?? prior ?? checkpoint?.choice
    ?? (pending ? ordinary.map(selection).findLast(value => value?.owner === ref) : null);
  let choice = pinned ? { ...pinned, owner: ref, revision, members: subject.members, owed: subject.owed, state: subject.state,
    used, remaining: Math.max(0, (pinned.attempts ?? ports.ceiling(config)) - used) } : resolveDecisionReview(config, { subject, step, attempts: ports.ceiling(config),
    refine: phaseChoiceOf(ports.resolveExecution(config, { allowUnproven: true }), "refine"), allowUnproven: true });
  if (pending && atBoundary) return { ref, state: "outstanding", revision, choice,
    message: "Contradiction on " + pending.challenge.decision + ". Run " + remedy };
  if (atBoundary && choice && !active) {
    const assessment = await ports.assess({ ref, decisionReviewRequested: true }, ctx);
    const budget = assessment.plan.steps.find(s => s.step === STEP.decisionReview)?.budget?.attempts;
    if (budget) choice = { ...choice, attempts: lift(budget), remaining: Math.max(0, lift(budget) - used) };
    const references = history.findLast(run => phase(run) === "refine" && run.brief?.decisionReviewInput)?.brief.decisionReviewInput;
    const position = { revision, scope, loop: mode === "loop", all: input.all === true, autonomous: input.autonomous === true,
      unfinished: input.unfinished ?? [scope], choice,
      ...(references ? { decisionReviewInput: { sources: references.sources, history: references.history } } : {}) };
    if (JSON.stringify(checkpoint) !== JSON.stringify(position)) {
      const options = { trackingWorkspace: ctx.workspace };
      const { record } = await ports.transitionRunStart(item, { brief: { phase: "decision-checkpoint",
        decisionReview: choice, decisionCheckpoint: position } }, options);
      await ports.transitionRunComplete(item, { runId: record.runId, outcome: "done" }, options);
      checkpoint = position;
    }
  }
  if (!choice || !subject.owed) {
    if (skip) throw invalid("No outstanding decision review to skip.");
    if (mode === "resume" && (checkpoint?.loop || history.some(run => run.brief?.loop))) return null;
    return done(choice ? subject.state : "off");
  }
  if ((mode === "checkpoint" || (choice.suppressed && ["loop", "resume"].includes(mode))) && phase(active) !== resolving) {
    const returned = history.findLast(run => run.state === "done" && resolution(run)?.revision === revision)?.brief.decisionProgress?.returned;
    if (returned?.length) return done("returned", returned);
    return { ref, state: "outstanding", revision, choice,
      message: (choice.suppressed ? "Automatic decision review suppressed. " : "") + ref + " needs " + choice.runtime + " "
        + (choice.model ?? "default") + " (" + choice.reason + "). Run " + remedy };
  }
  if (!revision || !subject.members.length) throw invalid("Repair DECISIONS.md or ARCHITECTURE.md on " + ref + " before review.");
  const opts = { trackingWorkspace: ctx.workspace };
  // A loop's decision runs name its run id, so a stop or resume reads the loop as live while they run.
  const owning = mode === "loop" && typeof input.loopRunId === "string" ? { loopRunId: input.loopRunId } : {};
  const start = async brief => (await ports.transitionRunStart(item, { brief: { ...brief, ...owning } }, opts)).record;
  const close = (record, success) => ports.transitionRunComplete(item, { runId: record.runId,
    outcome: success ? "done" : "failed", failureReason: success ? null : "agent_error" }, opts);
  const currentRevision = async () => (await inspect())?.revision;
  let owner = phase(active) === resolving ? active : null;
  if (active && !owner) {
    // Coordinator launches hold the process lock through settlement. A surviving
    // coordinated run under a newly acquired lock was interrupted.
    if (phase(active) === review && active.brief.coordinated) await close(active, false);
    else return { ref, state: "active", message: ref + " already active on run " + active.runId };
  }
  if (owner && selection(owner).revision !== revision) {
    if (skip || mode === "answer") throw invalid("Decisions changed. Check the current revision with " + remedy);
    await close(owner, false);
    await askRequests.clearAsk(dir, owner.runId);
    owner = null;
  }
  const previous = history.findLast(run => phase(run) === resolving && run.state === "done" && resolution(run)?.revision === revision);
  if (pending && previous) return done(resolution(previous).state, resolution(previous).returned);
  if (!skip && previous && resolution(previous).state === "returned") {
    if (mode === "resume" && checkpoint?.loop) return null;
    return done("returned", resolution(previous).returned);
  }
  let checked = history.filter(run => run.state === "done" && phase(run) === review && run.itemRef === ref
    && report(run)?.reviewRunId === run.runId && report(run)?.kind === review).map(report)
    .findLast(r => r?.revision === revision && r.owner === ref && r.status === "complete" && (r.verdict === "findings" || (pending && r.verdict === "clean")));
  const attempts = lift(choice.attempts ?? ports.ceiling(config));
  const selected = { ...choice, ...(pending ? { challenge: revision } : {}), suppressed: false, used, remaining: Math.max(0, attempts - used) };
  let spent = used;
  const attemptsLine = count => pending
    ? count + " of " + attempts + " attempts spent. " + (count < attempts ? remedy : "aof work resume " + ref + " --cap " + (attempts + 1))
    : count + " of " + attempts + " attempts spent. " + (count >= attempts && checkpoint?.loop
    ? "Grant another review: aof work resume " + scope + " --cap " + (attempts + 1) + ", or skip it: " : "")
    + remedy + (count >= attempts ? ' --skip-decision-review "<reason>"' : "");
  if (!checked && !skip) {
    if (mode === "answer") throw invalid("No current finding. Check " + remedy);
    const incomplete = (count, reason) => ({ ref, state: "incomplete", spent: count, attempts,
      message: reason + ". " + attemptsLine(count) });
    if (used >= attempts) return incomplete(used, report(history.findLast(run => phase(run) === review) ?? {})?.reason ?? "Decision review outstanding");
    // 237 — a resumed loop launches the review itself, in loop mode, so its own --autonomous applies.
    if (mode === "resume" && checkpoint?.loop) return null;
    const record = await start({ phase: review, coordinated: true, decisionReview: selected,
      decisionReviewInput: checkpoint?.decisionReviewInput });
    let result;
    // Only this in-process call under the owner lock may launch the recorded run.
    try { result = await ports.driver.run({ ref, run: record.runId }, { ...ctx, decisionReviewRunId: record.runId }); }
    catch (error) { await close(record, false); throw error; }
    checked = result.review;
    await close(record, result.outcome === "done");
    if (result.outcome !== "done") return incomplete(used + 1, checked?.reason ?? "Review interrupted");
    if (await currentRevision() !== revision) throw invalid("Decisions changed. Run " + remedy);
    if (!pending && checked.verdict === "clean") return mode === "resume" && checkpoint?.loop ? null : done("covered");
    spent = used + 1;
  }
  owner ??= await start({ phase: resolving, decisionReview: selected });
  const { runId } = owner;
  let progress = resolution(owner) ?? { owner: ref, revision, reviewRunId: checked?.reviewRunId ?? null,
    state: "waiting", answers: checked && !pending ? retained(history, checked) : [] };
  const persist = async next => {
    owner = await runs.recordDecisionProgress(item, { runId, progress: next, currentRevision });
    progress = next;
  };
  const questions = pending ? [disposition(pending.challenge, checked)] : checked?.findings;
  const nextFinding = () => questions?.find(f => !progress.answers.some(a => a.id === f.id));
  const token = f => runId + "/" + checked.reviewRunId + "/" + f.id;
  const last = () => owner.asks.at(-1);
  let ask = await askRequests.readAsk(dir, runId);
  if (ask && (ask.workspaceId !== workspaceId || ask.ref !== ref)) throw invalid("Question belongs to another workspace or owner.");
  if (progress.state === "waiting" && skip) {
    await askRequests.skipDecisionAsk(dir, runId, { workspaceId, ref,
      persist: () => persist({ ...progress, state: "skipped", reason: skip }) });
    ask = null;
  }
  if (progress.state === "waiting" && ask?.answer) {
    const f = nextFinding();
    if (f && ask.decisionToken === token(f)) {
      const answer = decisionAnswer(token(f), ask.answer);
      if (!answer || ask.revision !== revision) throw invalid("Answer does not match the current decision.");
      await persist({ ...progress, answers: [...progress.answers, { ...answer, id: f.id, decisionId: f.decisionId }] });
    }
    if (!last()?.answeredAt) owner = await runs.answerRunAsk(item, runId, { answer: ask.answer, by: ask.by, now: ask.answeredAt });
    await askRequests.clearAsk(dir, runId);
    ask = null;
  }
  // 237 D9 (operator, 2026-12-15) — an autonomous loop never parks a finding, parked earlier or new. While
  // attempts remain it returns each to refine; once they are spent it keeps the rest, named for later review.
  if (mode === "resume" && checkpoint?.loop && checkpoint.autonomous === true && progress.state === "waiting") return null;
  if (!pending && mode === "loop" && input.autonomous === true && typeof input.loopRunId === "string" && progress.state === "waiting" && nextFinding()) {
    const reason = "kept by the autonomous run: " + spent + " of " + attempts + " decision-review attempts spent; review it later";
    const own = checked.findings.filter(f => !progress.answers.some(a => a.id === f.id)).map(f => spent < attempts
      ? { action: "return", id: f.id, decisionId: f.decisionId, by: "run", runId: input.loopRunId }
      : { action: "keep", reason, id: f.id, decisionId: f.decisionId, by: "run", runId: input.loopRunId });
    await persist({ ...progress, answers: [...progress.answers, ...own] });
    if (last() && !last().answeredAt) owner = await runs.answerRunAsk(item, runId, { answer: "taken by the autonomous run", by: "autonomous run" });
    if (ask) { await askRequests.clearAsk(dir, runId); ask = null; }
  }
  const finding = nextFinding();
  if (progress.state === "waiting" && finding) {
    if (!resolution(owner)) await persist(progress);
    const decisionToken = token(finding);
    const text = question(ref, finding, decisionToken);
    if (!last() || last().answeredAt) owner = await runs.openRunAsk(item, runId, { phase: review, question: text });
    if (!ask) await askRequests.openAsk(dir, { runId, workspaceId, ref, scope, phase: review, decisionToken, revision, question: text });
    if (!last().parkedAt) await runs.parkRunAsk(item, runId);
    if (!ask?.parkedAt) await askRequests.parkAsk(dir, runId);
    const exhausted = !pending && spent >= attempts ? "\n" + attemptsLine(spent) : "";
    return { ref, state: "waiting", runId, decisionToken, message: text + "\naof work questions" + exhausted };
  }
  if (progress.state === "waiting") {
    const returned = [...new Set(progress.answers.filter(a => a.action === "return").map(a => a.decisionId))];
    await persist({ ...progress, state: returned.length ? "returned" : "retained", returned });
  }
  if (ask) await askRequests.clearAsk(dir, runId);
  await close(owner, true);
  return mode === "resume" && checkpoint?.loop ? null : done(progress.state, progress.returned);
}
