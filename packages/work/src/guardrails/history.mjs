import { digest, requireThat, validateProposal } from "./proposal.mjs";

export const approved = new Set(["approved", "verified", "failed"]);

export function parse(text) {
  requireThat(text !== null, "Missing guardrail JSON file.");
  try { return JSON.parse(text); }
  catch { requireThat(false, "Invalid guardrail JSON."); }
}

export function decisionKey(history, action, reason, source, evidence, target) {
  return digest({ action, history, target, reason, source, evidence });
}

// Only a full prefix of the reviewed history can support a later decision.
// A replacement also retires the active rule in the same atomic write.
function validateDecision(history, index, source, guidance) {
  const event = history[index];
  const { action, reason, fingerprint, revision, evidence, previous } = event;
  const invalid = "Invalid guardrail revision decision history.";
  requireThat(guidance && typeof reason === "string" && reason.trim() && fingerprint && evidence, invalid);
  if (event.status === "retired") {
    if (action === "retire") {
      requireThat(fingerprint === decisionKey(history.slice(0, index), action, reason, source, evidence), invalid);
    } else {
      const approval = history[index + 2];
      requireThat(approval?.status === "approved" && approval.previous === revision &&
        approval.action === action && approval.fingerprint === fingerprint && approval.reason === reason, invalid);
    }
    return;
  }
  const predecessor = history[index - 2];
  requireThat(event.status === "approved" && ["replace", "rollback"].includes(action) &&
    history[index - 1]?.status === "proposed" && history[index - 1].evidence === evidence &&
    predecessor && predecessor.revision === previous && ["retired", "reverted"].includes(predecessor.status), invalid);
  const replaced = predecessor.fingerprint === fingerprint;
  const prefix = history.slice(0, index - (replaced ? 2 : 1));
  requireThat((action !== "replace" || replaced) &&
    fingerprint === decisionKey(prefix, action, reason, source, evidence, revision), invalid);
  if (action === "rollback") {
    requireThat(prefix.some(e => e.status === "approved" && e.revision === revision),
      "A rollback requires an earlier approval.");
  }
}

// Reconstruct the decision from the events so that a missing approval, an
// orphaned pass or an edited proposal cannot silently become protection.
export function readHistory(original, source, guidance = false) {
  const history = original === null ? [] : parse(original);
  requireThat(Array.isArray(history), "Invalid guardrail history.");
  let draft;
  let status = "unreviewed";
  for (const [index, event] of history.entries()) {
    requireThat(event?.revision, "Missing guardrail revision.");
    if (event.proposal) {
      const { proposal, before, toolchain, evidence, evaluation } = event;
      validateProposal(proposal, source, guidance);
      requireThat(!approved.has(status) && event.status === (!guidance && proposal.approach === "guidance" ? "open" : "proposed")
        && digest({ proposal, before, toolchain, evidence, evaluation }) === event.revision, "Invalid guardrail revision.");
      draft = event;
    } else {
      const allowed = approved.has(status) ? ["verified", "failed", "reverted", "retired"] : ["deferred", "declined", "approved"];
      requireThat(draft && draft.revision === event.revision && !["declined", "reverted", "retired"].includes(status)
        && allowed.includes(event.status)
        && (event.status !== "retired" || guidance)
        && !(event.status === "approved" && !guidance && draft.proposal.approach === "guidance")
        && !(guidance && ["verified", "failed"].includes(event.status)),
        "Invalid guardrail decision history.");
    }
    if (event.status === "retired" || event.action || event.previous || event.fingerprint) {
      validateDecision(history, index, source, guidance);
    }
    status = event.status;
  }
  return { history, status, draft };
}
