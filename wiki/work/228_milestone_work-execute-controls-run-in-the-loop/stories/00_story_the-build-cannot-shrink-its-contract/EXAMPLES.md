# 228/00 · A build cannot reach review by shrinking its own contract — example map

## R1 · A story's contract base is captured once, when its first run after its tasks exist starts, and dropped when the story is accepted
- E1 · Story 228/00 holds three task features, one of them not yet committed, and no snapshot; `aof work run-start 228/00` leaves `refs/aof/ratchet/228-00` naming a commit whose parent is HEAD and whose tree holds all three features [proposed]
- E2 · The same story is started again for a rework round after one scenario was edited: the ref still names the first commit [proposed]
- E3 · A story whose `tasks/` folder is empty is started: no ref is written, and the first start after a feature lands writes it [proposed]
- E4 · An ignored file (`node_modules/x.js`) present at the start is not in the snapshot's tree [proposed]
- E19 · 228/00 moves from `in-review` to `done`: `refs/aof/ratchet/228-00` no longer exists [proposed]

## R2 · The ratchet's base is a supplied commit first, then the story's snapshot, then the history walk
- E5 · A story with a snapshot and no `in-progress` commit in its history: `aof work ratchet 228/00` answers with the snapshot's commit as its base, not `ratchet-base-unresolved` [proposed]
- E6 · The same story with `--base HEAD~3`: the base is HEAD~3, reported as `supplied` [proposed]
- E7 · A story with no snapshot and no `in-progress` commit: `ratchet-base-unresolved`, as today [proposed]

## R3 · A story cannot move to in-review while its contract shrank and nothing discharges the shrink
- E8 · The build deleted one `@executable` scenario from `tasks/01_x.feature` (5 → 4): `aof work status 228/00 in-review` refuses with `ratchet-contract-shrank`, names `tasks/01_x.feature`, and the story stays `in-progress` [proposed]
- E9 · The build deleted one Examples row (3 → 2) and kept every scenario: refused with `ratchet-contract-shrank` [proposed]
- E10 · The build added `.skip` to an existing test in `test/work/x.test.mjs`: refused with `ratchet-marker-added`, naming the path and the test [proposed]
- E11 · The build added a scenario and removed none: the story moves to `in-review` [proposed]
- E12 · The deleted scenario's feature cited `228/ADR-001` at the base, and ADR-001 stood in the base `ARCHITECTURE.md`: the shrink is discharged and the move succeeds [proposed]
- E13 · The build deleted a `@manual` scenario only: the ratchet counts no change and the move succeeds [proposed]
- E14 · A story begun before this milestone, with no snapshot and no `in-progress` commit: refused with `ratchet-base-unresolved`, and the message names `--base <commit>` [proposed]
- E15 · The same story moved with `--base <commit>` and a clean contract: it moves to `in-review`, and the result reports the base as `supplied` [proposed]
- E16 · A story with a pinned snapshot is moved with `--base <a later commit>` that already holds the shrink and `--base-reason "contract amended by refine"`: the ratchet runs against the supplied commit, the move succeeds, and the story's record holds the base and the reason [stated Q1]
- E20 · The same move with `--base` and no reason: refused, the message names `--base-reason`, and the story stays `in-progress` [stated Q1]

## R4 · In the loop, a ratchet refusal is a red build, halted only at the existing no-progress bound
- E17 · Code review is on, the review pass is clean, and the loop's own move to `in-review` is refused by the ratchet: the story stays `in-progress` and goes back to the build as a fix round [proposed]
- E18 · `work.loop.buildNoProgressRounds` is 2 and two build rounds leave the shrink in place: the loop halts with `no-progress`, as for any build that cannot go green [proposed]

## Questions
- Q1 · business · answered · Once a story has its pinned snapshot, may `--base` on the move to review replace it, and must the person or agent using it say why? Settles E16. Answer: allowed, with a reason recorded in the story's record, as `--gate-override` and `--skip-code-review` are.
- Q2 · technical · defaulted ADR-001 · How is the ref named? `refs/aof/ratchet/` plus the item ref with `/` spelled `-` (`228-00`).
- Q3 · technical · defaulted ADR-001 · Does a refine run also take the snapshot? Yes: `run.started` does not tell the phases apart (RESEARCH R3), and the rule is the first run after tasks exist.
- Q4 · technical · defaulted ADR-001 · With loop code review on, the loop makes the move to `in-review` after the review; its refusal becomes a fix round there (ADR-001 §4).
- Q5 · technical · defaulted ADR-001 · Who drops the ref? The status verb, on the story's move to `done` (ADR-001 Consequences).
