# 230/07 · An orchestrated build can delegate work within a single story — example map

## R1 · One story keeps one build owner

- E1 · Only 230/05 is ready. Its owner can hand off tests for a settled interface while implementing it locally. 230/06 waits and no second build starts. [proposed]
- E2 · A direct build of 230/05 can delegate a broad read-only search without running a milestone walk. [proposed]
- E3 · A loop assigns 230/05 to a worktree. Its session can use a helper there and leaves all lane scheduling to the loop. [proposed]

## R2 · The session weighs independent work within the effective mode and available capacity

- E4 · With v2 defaults and one helper slot free, separate test and implementation files still depend on the same unresolved return type. The owner keeps the work inline. [proposed]
- E5 · With two available helper slots, an explicit --solo still keeps an independent search inline. [proposed]
- E6 · A Codex launcher accepts task names alone. The configured standard tier stays unused even for a large independent test suite. [proposed]

## R3 · The build owner verifies results and accounts for helper use

- E7 · A standard helper reports 12 passing tests. The owner reproduces one failure and leaves the task unchecked. [proposed]
- E8 · A light helper finds three callers. The Codex report credits the search, labels interactive review as inline self-review and leaves independent review to a fresh session. [proposed]

## Questions
