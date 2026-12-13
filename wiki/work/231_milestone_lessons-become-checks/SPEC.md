---
type: milestone
number: 231
slug: lessons-become-checks
title: "An operator correction becomes a regression check"
status: not-started
owner: product-owner
created: 2026-12-12
updated: 2026-12-12
schema: 1
aofVersion: 0.1.0
origin: wiki/planning/self-learning-harness.md
depends: []
---
# 231 · An operator correction becomes a regression check

## Objective

An operator can raise a concern during a retrospective, inspect a proposed lint rule, static
analysis check or test, and approve it. A fresh session that repeats the mistake then fails
the normal project checks, even with memory disabled.

## Scope

- Start with one project and the tools it already runs. Link each concern to its original
  feedback, finding or lesson. Preserve the operator's wording separately from the inferred
  cause. A first incident is enough.
- Look for an existing check first. If one missed the incident, explain why and propose
  repairing it. Otherwise choose the smallest reliable check for the behaviour. Explain
  when the problem needs judgement and leave that concern open for guidance.
- Produce a reviewable change including the check, its registration and examples. Keep new
  executable code subject to the project's review and execution permissions. Feedback alone
  grants no authority to run scripts, install tools or change permissions.
- Record approved guardrails in project-owned `.aof/` state. Track identity, scope, source,
  revision and the existing check that enforces each. Reuse the fitness register and
  retrospective promotion references. Mark a lesson promoted only once the approved check
  runs through the normal runner. Repeating the retrospective must not duplicate it.
- Allow the operator to decline, defer or revert a proposal with a reason. Preserve the
  lesson and history. A disabled or missing check cannot count as protection.

**Demonstration.** Recreate the portal coupling with a fictional client. A platform package
containing that client's pinned manifest fails. A neutral protocol example and client-owned
configuration pass. Rename the client and repeat. Show the failure in a fresh checkout and
show that declining the proposal leaves the project unchanged.

**Outside this milestone.** Agent guidance, independent model evaluation, automatic adoption
and distribution to other repositories.

## Stories

To be broken down.

## Dependencies

Uses the existing retrospective, fitness checks and lesson promotion records. Can start independently.
