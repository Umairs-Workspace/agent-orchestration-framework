# 230/05 · The operator can keep or return each decision and recover after a stop — example map

## R1 · Recovery runs only the outstanding review within the owner's budget
- E1 · Milestone 7 has a checkpoint for revision A. The printed review command gets a clean result and hands back the unfinished refinement without starting a build [proposed]
- E2 · A malformed report used one of two attempts on standalone 8. A new process retries once and receives a clean report [proposed]
- E3 · Both attempts ended incomplete. Another resume reports the limit and a recovery route without launching a reviewer [proposed]

## R2 · The operator answers one finding at a time, even in autonomous mode
- E4 · Review r7 ends with findings F1 and F2. Only F1 is answerable on 7 until the operator keeps it with a reason [proposed]
- E5 · The operator answers parked F2, then the process stops before acknowledgement. Resume applies the answer once and retains the original report [proposed]
- E6 · A delayed answer to F1 arrives while F2 is open. F2 remains unanswered [proposed]

## R3 · Only returned choices go back to refine
- E7 · The operator keeps both findings on revision A with reasons. Refinement can continue without another review or a clean verdict [proposed]
- E8 · The operator returns D2 and keeps ADR-003. After the last answer refine supersedes only D2 and the fresh review honours the unchanged finding on ADR-003 [proposed]
- E9 · The question about ADR-003 now cites a different consequence. The operator sees it again [proposed]

- E12 · A reworded question on the same consequence retains the operator's reason [proposed]
- E13 · Two matches for the same concern require a fresh answer [proposed]

## R4 · Only the operator can skip one outstanding revision with a reason
- E10 · The operator skips revision A of 7 for a documented migration. Its parked question closes and the prior answer remains visible [proposed]
- E11 · Revision B replaces A while the skip is being recorded. Neither revision receives the requested exception [proposed]

## Questions
