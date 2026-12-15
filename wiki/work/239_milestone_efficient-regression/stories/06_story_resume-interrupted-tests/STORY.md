---
type: story
number: 06
slug: resume-interrupted-tests
title: "Recover verified progress after an interruption"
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
# 239/06 · Recover verified progress after an interruption

## User story

As a verifier, I want a stopped run to tell me exactly what completed so that I can safely finish the missing work without starting over.

## Tasks

## Notes

- Persist the planned inventory before launch and checkpoint verified completions atomically. Preserve logs and the tested checkout long enough to evaluate resume before editing. Distinguish never-started, interrupted, failed and completed checks.
- Interrupt a small fixture during a packed group and while writing its report. Resume the smallest safe unit, respecting ordered fixtures. Count each required result once across attempts.
- Reject stale, corrupt or missing evidence. A timeout must leave an actionable account of unfinished work even if the outer process exits first. Preserve the original attempt and the time already spent.
