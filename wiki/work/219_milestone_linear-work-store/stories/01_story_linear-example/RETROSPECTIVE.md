---
doc: retrospective
promotionFrom: 1
---
# 219/01 · A Linear project supplies the mapped reads, guarded writes and its own sign-in — Retrospective

## R1 · The recording accepted queries Linear refuses

**Kind:** mistake (recurring) · **Area:** process (testing) · **Stage:** build · **Owner:** developer · **Raised by:** product owner (live run) · **Promoted to:** none

- **What happened:** every recorded case passed. Live, the change feed's `issueRelations(filter:)` was refused with HTTP 400 on every poll after the first (F-04). Each projects page sat at Linear's 10,000-point query limit, and reads by ID ran out the app's hourly budget during software-factory's push (F-05).
- **Why:** the fake encoded the schema as RESEARCH read it. It had no argument check and no complexity price, so it accepted a filter Linear does not take, and a page of 50 cost it nothing.
- **Lesson:** 219/05 R1's lesson again: one live call of each new query shape before the story is done. The fake also refuses what the provider refuses and prices pages the way the provider does, so the case that would have caught it fails on the recording.
- **Refs:** milestone VERIFICATION F-04, F-05; 219 STATE (219/01 "tested against the recorded workspace only").

## R2 · A timestamp-filtered feed was never tested with a change that leaves the timestamp alone

**Kind:** near-miss (gap) · **Area:** code · **Stage:** verify · **Owner:** developer · **Raised by:** product owner (A1, live) · **Promoted to:** none

- **What happened:** the adapter folds relation timestamps into the revision, so a relation that leaves `updatedAt` alone still moves it. But the poll fetches projects by `updatedAt`, so a project whose only change is a dependency is never fetched, and the folding never runs (F-11). The fake already modelled the worst case, but no case added a project dependency and then polled.
- **Why:** the revision rule and the fetch filter were written and tested apart. The case matrix covered issue relations, which have their own feed, and not project relations, which do not.
- **Lesson:** when a feed filters on a timestamp, each change kind the revision tracks gets one case in which the change does not move that timestamp.
- **Refs:** milestone VERIFICATION F-11; this story's OUTCOME `## Gaps`.
