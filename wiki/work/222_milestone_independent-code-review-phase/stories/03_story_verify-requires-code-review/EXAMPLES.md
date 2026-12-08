# 222/03 · Example map

## R1 · Refuse acceptance of a story owed a code review

- E1 · Settings carry `work.agents.codeReview` and story 05 has a green build with no code review. When the operator runs `aof:verify 05`, verify stops on `code-review-missing`, names the story and the remedy, and the story stays `in-review`. [proposed]
- E2 · Code review is off in settings, and the loop run that built story 05 had `--model code-review=opus:high`. When the operator runs `aof:verify 05` with no clean pass recorded, verify stops on `code-review-missing`. [proposed]
- E3 · Settings carry `work.agents.codeReview` and story 05 has a clean code review for its current change. When the operator runs `aof:verify 05`, acceptance proceeds as it does today. [proposed]
- E4 · Story 05 had a clean code review, then a later build changed it. When the operator moves it to `done` by hand with `aof work status 05 done`, the status verb refuses with `code-review-missing`, because the clean pass was for an earlier change. [proposed]
- E9 · Settings carry `work.agents.codeReview`, and the operator ran the loop that built story 05 with `--no-code-review`. When the operator runs `aof:verify 05`, verify stops on `code-review-missing`, because settings still require a code review. [confirmed]
- E10 · Settings carry `work.agents.codeReview`, and the operator built story 05 with `aof:teach`. When a clean `aof:review 05` has run on its current change and the operator runs `aof:verify 05`, acceptance proceeds as it does today. [stated Q1]

## R2 · Skip code review for one story with a recorded reason

- E5 · Story 05 owes a code review. When the operator runs `aof:verify 05 --skip-code-review "reviewed by hand in PR #41"`, the story is accepted and its record carries the reason. [proposed]
- E6 · Story 05 owes a code review. When the operator passes `--skip-code-review` with no reason, the status verb refuses and nothing is accepted. [proposed]
- E7 · Milestone 222 has stories owed a code review. When the operator runs `aof:verify 222 --skip-code-review "<reason>"`, verify refuses the flag on a milestone ref, names the stories that owe a code review, and accepts nothing. [proposed]
- E8 · An autonomous verify reaches story 05, which owes a code review. It sets the story aside, never passes the skip itself, and reports the story with the exact skip command at the end. [proposed]

## Questions

- Q1 · business · answered · When the operator builds a story themselves (`aof:manual` or `aof:teach`) and a clean `aof:review` follows, does that count as the story's code review at verify? Settles E10. Answer (operator, 2026-12-06): yes, it counts; `aof:review` records its clean verdict the way the loop's code review does.
- Q2 · technical · defaulted ADR-004 · Where is a skip's reason written? Into the story's record, as `--gate-override` writes its reason at the milestone door.
- Q3 · technical · defaulted ADR-003 · What is the story's "current change"? The reviewed build/change identity the loop's run records carry, so a later build makes an earlier clean pass stale.
- Q4 · technical · defaulted ADR-001 · What does the refusal name as the remedy for a story built outside the loop? `aof work drive review <story>`, the direct drive that resolves the same review model as the loop, or `--skip-code-review "<reason>"`.
