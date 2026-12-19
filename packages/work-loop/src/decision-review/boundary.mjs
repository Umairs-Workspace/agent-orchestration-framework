// The loop supplies register reads, review coordination and reporting. The boundary
// decides whether to continue, revise the owner or halt (237 D1, D6, D10).

const SETTLED = Object.freeze(["covered", "retained", "skipped", "deferred", "off"]);

// The revision an autonomous refine is about to revise, or null. That drive spends the decision
// review's attempts, not refine's cycle cap (D6).
export function revisingBefore({ autonomous, gate = null, answer = null }) {
  if (autonomous !== true) return null;
  if (answer?.state === "returned") return answer.revision;
  return gate?.returned.length ? gate.subject.revision : null;
}

// Whether the loop carries on past the answer. A return before refine always does; after refine
// only an autonomous loop carries its own return on (D1), unless the revise left the revision it
// was given unchanged, which halts rather than driving refine again (D6).
export function boundaryProceeds({ answer, after, autonomous, revising }) {
  if (SETTLED.includes(answer.state)) return true;
  if (answer.state !== "returned") return false;
  return !after || (autonomous === true && !(revising != null && answer.revision === revising));
}

// Share the same owner and revision across primary drives, parallel admission and
// settlement. A later revision can be reviewed even if the previous one was cleared.
export function createDecisionGate({ check, coordinate, autonomous, narrate, halt }) {
  const settled = new Map();
  const reroute = ref => ({ reroute: { act: "drive", ref, phase: "refine" } });
  async function gate(ref, { refine = false, after = false, revising = null, all = false, refusal = null } = {}) {
    const read = await check(ref);
    if (!read) return null;
    const { owner, revision, owed } = read.subject;
    if (settled.get(owner) !== revision) settled.delete(owner);
    if (settled.has(owner) && (owed || (refusal && (refusal.detail?.revision ?? revision) === revision))) {
      return { halt: await halt(owner, refusal?.message ?? read.message) };
    }
    if (!after && read.returned.length) {
      return refine && ref === owner ? { revising: revisingBefore({ autonomous, gate: read }) } : reroute(owner);
    }
    // Even an empty Decide turn records the cascade checkpoint.
    if (!after && !owed) return null;
    const answer = await coordinate(read, all);
    if (!boundaryProceeds({ answer, after, autonomous, revising })) {
      return { halt: await halt(owner, answer.message) };
    }
    await narrate(answer);
    if (answer.state === "returned") {
      return refine && !after && ref === owner ? { revising: revisingBefore({ autonomous, answer }) } : reroute(owner);
    }
    if (owed) settled.set(owner, answer.revision ?? revision);
    return { proceed: true };
  }
  async function refused(error, ref) {
    if (error?.code !== "decision-review-missing") throw error;
    const gated = await gate(error.detail?.owner ?? ref, { refusal: error });
    if (!gated) throw error;
    return gated;
  }
  return { gate, refused };
}
