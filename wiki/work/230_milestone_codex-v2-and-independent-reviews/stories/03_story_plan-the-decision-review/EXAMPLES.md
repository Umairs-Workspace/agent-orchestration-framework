# 230/03 · An operator can choose a decision reviewer and resume with the same settings — example map

## R1 · Assessment schedules one budgeted review when the enabled owner has decisions
- E1 · Milestone 7 has review enabled and no plan. ADR-001 appears at Decide and assessment adds one review between refine and build [proposed]
- E2 · At refine close 7/2 and 7/3 share the current clean result for 7. Reassessment owes no second attempt [proposed]
- E3 · A plan gives decision review zero attempts. Controls check identifies the unusable budget [proposed]

## R2 · Operators can preview and suppress launch without clearing the obligation
- E4 · With review off, an unqualified --model sonnet leaves standalone story 8 on its usual plan [proposed]
- E5 · A one-run --model decision-review=opus enables review for 8. Its dry run shows review deferred until a decision exists [proposed]
- E6 · A required review of D1 on 8 survives --no-decision-review. The handoff explains the outstanding review and how to run it [proposed]

## R3 · Resolve each reviewer setting from the plan, flags, project and refine in that order
- E7 · A plan selects sonnet over a flag selecting opus. Flag effort high beats project effort medium and the reviewer runs on Claude [proposed]
- E8 · Refine uses Claude sonnet. With only runtime codex set for review, the reviewer takes the advertised Codex default [proposed]
- E9 · A plan pins Claude and a flag supplies a Codex model. The operator sees the conflict before launch [proposed]

## R4 · Resume preserves the recorded choice and outstanding work for that revision
- E10 · After one of three attempts on 7, the project switches to Codex. Resume still shows the recorded Claude reviewer with two attempts left [proposed]
- E11 · A paused run for 8 suppressed launch. Resume keeps it suppressed and a fresh start still sees the obligation for D1 [proposed]
- E12 · A declaration predating decision review resumes its original phases without inventing a reviewer [proposed]

## Questions
