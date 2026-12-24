// What the Codex App Server says, reduced to facts a caller can record. Both functions are pure and
// know nothing about run records: the adapter uses them on the wire, and `@aof/execution/runtime-events`
// uses the review reducer again when it folds the same facts into a run's observation.
//
// They lived in `@aof/execution/runtime-events` until the agent gateway was split out.
const named = value => typeof value === "string" && value.length > 0;
const count = value => Number.isSafeInteger(value) && value >= 0;
const error = () => Object.assign(new Error("Native observation requires attributable metadata"), { code: "runtime-observation-invalid", status: 400 });

// Observation state is not a permission cache. Only native terminal facts carry decisions.
export function reducePermissionReviews(reviews = [], event) {
  if (!named(event.reviewId) || !["inProgress", "approved", "denied", "timedOut", "aborted"].includes(event.status)
    || !["command", "execve", "writeStdin", "applyPatch", "networkAccess", "mcpToolCall", "requestPermissions"].includes(event.actionType)
    || (event.targetItemId !== null && !named(event.targetItemId)) || !count(event.startedAtMs)
    || (event.status !== "inProgress" && (!count(event.completedAtMs) || event.completedAtMs < event.startedAtMs || event.decisionSource !== "agent"))) throw error();
  const row = Object.fromEntries(["reviewId", "targetItemId", "actionType", "status", "startedAtMs", "completedAtMs", "decisionSource"]
    .filter(key => Object.hasOwn(event, key)).map(key => [key, event[key]]));
  const prior = reviews.find(value => value.reviewId === row.reviewId);
  if (prior) {
    if (["targetItemId", "actionType", "startedAtMs"].some(key => prior[key] !== row[key])) throw error();
    if (row.status === "inProgress" && prior.startObserved) return reviews;
    if (prior.status !== "inProgress" || prior.observationState !== "pending") {
      const same = Object.keys(row).every(key => prior[key] === row[key]);
      if (!same) throw error();
      return reviews;
    }
    if (row.status === "inProgress") return reviews;
  }
  const observationState = row.status === "inProgress" ? "pending" : "observed-completion";
  return [...reviews.filter(value => value.reviewId !== row.reviewId), { ...row, observationState,
    startObserved: prior?.startObserved ?? row.status === "inProgress" }];
}

export function normalizeCodexActivity(method, params, sessionId, turnId, at) {
  if (!named(sessionId) || !named(turnId) || params?.threadId !== sessionId || params.turnId !== turnId) return null;
  let kind = null;
  if (method === "item/agentMessage/delta" && named(params.delta)) kind = "text";
  if (["item/started", "item/completed"].includes(method)) {
    if (params.item?.type === "agentMessage" && named(params.item.text)) kind = "text";
    if (["commandExecution", "fileChange", "mcpToolCall", "dynamicToolCall", "webSearch", "imageView"].includes(params.item?.type)) kind = "tool";
  }
  return kind == null ? null : { kind, sessionId, turnId, at };
}
