// What a loop does with the coordinator's answer at a refine boundary (237 D1, D6). Pure: the loop
// shell holds the state and prints; this module only decides.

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
