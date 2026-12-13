---
doc: verification
---
# 230 · Codex v2 launch checks and independent review of builds and decisions — Verification

## Fitness functions

On 2026-12-13 each registered control ran against one in-memory mutation in an isolated
Node process. Each failed its intended assertion. A fresh process then ran all seven controls
against the unchanged sources. The decision session check used scripted runtimes.
Live assistant behaviour and the milestone regression gate remain open for verification.

| id | enforced by | result | red probe |
| --- | --- | --- | --- |
| FF-23001 | `test/arch/testing/acd-test-record-one-writer.test.mjs` | passed (230/00) | Replaced the capture call to `treeKey` with `otherKey`. The assertion requiring `await treeKey(` failed. |
| FF-23002 | `test/arch/bundle/acd-bundle-membership.test.mjs` | passed (230/01) | Substituted a local model policy in the bundle renderer. The `incompatibleCodexHelperModel` call check failed. |
| FF-23003 | `test/arch/work/acd-decision-review.test.mjs` | passed (230/02) | Replaced `readDecisions` in the revision reader. The shared reader assertion failed on `readDecisions`. |
| FF-23004 | `test/arch/session/acd-runtime-choice-owner.test.mjs` | passed (230/03) | Added `resolveDecisionReview` to the runtime invocation module. FF-15402 rejected the second resolver. |
| FF-23005 | `test/arch/work/acd-review-never-resumed.test.mjs` | passed (230/04) | Added the synthetic private marker `MARKER` to the reviewer input. The transcript exclusion assertion failed. |
| FF-23006 | `test/arch/loop/acd-loop-ask-single-home.test.mjs` | passed (230/05) | Removed the direct operator invocation guard from the coordinator. The skip authority assertion failed. |
| FF-23007 | `test/arch/work/acd-decision-review.test.mjs` | passed (230/06) | Replaced the run-start admission call with `noAdmission`. The order check failed on `work/src/commands/run-start`. |
