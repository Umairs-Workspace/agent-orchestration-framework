---
type: milestone
delivery: acceptance-criteria
number: 241
slug: guardrail-adoption-and-recovery
title: "Guardrail adoption and recovery"
status: in-progress
owner: product-owner
created: 2026-12-18
updated: 2026-12-18
depends: []
schema: 1
aofVersion: 0.1.0
---
# 241 · Guardrail adoption and recovery

## Objective

Recover a real project’s unfinished guardrail across checkouts and demonstrate its effect on a known failure and a legitimate alternative.

## Scope

Preserve revision approvals across LF and CRLF text checkouts. Surface deployment drift, incomplete adoption and failed protection. Resume pending work before mining new lessons. Verify a single check, replay it and assess existing lessons in Property Intelligence Platform. Preserve historical sign-offs and identify gaps against their actual promises.

## Stories

- 241/01 · Keep approved checks portable
- 241/02 · Resume incomplete guardrails

## Dependencies

Extends 231, 235, 239 and the delivered parts of 240. No dependency on closing 240. A full regression run, transcript access, new external evaluations and bulk promotion of lessons are outside this trial.

## Testing

Base: 069fbaca7029751b96d90a13b01889d2db6f875a
Regression: targeted
Rationale: Exercise the approval lifecycle, replay, installer, read-only inventory and both runtime renderings. Keep project verification separate.

- Suite: packages/work/test/guardrails.suite.mjs
- Suite: packages/core/test/work-init.suite.mjs
- Suite: packages/core/test/bundle-runtime-variants.suite.mjs
- Suite: test/arch/command/acd-harness-boundaries.test.mjs
- Suite: test/arch/work/acd-guardrail-permission.test.mjs
- Suite: test/arch/work/acd-guidance-approval.test.mjs
- Suite: test/arch/work/acd-decision-challenges.test.mjs
