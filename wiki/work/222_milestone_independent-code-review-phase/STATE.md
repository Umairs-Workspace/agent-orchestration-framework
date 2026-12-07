---
doc: state
updated: 2026-12-07
---
# 222 · The loop runs an independent code review after continue, on either runtime, with its own model — State

## Progress

- 2026-12-06: framed from the operator's discussion after 221's sign-off. Stories 00–02 were refined,
  then 03 was added for verify's requirement.
- 2026-12-07: 00–03 built autonomously by the loop and reviewed solo. Verify accepted 00 and 01. It
  fixed F-01 and F-02, ran the paid live witnesses E12 (Claude reviewer) and E13 (Codex reviewer),
  which found blockers F-03 and F-04, fixed them as `@bug` tasks 02/04–05 and accepted 02. 03 was
  accepted next. The one regression gate at `282ed8f0` was red on 24 cases in five causes (F-06–F-10),
  all fixed at `975941ac` and green in targeted runs. The milestone was accepted on `--gate-override`.
- [x] `00_story_review-execution-plan` — accepted 2026-12-07
- [x] `01_story_independent-review-drive` — accepted 2026-12-07
- [x] `02_story_review-before-verify` — accepted 2026-12-07 (F-03, F-04 fixed as tasks 04–05)
- [x] `03_story_verify-requires-code-review` — accepted 2026-12-07

## Decisions (graduated)

- Code review is opt-in: `work.agents.codeReview` in settings, or `--model code-review=<model>[:<effort>]`
  on one loop run. It is a pinned `review` phase of the execution plan, and a resume keeps the recorded
  choice (ADR-001).
- The review is a loop phase after continue, not part of continue or verify, and it reuses
  `aof:review` through `aof work drive review`, cold on either runtime. The verdict comes only from its
  validated report (ADR-002).
- A loop-built story moves to in-review only through a clean independent pass. Blockers go back to the
  maker within the shared review bound (ADR-003).
- Code review is a story-level function. Once it is required, `done` refuses a story without a clean
  pass for its current change. A clean hand-run `aof:review` counts. Only the operator skips it, for one
  story, with a reason, through `aof:verify <story> --skip-code-review "<reason>"`. A loop run's
  `--no-code-review` exempts nothing that settings require (ADR-004).

## Archived

The build blow-by-blow and the `## Feedback (for retro)` notes have graduated. The lessons are in
`RETROSPECTIVE.md` (R1–R3) and in each story's own retrospective (00–03). The autonomous decisions are
D1–D26 in DECISIONS. The evidence is in VERIFICATION. The open follow-up is F-05 (OUTCOME's Gaps). The
full pre-compaction text is in git at `975941ac`.

## Verification

- [x] Every story's `@executable` scenarios are green, including the `@bug` scenarios for F-03 and F-04
- [x] FF-22201 and FF-22202 are green, each with a red probe
- [x] `@manual` live witnesses E12 and E13 ran on 2026-12-07 (VERIFICATION, Live acceptance)
- [x] Milestone regression gate: run 1 red at `282ed8f0`, fixed at `975941ac`; accepted on `--gate-override` (REGRESSION.md)
