---
type: spike
number: 226
slug: prompt-v2-earns-the-default
title: "Does version 2 beat version 1 on real items?"
status: not-started
owner: architect
created: 2026-12-08
updated: 2026-12-08
depends: [225]
timebox: 3d
schema: 1
aofVersion: 0.1.0
origin: wiki/planning/work-prompts-v2/README.md
---
# 226 · Does version 2 beat version 1 on real items?

## Question

On real items in the target repos the operator names, is version 2 at least as correct as version 1,
and does it cost less or need fewer rework rounds? What evidence makes it the default for new
projects, and what evidence would retire version 1? The finding decides `prompt-v2-by-default`.
A negative or inconclusive finding is valid and leaves that milestone in the backlog.

The case for version 2 is a hypothesis, not a measurement. The audit
(`wiki/planning/work-prompts-v2/README.md`) shows that the role briefs carry working guidance a solo
session never reads. It does not show that reading that guidance improves the result.

- **Where.** The operator names the target repos at the start. This repo is not opted in. Pin the
  AOF revision, the runtime, the model and effort per phase, and the item set.
- **Compare.** Run the same items through version 1 (solo, today's default), version 2 orchestrated
  (its default), and version 2 solo. The third run separates the effect of the guides from the
  effect of delegation.
- **Measure.** Findings that survive verification, by severity; rework rounds; false completions;
  cost and wall time from `aof work observe`, using `prompt-v2-parity`'s split by tier. Report
  sample size and variance. Claim no certainty a small pilot cannot support.
- **Codex.** Include Codex runs if `codex-prompt-v2` is accepted by then. Otherwise the finding says
  it covers Claude Code only.
- **Decide.** Go or no-go for `prompt-v2-by-default`, the evidence threshold for retiring
  version 1, and any guide that made things worse.

## Timebox

- Box: `3d`. At the boundary, stop and record the best finding available. Extending the timebox
  needs the operator to re-scope it explicitly.

## Investigation

Not started.

## Finding

Not yet.

## Outcome / Next

Gates `prompt-v2-by-default`.
