---
doc: retrospective
promotionFrom: 1
---
# 234 · Retrospective

### R1 · Check consumers of a changed control before the long run

- **Kind:** near-miss · **Area:** process · **Stage:** verify · **Owner:** product-owner · **Raised by:** regression · **Recurs:** 233/R1 · **Promoted to:** none
- **What happened:** A late change to the startup control brought a stale bundle build check into scope after longer suites were underway. AOF binds results to the tested content.
- **Why:** The expanded plan included the nine additional consumers but queued them alongside the long suites. A short assertion in one of those consumers could have exposed the drift first.
- **Lesson:** After a shared module changes recompute the affected suites and run newly identified architecture controls before launching the slower regression groups.
- **Refs:** ee7fe9da, 41ff4262, 160/FF-16004 and [verification](VERIFICATION.md).
