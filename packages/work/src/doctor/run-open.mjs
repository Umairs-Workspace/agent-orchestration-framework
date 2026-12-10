import path from "node:path";

// work:doctor — milestone 228 / story 02 (ADR-003, Consequences): THE RUN-OPEN-ON-DONE LANE. One pure
// `(snapshot) => Finding[]` group APPENDED to the engine's registry, in the shape the depends and
// loop-record lanes hold. It reads no disk: what the item's run store held arrives as snapshot data,
// read at the engine's one impure edge.
//
// IT REPORTS AND NEVER GATES. Every finding is a warning, carried as one module constant. A run left
// open on an accepted item is cleared by the next mint's sweep, not by any act an operator could do
// before the item's acceptance, so a lane that blocked on it would block on something nobody can clear.
// Its codes are a DIFFERENT frozen array from the controls', which is what makes them structurally
// unable to reach the loop's gate.
//
// WHAT "NOTHING FOUND" MAY MEAN. An item whose run store could not be read is reported as such and is
// never an empty list: a doctor that could not see the runs must not say they are absent.

export const RUN_OPEN_FINDING_CODES = Object.freeze([
  "run-open-on-done-item",
  "run-store-unreadable",
]);

const ADVISORY_SEVERITY = "warn";

const finding = (code, target, message) => ({ code, severity: ADVISORY_SEVERITY, path: target, message });

// `openRunsOnDone` is `null` for every item the engine did not look at (not done, or no runs/ folder),
// `{ runs: [{ runId, node }] }` for a store it read in full, and `{ unreadable: <reason> }` for one it
// could not read in full.
export function runOpenOnDoneItemLane(snapshot) {
  const findings = [];
  for (const item of snapshot.items ?? []) {
    const facts = item.openRunsOnDone;
    if (facts == null || item.dir == null) continue;
    const runsDir = path.join(item.dir, "runs");
    if (facts.unreadable != null) {
      findings.push(finding("run-store-unreadable", runsDir, `${item.ref}: the run store could not be read in full (${facts.unreadable}), so whether it holds a running run is unknown`));
      continue;
    }
    for (const run of facts.runs ?? []) {
      findings.push(finding("run-open-on-done-item", runsDir, `${item.ref} is done but run ${run.runId}${run.node ? ` (node ${run.node})` : ""} is still running — the next run-start reclaims it once it is stale`));
    }
  }
  return findings;
}
