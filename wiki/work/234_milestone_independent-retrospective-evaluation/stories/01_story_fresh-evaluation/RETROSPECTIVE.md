---
doc: retrospective
promotionFrom: 1
---
# 234/01 · Retrospective

### R1 · Verify provider options on the execution path

- **Kind:** near-miss · **Area:** process (test) · **Stage:** build · **Owner:** developer · **Raised by:** live demonstration · **Promoted to:** none
- **What happened:** The stand-ins passed and the installed CLI accepted the flags with help. The first two real fictional cases returned incomplete because the CLI rejected an unknown feature during execution.
- **Why:** Help returned before execution validated the feature list. The stand-in checked the arguments it received without validating their availability.
- **Lesson:** Exercise a small fictional request against a real provider and check the structured result before relying on process stand-ins.
- **Refs:** Build 20261216T235421003Z-0000, recapture 20261217T000319041Z-0001, E4 in VERIFICATION.md and clean review 20261217T001841270Z-0002.
