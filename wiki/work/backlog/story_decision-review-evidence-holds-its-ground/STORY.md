---
type: story
number:
slug: decision-review-evidence-holds-its-ground
title: "Decision review evidence counts only what the coordinator minted, and a relabelled choice stays reviewed"
status: not-started
owner: product-owner
created: 2026-12-14
updated: 2026-12-14
schema: 1
aofVersion: 0.1.0
---
# Decision review evidence counts only what the coordinator minted, and a relabelled choice stays reviewed

## User story

As **the operator who relies on decision review before contracts are written**,
I want **a clean decision verdict to count only when the coordinator started that review, and a
choice that was once reviewed to stay in review when a later entry relabels it**,
so that **a session with a shell cannot replace findings I have not yet answered with a clean re-roll
on a reviewer I never chose, and cannot move a reviewed design choice out of review by changing its
Stage.**

## Tasks

## Notes

**Update on 2026-12-14.** 230/04 task 12 addressed F-17 on the public command and
admission paths in `3960b5b3`. Keep the original report below for context. The security review reopened F-18. Story 230/05 task 06 now preserves reviewed
membership after a stage change. F-21 remains deferred. Direct edits to stored records are outside the trust boundary in ADR-009.

Deferred from [230's verification](../../230_milestone_codex-v2-and-independent-reviews/VERIFICATION.md#findings)
as two Non-blockers. Both need a session to act against its instructions, which 230's SECURITY.md
places inside existing operator and workspace trust.

- **m230/F-17 — forged review runs and a later clean result.** `aof work run-start` persists a
  `--brief` naming `phase: "decision-review"` and a self-chosen `decisionReview` choice
  (`packages/work/src/commands/run-start.mjs`). The direct drive hands such a run to the decision
  driver, which never requires `brief.coordinated`. `decisionSubject` (`packages/work/src/plan-store.mjs`)
  takes the newest clean, settled result for the revision as coverage, even when an earlier findings
  report for the same revision was never answered. The coordinator also pins its reviewer choice and
  attempt count from any earlier run brief. Discharge: evidence and pinned choices come only from
  coordinator-minted runs, and the newest complete report for a revision is authoritative.
- **m230/F-18 — relabelling removes a reviewed choice.** An entry relabelled to `Stage: build` or
  `verify` leaves membership (`packages/work/src/decision-review.mjs`, `operational`). The revision
  changes and review is owed, which satisfies 02/task 01 E6's weaker branch. The next reviewer sees
  only the remaining members, and nobody is shown the removal. After one clean review the choice is
  outside review for good. 230 ADR-003 says a later stage cannot remove a previously reviewed choice
  by relabelling it. Discharge: a previously reviewed ID stays a member whatever its later Stage, or
  each removal is shown to the reviewer and needs the operator's explicit disposition.
- **m230/F-21 — a finished review waits 15 minutes.** When the reviewer's last message lacks the
  completion sentinel, `aof work drive decision-review` returns only at the idle fallback
  (`COMPLETION_IDLE_MS`, 15 minutes), though its report was valid on disk within seconds. Measured
  live: report written 14:31:58Z, CLI returned 14:47:01Z. Discharge: the driver settles as soon as a
  valid report for its run exists, or the reviewer prompt makes the sentinel reliable.
