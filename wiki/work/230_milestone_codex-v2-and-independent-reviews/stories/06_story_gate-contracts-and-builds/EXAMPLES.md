# 230/06 · Refinement pauses before contracts and every build checks the current review — example map

## R1 · Decide pauses before the first contract when review is owed
- E1 · The intake plan for 7 has no review step. Decide adds ADR-003 and the opted-in cascade pauses before writing tasks [proposed]
- E2 · Standalone 8 starts directly at formulation with D1 and no plan. The handoff names 8 and waits for review [proposed]
- E3 · A suppressed review of 7 leaves the obligation visible and starts neither a reviewer nor a contract writer [proposed]

## R2 · Resume continues only unfinished work covered by current evidence
- E4 · Revision A clears once for 7. A restart after 7/01 continues with 7/02 without replaying Decide or rewriting 7/01 [proposed]
- E5 · Formulation adds D2 after the first review. Work that depends on D2 waits for a new review [proposed]
- E6 · Two sibling stories reach the same checkpoint at once. The owner spends one attempt for both [proposed]

## R3 · Every build route requires current clearance from the decision owner
- E7 · A direct build of 7/02 lacks the parent review. The refusal names 7 and the exact recovery command [proposed]
- E8 · A reasoned skip clears revision A through the pause and dispatch but an ADR changes in the resumed lane. The builder makes no edit [proposed]
- E9 · Finding F2 is parked on 7. A child build displays the question and answer command without starting another review [proposed]

## R4 · Installed prompts preserve the lifecycle across versions and runtimes
- E10 · After work update, both prompt versions declare build purpose and distinguish decisions made during refine, build and verify [proposed]
- E11 · With review off, an existing ADR costs no session. With review enabled and no decisions, refinement continues without one [proposed]
- E12 · An installed cross-runtime cascade keeps one choice, restarts, returns another and reviews the revision once before building [proposed]

## Questions
