---
doc: state
---
# 231 · An operator correction becomes a regression check — State

## Current status · 21 December 2026

231/00 · Check that the current product still matches the full gate before accepting an opted-in milestone. See [trial evidence](VERIFICATION.md#project-trial-for-milestone-22). Acceptance remains open.

## Previous trial · 20 December 2026

231/00 · Catch a mislabelled fitness register while the milestone is being refined. See [trial evidence](VERIFICATION.md#project-trial-for-milestone-21). Acceptance remains open.

## Previous trial · 19 December 2026

231/00 · Require passing test evidence before spending a launch when the project enables regression preflight. See the [project trial](VERIFICATION.md#project-trial-for-milestone-20). Acceptance remains open for the next project trial.

## Prior reassessment · 18 December 2026

Reopened after the first project trial. Earlier sign-off remains in the history. Acceptance is pending a fresh review of the following work.

- 231/00 — Recheck the review, registration, approval and withdrawal of an executable check across LF and CRLF checkouts. Demonstrate a real rejection and a legitimate pass with only the approved suite.

10/R4 was verified through the project runner. The Workforce checkout trial is recorded below.

See the [reassessment](VERIFICATION.md#reassessment) for evidence and remaining checks.

## Progress

*The entries below record the original delivery. Current acceptance is pending.*

231/00 implements the project check workflow. ADR-001 records the boundary between review and execution. The [printing service walkthrough](../../guardrails.md) explains how to review and withdraw a revision.

## Verification

- [x] E1–E6 passed, including the fresh checkout demonstration with two synthetic library names and memory disabled.
- [x] FF-23101 passed and its red probe failed as expected.
- [x] The printing fixture runs with a separate fictional operator when AOF drives the suite.

The demonstration is automated. There are no manual or human acceptance tasks. See VERIFICATION.md for evidence.

## Refinement

Base eb85930bc67adc4fd8c9bc171b3fa00cc5c2d27c. Recall cacfca6c-440e-42b2-ae91-150fbca3b2fc surfaced m22/R1 and m19/R1. Their registration lessons informed the test plan.

The proposal, evidence and reversion share one lesson history, so they shipped in a single story. Assessment added security review. The optional diagram generator was unavailable.
