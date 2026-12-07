---
doc: state
updated: 2026-12-07
---
# 219 · Linear work store — State

## Progress

- 2026-12-04: framed and refined into five stories (00–04), contracts authored, and 00, 01, 02, 03
  and 04 built and reviewed solo. Verify round 1 accepted 00, 02 and 04. 01 and 03 waited on a
  Linear workspace.
- 2026-12-05: 05 (`aof work board init`) added at the operator's request after setting
  software-factory up on Linear by hand, and built. 06–09 refined: documents on the board, the
  initiative and Repo label, completion, and software-factory's migration. 219/03 E9 migrated
  software-factory's stream to VoiceVox (F-02 found and fixed).
- 2026-12-06: 06, 07 and 08 built. Verify passes two to seven ran with the operator's live runs on
  VoiceVox and found F-03 to F-10, all blockers fixed and checked live. 05, 08, 07, 01 and 06
  accepted. Gate run 1 at `6d6ff1be` was red on two stale controls, both fixed. The operator
  stopped the second run.
- 2026-12-07: the verifier ran 03 E7 live and found F-12, fixed and checked live. 03 accepted after
  E8 passed in the daemons' environment. 09 accepted with E6 carried as an open gap, since
  software-factory's milestone 00 is still in progress. The milestone was accepted on
  `--gate-override`.
- [x] `00_story_compare-guard` — accepted 2026-12-04
- [x] `01_story_linear-example` — accepted 2026-12-06 (F-04, F-05, F-12 fixed as tasks 05–07)
- [x] `02_story_stream-publication` — accepted 2026-12-04
- [x] `03_story_linear-conformance` — accepted 2026-12-07
- [x] `04_story_control-only-boards` — accepted 2026-12-04
- [x] `05_story_board-init` — accepted 2026-12-06
- [x] `06_story_board-documents` — accepted 2026-12-06 (F-08, F-09 fixed as tasks 05–06)
- [x] `07_story_product-and-repo` — declined once (F-03), fixed with F-06, accepted 2026-12-06
- [x] `08_story_completion-clears-board-documents` — accepted 2026-12-06
- [x] `09_story_board-only-migration` — accepted 2026-12-07, E6 open (OUTCOME)

## Decisions (graduated)

- The version-1 board definition is generalised additively, and a board that cannot refuse a
  stale write declares `guard: compare` and is guarded by AOF's read before each write and its
  poll's write windows (ADR-001, ADR-002).
- AOF's stream maps onto one Linear team, and each node signs in with the OAuth app's
  client-credentials grant; only control nodes hold the credentials (ADR-003, ADR-004; 219/01 Q1, Q6).
- An existing stream is published through the publication journal (ADR-005). Board templates ship
  with AOF and `aof work board init` connects a project to one (ADR-006).
- A board may hold the documents. wiki/work keeps the rest, and bases keep the board's read-back,
  so a teammate's edit arrives in AOF's style (ADR-007, amended for F-08).
- A product is an initiative, and each repo reads only its own items through "Repo/<repo>". The
  link journal is named by the definition's `identity`, and init adopts linked items (ADR-008,
  amended for F-06).

## Archived

The build blow-by-blow, the per-story decisions and the `## Feedback (for retro)` notes have
graduated. The lessons are in `RETROSPECTIVE.md` (R1–R3) and in the retrospectives of stories 01,
02, 03, 05, 06, 07 and 08. The evidence is in VERIFICATION and in 219/01's VERIFICATION (A1–A5).
The open follow-ups are in OUTCOME's Gaps and in VERIFICATION's F-07, F-10 and F-11. The full
pre-compaction text is in git at `f6c2da42`.

## Verification

- [x] Every story's `@executable` scenarios are green, including the `@bug` scenarios for F-03 to F-12
- [x] FF-21901, FF-21902, FF-21903 and FF-21904 are green, each with a red probe
- [x] `@manual` live evidence on VoiceVox: A1–A5, 03 E7–E9, 05 task 05, 06 task 04, 07 task 03, 09 E1–E5 and E7
- [ ] `@uat` 219/09 E6 — open, waiting on software-factory's milestone 00 (OUTCOME)
- [ ] Milestone regression gate: run 1 red at `6d6ff1be` on two stale controls, fixed at `572f7073`; accepted on `--gate-override` (REGRESSION.md)
