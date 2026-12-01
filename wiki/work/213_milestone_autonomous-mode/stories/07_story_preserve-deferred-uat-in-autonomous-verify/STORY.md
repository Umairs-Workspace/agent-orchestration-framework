---
type: story
number: 07
slug: preserve-deferred-uat-in-autonomous-verify
title: "Autonomous verify leaves a deferred sign-off at the UAT gate"
parent: 213
status: done
owner: product-owner
created: 2026-11-29
updated: 2026-11-30
schema: 1
aofVersion: 0.1.0
adrs: [ADR-005, ADR-006]
reads:
  - wiki/work/213_milestone_autonomous-mode/VERIFICATION.md
  - wiki/work/213_milestone_autonomous-mode/ARCHITECTURE.md#ADR-006
  - packages/work-loop/src/cycle.mjs
  - packages/work-loop/src/ask.mjs
files:
  - packages/execution/src/session-driver.mjs
  - test/loop/loop-autonomous-flag.test.mjs
  - test/loop/autonomous-shell-out-prompt.test.mjs
---
# 213/07 · Autonomous verify leaves a deferred sign-off at the UAT gate

## User story

As an operator returning to a finished autonomous walk, I want a story awaiting only formal UAT to appear as a sign-off so I can accept it through verify. A separate operator question still needs an answer on its original run.

## Tasks

- [x] [Keep formal sign-off at the UAT gate](tasks/00_defer-signoff-without-opening-a-session-question.feature)

## Notes

The live verify run `20261129T234243464Z-0000` reported its automated checks complete and identified the one human scenario. Its worker then emitted a question offering Approve or Decline. See milestone finding F-01. The original shared autonomous worker prompt listed a human sign-off as a reason to emit the question sentinel. Exercise that prompt together with the installed verify procedure.

## Build and review

The autonomous worker now completes verify when formal sign-off alone remains. The ordinary worker prompt and the loop’s existing question and UAT handlers retain their contracts. The scoped run passed 78 cases. The real Claude verify run `20261130T100101124Z-0000` completed with an empty ask list and left the tone story in review at a single `uat-gate` stop. Validation returned zero findings and doctor reported zero errors. See the milestone verification record for the mixed-question and archive checks.
