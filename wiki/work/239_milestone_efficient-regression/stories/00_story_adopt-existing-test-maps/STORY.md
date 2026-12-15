---
type: story
number: 00
slug: adopt-existing-test-maps
title: "Adopt the workflow without remapping tests"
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
# 239/00 · Adopt the workflow without remapping tests

## User story

As a project maintainer, I want an upgrade to recognise my existing runner and test map so that my team can use targeted verification without losing project-specific rules.

## Tasks

## Notes

- On initial setup, let `map-tests` establish test roots, prerequisites, selection granularity, reporting and resume capabilities. Read the existing project guide before proposing a change.
- On `work update`, distribute build, refine and verify guidance to both runtimes. Preview conflicts with local guidance and explain how to reconcile them. Preserve custom commands, mappings, guides and explicit opt-outs.
- Exercise an existing Node TAP project that needs one suite per invocation, a runner with per-file counts and a project without a custom gate. Ask to repair only missing or stale capabilities. An unchanged second update should do nothing.
