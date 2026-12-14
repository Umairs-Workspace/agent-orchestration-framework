---
type: story
number:
slug: task-review-uses-local-evidence
title: "Task reviews use locally verified change evidence"
status: not-started
owner: product-owner
created: 2026-12-14
updated: 2026-12-14
schema: 1
aofVersion: 0.1.0
---
# Task reviews use locally verified change evidence

## User story

As a reviewer, I want the task review to derive its expected change from the local
checkout so that a handoff file cannot provide both the evidence and its expected identity.

## Tasks

## Notes

Deferred from [230/F-34](../../230_milestone_codex-v2-and-independent-reviews/VERIFICATION.md#findings).
Check direct task reviews with an ordinary handoff and with a substituted captured change.
Preserve story capture recovery. Verify that the task driver either rejects an untrusted
change before launch or derives its identity from local evidence.
