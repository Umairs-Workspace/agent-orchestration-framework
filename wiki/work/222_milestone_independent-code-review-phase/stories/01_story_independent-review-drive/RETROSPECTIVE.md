---
doc: retrospective
promotionFrom: 1
---
# 222/01 · Review a story in a fresh Claude or Codex session — retrospective

## R1 · A new run writer and work-loop module move controls the declared `files:` did not name

**Kind:** mistake · **Area:** process · **Stage:** refine → build, verify · **Owner:** architect · **Raised by:** developer (build); verifier (FF-7106) · **Promoted to:** none

**What happened:** `runs.recordReviewResult` and the new `packages/work-loop/src/review-result.mjs`
moved FF-5307's `runs.mjs` digest, FF-5301's facade reach, the work-loop import allow-list, the
`packages/work-loop/src` directory budget, `test/loop/index.mjs` and 213/04's autonomy pin. None was
in `files:`. At verify FF-7106 was still red: the story declared `review.md` without its tracked
renders `.agents/skills/aof-review/agents/openai.yaml` and `.codex/aof/workflows/workflow-contract.md`.

**Why:** Refine listed the modules the behaviour lives in. These controls read source text or
directories, so `aof test --suggest` does not reach them.

**Lesson:** A story that adds a run writer or a work-loop module names those five controls in
`files:`. A story that declares a bundle member also declares every git-tracked render of it, which
FF-7106 lists when run on the story.

**Refs:** ../../STATE.md (Feedback, 222/01); ../../DECISIONS.md D22.

## R2 · An open Nit and a probe-before-preflight order went red at grade

**Kind:** near-miss · **Area:** code · **Stage:** build (grade) · **Owner:** developer · **Raised by:** grader (`work:grade`, 2 red) · **Promoted to:** none

**What happened:** The solo review left a silent `rm(...).catch(() => {})` open as a Nit under the
bar; FF m42-item-3 refused it as a silent catch. And the review plan probed Codex's capabilities
before the free native-asset preflight, so a Codex review with no installed assets answered
`unsupported-model` instead of `runtime-asset-missing` (arch/15 ADR-005).

**Lesson:** A swallowed error is never a Nit here: report it through the drive's degrade channel.
Run free preflights before any probe that starts a runtime's CLI.

**Refs:** ../../STATE.md (222/01 grade round).
