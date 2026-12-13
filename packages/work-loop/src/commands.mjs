// One package contributes loop orchestration and its four local phase drivers.
// The core registry retains ownership of routing, shared namespaces and collisions.
//
// 147/02 — `work:drive-repair` is the FOURTH phase driver, beside refine, build and verify: the
// session a lane halt is handed to. The loop never loads the session driver, so a repair session is
// reached exactly as the other three are — by spawning `aof work drive repair`.
//
// 229/04 — `work:start` (the front door that assesses and runs a plan) and `work:drive-assess` (the
// judgement session it drives) join the family the same way the review driver did.
// 229/05 — `work:stop` and `work:resume`, the lifecycle's other two verbs (ADR-006), join beside `work:start`.
export function createWorkLoopContribution({ loop, refine, build, verify, repair, review, decisionReview, assess, start, stop, resume }) {
  const commands = [loop, refine, build, verify, repair];
  const ids = ["work:loop", "work:drive-refine", "work:drive-build", "work:drive-verify", "work:drive-repair"];
  if (review !== undefined) { commands.push(review); ids.push("work:drive-review"); }
  if (decisionReview !== undefined) { commands.push(decisionReview); ids.push("work:drive-decision-review"); }
  if (assess !== undefined) { commands.push(assess); ids.push("work:drive-assess"); }
  if (start !== undefined) { commands.push(start); ids.push("work:start"); }
  if (stop !== undefined) { commands.push(stop); ids.push("work:stop"); }
  if (resume !== undefined) { commands.push(resume); ids.push("work:resume"); }
  if (commands.some((command, index) => command?.id !== ids[index])) {
    throw new TypeError("Work-loop contribution requires the loop and all four phase drivers.");
  }
  return Object.freeze({ name: "@aof/work-loop", commands: Object.freeze(commands) });
}

// A separate ordered group preserves the existing command enumeration during migration.
export function createTriggerContribution(trigger) {
  if (trigger?.id !== "work:trigger") {
    throw new TypeError("Work-loop trigger contribution requires work:trigger.");
  }
  return Object.freeze({ name: "@aof/work-loop", commands: Object.freeze([trigger]) });
}

export function createDispatchContribution(dispatch) {
  if (dispatch?.id !== "work:dispatch") {
    throw new TypeError("Work-loop dispatch contribution requires work:dispatch.");
  }
  return Object.freeze({ name: "@aof/work-loop", commands: Object.freeze([dispatch]) });
}
