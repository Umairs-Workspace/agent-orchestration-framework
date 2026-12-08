---
doc: state
updated: 2026-12-08
---
# 224 · A duplicate workspace id can be moved onto the canonical one — State

## Progress

- Framed 2026-10-30 at 175's verify, as TECH_DEBT item 4's part E.
- Refined 2026-12-07 (`aof:refine 224 --all`, solo): ADR-001 to ADR-007, FF-22401 to FF-22403 and
  four stories. The operator answered 224/01 Q1 (the newer row wins, a tie goes to the canonical id)
  and Q2 (event ids and run records stay as history).
- 2026-12-08: 00–03 built and reviewed solo. At verify the stories' suites were green and each FF
  was probed red. A pre-gate sweep was red on six cases, all 224's own (F-03 to F-08), each fixed.
  F-01 was fixed. E10 had named the Windows control node and a worker; at the operator's direction
  it was rewritten to this node and run live on a real duplicate seeded in the live stores. All
  four stories are accepted. One regression gate ran at `888051de`. It was red on F-09 alone,
  two test waits that lost to a macOS `node` boot stall (one carried from 222). Both were fixed,
  their units replayed green, and 224 was accepted on a recorded override.
- [x] `00_story_workspace-keyed-register` — accepted 2026-12-08
- [x] `01_story_rekey-sqlite-stores` — accepted 2026-12-08
- [x] `02_story_rekey-files-and-identity` — accepted 2026-12-08
- [x] `03_story_rekey-verb` — accepted 2026-12-08 (E10 run live on this node)

## Decisions (graduated)

- One register, `packages/mesh/src/workspace-keyed-places.mjs`, names every place keyed by
  workspace id with a disposition; the censuses keep it honest, the prune and the rekey read it and
  spell no list of their own (ADR-001, FF-22401 to FF-22403). The register gained a sixth kind,
  `work-record`, and a fourth plan-entry kind, `history`, in the build.
- A rekey is a plan of participants (projection, journal, files with the identity last), previewed
  by default and applied one store at a time; a store absent on the node plans nothing and is not
  created (ADR-002, F-01).
- A key held under both ids keeps the newer row, a tie goes to `--to`, and every loser is kept in
  `<meshRoot>/rekeys/<from>--<to>.json` (ADR-003).
- Live dispatch under the old id blocks the apply; settled history moves (ADR-004). The apply holds
  the launcher lock, and nodes are rekeyed one at a time, workers before the control (ADR-005).
- The identity moves last through the pin seam; no checkout is ever deleted, and a project
  configured only by a root `aof.config.json` is a blocker (ADR-006).
- Journal event ids and committed run records keep the old id as history (ADR-007).
- The rekey's engine loads only when the verb runs (FF-16004 at 773), and the SQLite participant is
  a declared writer of the fact tables it rewrites (m42-d5).

## Archived

The build blow-by-blow and the `## Feedback (for retro)` notes have graduated. The lessons are in
`RETROSPECTIVE.md` (R1–R3) and in each story's own retrospective (00–03). The evidence is in
VERIFICATION. The open follow-up is OUTCOME's one gap. The full pre-compaction text is in git at
`888051de`.

## Verification

- [x] `@executable` suite green
- [x] Fitness functions green (FF-22401, FF-22402, FF-22403), each with a red probe
- [x] `@manual` signed off: a real duplicate rekeyed on this node's live stores (224/03 task 02, E10)
- [x] Regression gate: red at `888051de` on F-09 alone, fixed and replayed green; accepted on a
  recorded override (REGRESSION.md)
