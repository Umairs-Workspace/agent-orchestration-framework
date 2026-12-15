// 237 D4 — a fresh start records its declaration before its first act, so `aof work resume` finds it
// after any halt. The record rides a run's brief like every phase run's (53/ADR-004) and is completed
// at once, so it is never live. A scope with no single item, an item whose run is still open, or one
// another node's assignment holds keeps the earlier behaviour: its first act meets that and answers it.
const STEPS_ASIDE = new Set(["duplicate-run", "item-locked-by-assignment"]);
export async function recordLoopStart(item, declaration, { transitionRunStart, transitionRunComplete, node, now, options }) {
  if (item == null) return;
  const at = now == null ? {} : { now };
  let record;
  try {
    ({ record } = await transitionRunStart(item, { brief: { phase: "loop-start", loop: declaration }, node, ...at }, options));
  } catch (error) {
    if (STEPS_ASIDE.has(error?.code)) return;
    throw error;
  }
  await transitionRunComplete(item, { runId: record.runId, outcome: "done", ...at }, options);
}
