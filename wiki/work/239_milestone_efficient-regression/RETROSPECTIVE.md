---
doc: retrospective
updated: 2026-12-16
promotionFrom: 1
---
# 239 · Retrospective

## R1 · Measure the decision across retries

**Kind:** near-miss · **Area:** process · **Stage:** verify · **Owner:** developer · **Raised by:** verifier · **Promoted to:** none

- **What happened** — A quick mixed benchmark and a slow command group described different work. Report first request through decision, identify incomplete work and keep subset figures separate.
- **Why** — A fixed sample can finish while broad CLI startup is contended. Timing only the last successful attempt also loses earlier waits.
- **Lesson** — Time the request through the decision, include every attempt and report exactly which inventory supplied each measurement.
- **Refs:** VERIFICATION.md § Measurement, ADR-003, run 20261216T003711015Z-0002
