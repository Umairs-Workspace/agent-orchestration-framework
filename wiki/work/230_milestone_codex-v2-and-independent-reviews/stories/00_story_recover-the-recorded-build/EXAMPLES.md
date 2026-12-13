# 230/00 · A direct code review clears the recorded build — example map

## R1 · Each build preserves its own change for later review
- E1 · Build B1 edits price.js after an unrelated local edit and adds price.test.js. After restart the review shows only B1's edits, even with automatic review off [proposed]
- E2 · Lane 7/2 merges B2 and closes while 7/3 changes stock.js. The recovered change contains B2's files and excludes stock.js [proposed]
- E3 · B3 fixes B2's rounding Blocker. Its reviewer receives the fix delta and that Blocker, while the original tests remain covered [proposed]

## R2 · The printed review command must identify the current build before launch
- E4 · Acceptance refuses 7/2 with code-review-missing. In a fresh process the printed command reviews B2 and its exact change without a handoff file [proposed]
- E5 · An old build B4 has no starting tree. Recovery explains how to capture another build and starts no reviewer [proposed]
- E6 · The operator built 7/4 by hand without a build run. Its clean hand review still satisfies acceptance [proposed]

## R3 · Only a valid verdict for the unchanged build clears code review
- E7 · After a clean review of B2, recording evidence, moving status and completing 7/3 leave 7/2 eligible for acceptance [proposed]
- E8 · Changing price.test.js after B2's review without a new run makes acceptance refuse 7/2 [proposed]
- E9 · A late clean report for B2 arrives after B3 starts. It cannot clear B3 or restore eligibility through B2 [proposed]

## Questions
