---
doc: retrospective
---
# 227 · Retrospective

## R1 · Include the inventories that consume a new prompt or control

**Kind:** mistake · **Area:** process · **Stage:** verify · **Owner:** architect · **Raised by:** verifier · **Promoted to:** none

**What happened:** The focused rendering suites passed while the new v2 workflow was missing from the findings-ownership inventory. Adding a separate control file also exceeded the bundle directory’s existing ceiling. An edit to the configuration inspector invalidated its file-level audit fingerprints.

**Lesson:** When choosing checks for a prompt variant, inspect the tests that enumerate the shipped prompt files and the directory that owns its controls. An audited source-file change also needs the boundary scan. These checks found all three regressions before acceptance.

**Refs:** 227/F-01, F-02 and F-03 in [VERIFICATION.md](VERIFICATION.md).
