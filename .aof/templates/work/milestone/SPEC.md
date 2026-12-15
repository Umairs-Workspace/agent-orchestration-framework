<!-- aof-generated: bundle -->

---
type: milestone
delivery: <delivery>
number: NN
slug: <kebab-slug>
title: "<Milestone Title>"
status: not-started
owner: product-owner
created: YYYY-MM-DD
updated: YYYY-MM-DD
schema: <schema-version>
aofVersion: <aof-version>
---
<!--
  Owner: product-owner. The creation command resolves delivery once.
  For spec, keep Acceptance. For acceptance-criteria, keep Stories.
-->
# NN · <Milestone Title>

## Objective

<!-- State an outcome an outsider could verify. -->

## Scope

In scope:
- <outcome / capability>

Out of scope:
- <excluded thing> — <one-line reason / where it's deferred>

## Acceptance

<!-- Give each result a stable ID. Keep one row per result, choosing the verifier
     it needs. Use the exact registered test case for a test. A human check needs
     the operator's answer. AOF writes Sign-off from evidence at acceptance. -->

- [<id>] agent | <observable result>
- [<id>] test <case> | <observable result>
- [<id>] human | <observable result>

## Stories

<!-- The stories that compose this milestone. Each is its own NN_story_<slug> item with parent: NN.
     Populated at the Break-down stage (refine); "to be broken down" until then. The milestone is
     accepted when all its stories are. -->

- [ ] `NN_story_<slug>` — <one-line outcome>
- [ ] `NN_story_<slug>` — <one-line outcome>

## Dependencies

- <prior item / external dependency> — <why it's needed>
