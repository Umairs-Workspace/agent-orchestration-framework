---
type: story
number: 01
slug: explain-test-selection
title: "Explain the proposed checks during refinement"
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
# 239/01 · Explain the proposed checks during refinement

## User story

As a reviewer, I want to see the tests a change could affect and the reason for each selection so that I can catch missing coverage before a costly run.

## Tasks

## Notes

- At refinement, propose the scope from the intended change and project rules. Capture the base revision. Reconcile the proposal with the entire change through the candidate, including committed work, local edits, deletions, renames and unrelated concurrent work.
- Combine runner knowledge with mapped owners, shared fixtures, published assets, downstream readers, prior failures and mandatory controls. Show unknowns, estimated cost and why the scope broadened. A clean working directory alone says nothing about the item.
- Present one strategy in SPEC for both delivery methods. Keep the detailed inventory with run data. Allow additions, protect required checks and explain any plan change before collecting fresh proof. A missing base or unbounded change requires broader coverage.
