import { decisionKey, parse } from "../history.mjs";
import { digest, matchesText, requireThat, validateProposal } from "../proposal.mjs";
import { readText } from "../project.mjs";
import { results } from "./results.mjs";

export async function compare(root, source, guidance, history, lesson) {
  const entries = await results(root, source, guidance);
  const revisions = new Map();
  for (const event of history) {
    const { revision, proposal, status } = event;
    if (proposal && !revisions.has(revision)) {
      revisions.set(revision, { revision, proposal, decisions: [], entries: [] });
    }
    const current = revisions.get(revision);
    current.status = status;
    if (!proposal) current.decisions.push(event);
  }
  const groups = new Map();
  for (const entry of entries) {
    const { id, revision, benchmark, status, summaries } = entry;
    const version = revisions.get(revision);
    requireThat(version?.decisions.some(event => event.status === "approved"), "Replay without an approved revision.");
    version.entries.push(entry);
    if (!groups.has(benchmark)) groups.set(benchmark, []);
    groups.get(benchmark).push({ id, revision, status, summaries });
  }
  const comparisons = Array.from(groups, ([benchmark, observations]) => {
    const complete = observations.filter(r => r.status === "complete");
    return { benchmark, matched: new Set(complete.map(r => r.revision)).size > 1, observations };
  });
  return { source, guidance, lesson: lesson.evidence, revisions: [...revisions.values()], comparisons, exit: 0 };
}

// A replacement is reviewed alongside the currently active rule. Commit the
// withdrawal, proposal and approval in one write so readers see no interim gap.
export async function revisionDecision(root, input, { history, draft, status, evidence, lesson }) {
  const { action, source, revision, target, reason, fingerprint } = input;
  requireThat(input.guidance, "For executable checks use project review, revert and verify.");
  requireThat(draft && draft.revision === revision, "Inspect and specify the current --revision.");
  requireThat(status === "approved" || (action === "rollback" && ["retired", "reverted"].includes(status)),
    "Expected approved guidance or a retired rule to restore.");
  requireThat(reason?.trim(), "Give a --reason for this decision.");
  requireThat(action === "replace" ? input.input : !input.input, "Only replace takes a proposal file.");
  let next;
  if (action === "replace") {
    const proposal = parse(await readText(root, input.input, 64 * 1024));
    validateProposal(proposal, source, true);
    const review = { proposal, evidence, before: null, toolchain: null };
    next = { ...review, revision: digest(review) };
    requireThat(digest(proposal) !== digest(draft.proposal), "Review an actual change.");
  }
  if (action === "rollback") {
    const prior = history.find(row => row.proposal && row.revision === target);
    requireThat(prior && history.some(row => row.revision === target && row.status === "approved"),
      "Use --target with a previously approved revision.");
    requireThat(status !== "approved" || target !== revision, "This revision is already active.");
    requireThat(matchesText(lesson.evidence, prior.evidence), "The lesson changed. Review new guidance.");
    evidence = prior.evidence;
    next = prior;
  }
  const key = decisionKey(history, action, reason, source, evidence, next?.revision);
  if (!fingerprint) {
    return { preview: { source, action, status: "preview", revision, current: draft.proposal,
      proposal: next?.proposal ?? null, target: next?.revision ?? null, reason, fingerprint: key, exit: 0 } };
  }
  requireThat(key === fingerprint, "The reviewed decision changed. Preview again.");
  const at = new Date().toISOString();
  const decision = { action, reason, fingerprint, evidence, at };
  if (!next) return { status: "retired", draft, decision };
  if (status === "approved") history.push({ status: "retired", revision, ...decision });
  history.push({ ...next, status: "proposed", at });
  return { status: "approved", draft: next, decision: { ...decision, previous: revision } };
}
