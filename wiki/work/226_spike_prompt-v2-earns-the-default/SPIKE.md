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
- **Review overlap.** For items built with code review on (222), record which surviving findings
  were raised by continue's in-session review lenses, by the independent code review, or by both,
  and what each review cost. 222 left removing the in-session lenses to be "decided once the phase
  has run in use", and this is that use. An outside claim that a reviewer on every step adds cost
  and no accuracy is not evidence for this repo
  (https://claude.dev/blog/unhobbling-agent-harnesses/, a toy benchmark).
- **Codex.** Include Codex runs if `codex-prompt-v2` is accepted by then. Otherwise the finding says
  it covers Claude Code only.
- **Decide.** Go or no-go for `prompt-v2-by-default`, the evidence threshold for retiring
  version 1, and any guide that made things worse. Say whether the in-session review lenses earn
  their place beside the independent code review, or whether the evidence is too thin to tell.

## Timebox

- Box: `3d`. At the boundary, stop and record the best finding available. Extending the timebox
  needs the operator to re-scope it explicitly.

## Investigation

Not started.

- 2026-12-10: the operator opted this repo into version 2, to build 228
  (`work-execute-controls-run-in-the-loop`) and 229 (`work-execute-front-door`) on it. This
  supersedes "this repo is not opted in" above. What is pinned:
  - **AOF revision:** `78d0c04e` (227 accepted). `aof work update` rendered version 2 for Claude
    Code, Codex and OpenCode: 39 files, none deleted.
  - **Runtime and model:** Claude Code, `claude-opus-5-5`. Effort is `high` for refine, continue
    and verify.
  - **Mode:** `orchestrated`, version 2's default. The operator removed `work.agents.mode: "solo"`
    so it applies, which makes 228 and 229 the version 2 orchestrated sample.

  Before the switch:
  - The 228 breakdown ran at version 1:
    `runs/node-6eb3/20261209T230554257Z-0000.json`, $5.56, 87 turns.
  - 225 and 227 were also built here at version 1.

  Only runs that settled after 225/06 count each message once.
- 2026-12-11: added the review-overlap measurement. This repo's pinned set has code review off
  (`work.agents.codeReview` is unset), so 228 and 229 give no overlap evidence unless the operator
  turns code review on for them. Without it, the review-overlap section of the finding reports
  "not measured".

## Finding

Not yet.

## Outcome / Next

Gates `prompt-v2-by-default`.
