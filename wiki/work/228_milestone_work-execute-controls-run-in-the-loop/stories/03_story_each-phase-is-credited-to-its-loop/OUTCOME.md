# 228/03 · Each loop phase is credited to the loop it runs — Outcome

## Delivered

### The phase-to-loop table
`packages/work-loop/src/phase-loops.mjs` is the one home that maps phases to loop ids: build to `loop:build-to-green`, review to `loop:review-fix-rereview`, verify to `loop:verify-triage-accept`, with `loop:autonomous-cascade` as the shell. Each run's loop declaration carries its phase's id and names the shell as its `parent`.

### The execution record credits inner loops
`aof work controls record <ref>` shows the shell's engagement across the loop run, then one engagement per inner loop that ran, so build and review no longer read "declared, never ran" on a looped item.

### Earlier runs keep their history
A run recorded before the table credits only the cascade, and the record renders it exactly as before (the 198 golden).

## Assumptions

- **The run was minted through `declarationFor`** — a mint that bypassed the table's lookup would carry no inner id, and review and repair rows are pinned only at the declaration seam.

## Gaps

### An inner engagement's ceiling comparison
- **Status:** open
- **Discharge condition:** an inner engagement is compared only against a ceiling counted in the same unit as its cycles, or carries no comparison.
An inner engagement's `cycles` is the shell's per-phase cycle count, but its ceiling is the inner loop's own bound (build-to-green's `buildNoProgressRounds`, 2 by default), so a third build cycle would render "over the bound" when no no-progress limit was reached.
