// 228/03 (ADR-004 §1) — THE PHASE-TO-LOOP TABLE: which registry loop each phase the shell runs is.
//
// It replaces 102/01's single `SHELL_LOOP_ID` literal, which stamped `loop:autonomous-cascade` (now `loop:plan-cascade`) on
// every run whatever its phase, so the execution record could only ever credit the cascade and
// `build-to-green` / `review-fix-rereview` always read "declared, never ran" (228 RESEARCH R8).
//
// ONE HOME (FF-22804). The shell's `declarationFor` reads this table, and the drift check reads the
// same binding through the application — never a second spelling of an id. Every id here must
// resolve to a `kind: loop` record in `packages/acd/assets/controls/`; the engine never checks that
// (it reads no registry), the arch test does.
//
// `verify` is in the table because it is the same defect in the same table (ADR-004 §1, 228/03
// EXAMPLES Q1). `loop-start`, `refine` and `repair` are the shell's own work, so they declare the shell itself.

// The loop the shell itself IS — its own constant, so remapping a phase row can never move it (the
// application binding and every suite that imports `SHELL_LOOP_ID` keep resolving, ADR-004 §1, Q4).
export const SHELL_LOOP_ID = "loop:plan-cascade";

export const PHASE_LOOPS = Object.freeze({
  "loop-start": SHELL_LOOP_ID,
  refine: SHELL_LOOP_ID,
  build: "loop:build-to-green",
  review: "loop:review-fix-rereview",
  verify: "loop:verify-triage-accept",
  repair: SHELL_LOOP_ID,
});

// phaseLoop(phase) → { id, parent } — the two declaration keys for one phase. `parent` is the shell
// when the phase runs an inner loop and `null` when the phase IS the shell (ADR-004 §2). A phase the
// table does not name is the shell's own work: the shell never refuses to mint over a reporting key.
export function phaseLoop(phase) {
  const id = Object.hasOwn(PHASE_LOOPS, phase) ? PHASE_LOOPS[phase] : SHELL_LOOP_ID;
  return Object.freeze({ id, parent: id === SHELL_LOOP_ID ? null : SHELL_LOOP_ID });
}
