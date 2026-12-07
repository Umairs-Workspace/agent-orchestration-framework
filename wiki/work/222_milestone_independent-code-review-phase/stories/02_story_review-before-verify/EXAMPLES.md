# 222/02 · Example map

## R1 · Review each loop-built story before promotion

- E1 · The loop has a completed green continue build with no matching independent pass. When the reviewer completes a clean pass on that change, status history shows in-progress during review then a single transition to in-review before verify is eligible. [proposed]
- E2 · A build still has a failing required test. When the loop decides what to dispatch, it follows the existing build-to-green path and launches zero independent review sessions. [proposed]
- E3 · Two stories in a wave have distinct build changes. When one reviewer reports a Blocker and the other reports a clean pass, only the clean story reaches in-review and the fix brief names the blocked story. [proposed]

## R2 · Return reproduced Blockers to continue within the existing bounds

- E4 · The first review reports the same evidenced production defect through two lenses. When the loop admits a fix and continue corrects it, one Blocker reaches the maker and a fresh reviewer checks the fix before promotion. [proposed]
- E5 · The previous admitted fix had one Blocker and the delta review still reproduces one. When the loop evaluates the report, it records the non-decreasing-count halt with both counts and starts no further fix or verify. [proposed]
- E6 · The run has already consumed MAX_REVIEW_ROUNDS admitted fixes and the reviewer still finds a Blocker. When the shell evaluates the next fix, the existing hard-cap halt preserves the findings and prevents another fix. [proposed]
- E7 · The configured limit is one, the hard limit is three, and a delta review after one admitted fix reproduces one of the two previous Blockers. When the loop evaluates the strictly smaller count, it admits round two using the existing Blocker exception and records the original configured limit and new count. [proposed]

## R3 · Recover the precise review or fix still owed

- E8 · The loop stopped after recording a green build and before starting its reviewer. When the operator resumes the same loop, it starts the outstanding review once with the pinned model and does not rebuild. [proposed]
- E9 · The loop recorded the reviewer verdict, prior count and admitted fix but stopped before the maker ran. When the operator resumes twice, only one maker fix is admitted for that verdict and its original round and prior Blocker count are retained. [proposed]
- E10 · A clean matching verdict is durable but the process stopped before the status write. When the operator resumes the loop, it completes the in-review handoff once without a new build or paid review. [proposed]

## R4 · Deliver the phase through normal work update

- E11 · A fixture has the previous installed Claude and Codex workflow with operator-owned configuration. When the operator runs aof work update twice, the first update installs the review handoff and the second is idempotent with existing model choices preserved. [proposed]
- E12 · A disposable upgraded project selects a Claude review model and its build contains a reproducible seeded Blocker. When the loop builds, reviews, fixes and reviews again, the evidence shows distinct maker and reviewer sessions, the selected Claude review model, one admitted fix and in-review only after the clean delta pass. [proposed]
- E13 · A disposable upgraded project selects a Codex review model and its build contains a reproducible seeded Blocker. When the loop builds, reviews, fixes and reviews again, the evidence shows distinct maker and reviewer sessions, the selected Codex review model, one admitted fix and in-review only after the clean delta pass. [proposed]
