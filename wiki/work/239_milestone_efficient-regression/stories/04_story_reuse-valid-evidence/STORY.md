---
type: story
number: 04
slug: reuse-valid-evidence
title: "Run only the checks still needed for sign-off"
parent: 239
status: not-started
owner: product-owner
created: 2026-12-15
updated: 2026-12-15
schema: 1
aofVersion: 0.1.0
reads: []
files: []
---
# 239/04 · Run only the checks still needed for sign-off

## User story

As a verifier, I want to see which earlier passes are still valid after an edit so that I can sign off the complete plan without repeating unaffected tests.

## Tasks

## Notes

- Start from a complete list of obligations. For each, show the source of any usable local or trusted CI result and what invalidated a stale result. Check test identity, inputs, dependencies, fixtures, toolchain, environment, policy and inventory.
- Change a single reader after a red run, then a shared fixture and then the runner. Widen invalidation whenever the dependency boundary is uncertain. A Linux result cannot settle a macOS-only requirement.
- Reconcile every obligation at acceptance. Missing, interrupted, skipped or superseded results cannot pass. Preserve current-revision proof, live observations and human approvals. Record the base, candidate, coverage and provenance in existing evidence locations.
