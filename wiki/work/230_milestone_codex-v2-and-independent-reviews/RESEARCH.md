---
doc: research
---
# 230 · What the current review records can prove

Inspected on 2026-12-12 at `6252b84c`. The source still says `continue`. The
[229 plan](../229_milestone_work-execute-front-door/ARCHITECTURE.md) calls it `build`.
229 is in progress, so its planned modules do not yet supply runtime evidence.

## R1 · A build and its review can lose each other

In the disposable native fixture used to assess 227, a direct build completed, then the bare
review command supplied `Build run: none` and `Change: none`. A matching clean report settled
but acceptance still owed review. `packages/work-loop/src/commands/drive.mjs:624` takes the
source from a file or the loop and otherwise supplies null. `packages/work-loop/src/review-result.mjs:67`
requires a baseline. `packages/work/src/commands/item-status.mjs:64` compares build IDs only.
A report can therefore be well formed yet unusable, and later edits can escape that comparison.

`packages/work-loop/src/commands/loop.mjs:1996` preserves a baseline only with review on.
`packages/work-loop/src/engine.mjs:832` can recover a previous pass's end tree for a fix.
`packages/work/src/contract-snapshot.mjs:9` describes a different lifetime, once per story.
Recovery needs both ends of the specific change and a way to distinguish changes to that
work from the writes that record its review. Git worktrees share object storage. A separate
clone cannot resolve a tree by ID unless the object is present there.

## R2 · Rendering and executing use different inputs

The 227 assessment's Codex fixture omitted `haiku` from the helper TOML but all four dry runs
failed with `unsupported-model`. The renderer drops the alias at `packages/core/src/work/bundle.mjs:642`.
The resolver checks the original role map against every phase at
`packages/execution/src/runtime-selection.mjs:387`. Only review checks the v2 contract at
`packages/work-loop/src/commands/runtime-assets.mjs:18`. Removing it left three dry runs green.
A rendered inventory alone cannot verify a launch. [Live selection limits](../227_milestone_codex-prompt-v2/VERIFICATION.md#22701--accepted-with-a-measured-capability-limit)
also constrain what the helper guide can promise.

## R3 · The review owner and the evidence differ from code review

`packages/contracts/src/decision-record.mjs:4` recognises five fields. Taken can name a
session with no phase. [213's register](../213_milestone_autonomous-mode/ARCHITECTURE.md)
also holds build and verify decisions. Dates and story references cannot reliably identify
refinement. `packages/work/src/phase-brief.mjs:245` already addresses ADR blocks separately
from the fitness register. `packages/work-loop/src/review-result.mjs:99` allows work record
edits during code review, which includes the very decisions this reviewer must leave intact.

`packages/work-loop/src/engine.mjs:1458` can send the entire cascade in one refine call.
Reassessment at refine close in 229 would occur after contracts exist. A pause must be visible
to the scheduler before that point. `packages/work/src/commands/questions.mjs:16` and
`packages/work-loop/src/ask-request.mjs:277` address the latest question per ref. A completed
reviewer cannot own several simultaneously answerable questions on that ref.

## R4 · What verification can establish

Deterministic tests can inspect launch inputs, preserved artifacts, invalidation, retries and
operator answers. An installed live session is needed to observe model selection, context
separation and judgement quality. The portal feedback cited in the SPEC is retrospective.
Use the earlier material only, including 11 ADR-003, 12 ADR-001, ADR-010 and the later D7 at
the point it exists. A replay using the lens's worked example alone cannot demonstrate transfer.
The separate unseen example and sound comparison belong in the verifier's material. Keep
external repository content out of the shipped assets and use synthetic equivalents in CI.
