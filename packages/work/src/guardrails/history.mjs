import { digest, requireThat, validateProposal } from "./proposal.mjs";

export const approved = new Set(["approved", "verified", "failed"]);

export function parse(text) {
  requireThat(text !== null, "Missing guardrail JSON file.");
  try { return JSON.parse(text); }
  catch { requireThat(false, "Invalid guardrail JSON."); }
}

// Reconstruct the decision from the events so that a missing approval, an
// orphaned pass or an edited proposal cannot silently become protection.
export function readHistory(original, source, guidance = false) {
  const history = original === null ? [] : parse(original);
  requireThat(Array.isArray(history), "Invalid guardrail history.");
  let draft;
  let status = "unreviewed";
  for (const event of history) {
    requireThat(event?.revision, "Missing guardrail revision.");
    if (event.proposal) {
      const { proposal, before, toolchain, evidence, evaluation } = event;
      validateProposal(proposal, source, guidance);
      requireThat(!approved.has(status) && event.status === (!guidance && proposal.approach === "guidance" ? "open" : "proposed")
        && digest({ proposal, before, toolchain, evidence, evaluation }) === event.revision, "Invalid guardrail revision.");
      draft = event;
    } else {
      const allowed = approved.has(status) ? ["verified", "failed", "reverted"] : ["deferred", "declined", "approved"];
      requireThat(draft && draft.revision === event.revision && status !== "declined" && status !== "reverted"
        && allowed.includes(event.status)
        && !(event.status === "approved" && !guidance && draft.proposal.approach === "guidance")
        && !(guidance && ["verified", "failed"].includes(event.status)),
        "Invalid guardrail decision history.");
    }
    status = event.status;
  }
  return { history, status, draft };
}
