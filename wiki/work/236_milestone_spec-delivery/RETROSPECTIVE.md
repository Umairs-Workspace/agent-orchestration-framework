---
doc: retrospective
updated: 2026-12-15
promotionFrom: 1
---
# 236 · Projects can mix spec and acceptance-criteria delivery by milestone — Retrospective

## R1 · Recheck the whole handoff after a shared contract changes

**Kind:** near-miss · **Area:** process · **Stage:** verify · **Owner:** developer · **Raised by:** verifier · **Promoted to:** none

- **What happened** — The CSV correction changed a decision after assessment and the next evidence submission was refused.
- **Why** — The decisions are inputs to the assessed revision.
- **Lesson** — Record the correction before reassessing and collect proof against the new revision before sign-off.
- **Refs:** 236 VERIFICATION.md E4, test/support/work/spec-delivery.mjs, 236/06 run 20261215T190157864Z-0000

## R2 · Choose regression coverage before running the gate

**Kind:** near-miss · **Area:** process · **Stage:** verify · **Owner:** developer · **Raised by:** verifier · **Promoted to:** none

- **What happened** — The whole-tree run expired after two hours without a verdict. The scoped review then identified 40 suites covering the delivery paths, consumers, controls and earlier failures.
- **Why** — The previous gate required a complete run even when the affected checks had been identified.
- **Lesson** — Choose the scope in SPEC before running tests. Keep the same checkout through acceptance, collect the named results once and check their content before launching more work. Use full coverage when the impact is unclear.
- **Refs:** 236 SPEC.md Testing, 236 REGRESSION.md, 236 VERIFICATION.md
