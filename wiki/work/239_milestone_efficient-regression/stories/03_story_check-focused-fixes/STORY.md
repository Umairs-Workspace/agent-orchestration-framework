---
type: story
number: 03
slug: check-focused-fixes
title: "Check a fix with the smallest reliable test run"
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
# 239/03 · Check a fix with the smallest reliable test run

## User story

As a developer, I want build to identify the failing behaviour and its affected consumers so that I can confirm a correction without waiting for an entire regression run.

## Tasks

## Notes

- Identify failing suites from named runs and attributed gate failures. When attribution is missing, report the gap and locate the responsible suite before choosing a retry. Exercise shared prerequisites as well as the changed code.
- Distinguish a failed assertion from a missing UI build, slow process startup, storage latency or a service that never became ready. Use cheap probes on the intended host and report the first useful failure promptly.
- Demonstrate a two-suite retry after a missing build and a broader retry for a changed shared fixture. A manual invocation of the full inventory also counts as a full run. Do not launch one to diagnose a fix.
