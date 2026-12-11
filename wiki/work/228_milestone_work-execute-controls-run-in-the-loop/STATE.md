---
doc: state
---
# 228 · The controls aof already built run inside the loop — State

## Progress

- Broken down into six stories (00–05) on 2026-12-09, contracts authored 2026-12-10 (`aof:refine 228 --all`).
- 00–02 built and reviewed to `in-review` on 2026-12-10 (`617fd494`); 03–05 on 2026-12-11 (`b3dbac3c`).
- Verified 2026-12-11 (`aof:verify 228`): the evidence, the findings and the accept decision are in
  [VERIFICATION.md](VERIFICATION.md).

## Decisions (graduated)

Every durable decision taken in flight now lives in an ADR or a record, and is not restated here:

- The ratchet's rules as amended at build (unclassified findings ride the result, a non-git project is
  `skipped`, the `in-progress -> done` edge is gated, both prompt versions carry the guidance) and at verify
  (a renumber re-keys the snapshot): ARCHITECTURE ADR-001 §1–§5.
- Every error-severity scoped-audit finding refuses `done`, with the no-register floor reported as
  `explained` (the operator's option 2, 2026-12-10): ADR-002 "Amended at build".
- The five business answers from the example maps (228/00 Q1, 228/01 Q1–Q2, 228/03 Q1, 228/04 Q1): each
  story's EXAMPLES.md, and ADR-001 and ADR-005 as amended.
- Tune and the acceptor are deleted on the measured verdict: 228/04's VERIFICATION.md and ADR-005.
- A hand-edited `.aof/controls/` record is judged by the lock's hash, and a stranded `.aof/loops/`
  registry is the error `registry-unmoved`: ADR-006 §4.

## Feedback (for retro)

Archived 2026-12-11 at the close. Its lessons graduated into [RETROSPECTIVE.md](RETROSPECTIVE.md) (R1–R4)
and each story's own `RETROSPECTIVE.md`. Its open items were triaged in VERIFICATION.md `## Findings`. The
full in-flight log is in git history at `b3dbac3c`.

## Verification

- [x] `@executable` suite green
- [x] Fitness functions green
- [x] `@manual` signed off
