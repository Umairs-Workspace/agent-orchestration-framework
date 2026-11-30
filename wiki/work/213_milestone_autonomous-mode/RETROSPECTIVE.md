---
doc: retrospective
promotionFrom: 1
---
# 213 · Autonomous mode — Retrospective

## R1 · Assert the final stop and the persisted ask in the live worker check

**Kind:** mistake · **Area:** contract · **Stage:** verify · **Owner:** verifier · **Raised by:** verifier · **Promoted to:** none

- **What happened:** The print story closed, the human story stayed in review and the live loop stopped exactly once. Its final line nevertheless offered an answer command for a deferred sign-off.
- **Why:** The shell fixture returned a completed verify drive. The live worker also received the instruction to emit the needs-input sentinel for a human sign-off, and its run remained open waiting for a reply.
- **Lesson:** In the sign-off-only case, inspect the final stop, the sign-off count and the open-question state together. Keep the separate case in which a genuine policy question needs an answer.
- **Refs:** VERIFICATION.md F-01 and 213/07 task 00.

## R2 · Include inventories that read the tree in scoped verification

**Kind:** near-miss · **Area:** contract · **Stage:** verify · **Owner:** verifier · **Raised by:** verifier · **Promoted to:** none

- The individual behaviour checks passed while the doctor-module roster, runtime fragment roster, milestone-template list and test-directory ceilings still described an earlier tree. The Git wrapper’s source fingerprint also needed review after edits elsewhere in the loop module.
- When a feature adds a lane, template, scoped fragment or test file, run the inventory that enumerates it alongside the feature suite. Compare a changed runtime fingerprint against the specific audited invocation before updating it.
- This repeats the tree-inventory lesson from milestone 135. The four corrected suites passed 60 focused cases before the confirming whole-tree run. See the whole-tree section of VERIFICATION.md.
