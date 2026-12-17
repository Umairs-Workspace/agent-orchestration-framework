---
doc: retrospective
promotionFrom: 1
---
# 240/01 · Retrospective

### R1 · Check write boundaries on repair as well as creation

- **Kind:** near-miss · **Area:** security · **Stage:** build · **Owner:** developer · **Raised by:** independent review · **Promoted to:** none
- **What happened:** With an existing lock and an external work directory, a rerun filled a missing memory setting.
- **Why:** The directory check lived inside the first-install branch. The config writer served both branches.
- **Lesson:** Check shared preconditions before branching. Exercise repair with an intact manifest and one missing setting, and compare the original files after refusal.
- **Refs:** 240/01 E3, independent review 20261217T183032008Z-0001, clean recheck 20261217T183502323Z-0003.
