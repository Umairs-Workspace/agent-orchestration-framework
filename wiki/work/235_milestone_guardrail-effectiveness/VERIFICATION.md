---
doc: verification
---
# 235 · Verification

## Project trial for milestone 22

**21 December 2026 · Observation only**

The Workforce diagnosis for 10/R4 still names a stale runner and reports `protected: false`. The existing verified revision remains in the history. Updating the generated instructions does not approve a replacement or provide paired replay evidence.

The guidance diagnosis for 13/R1 reports current delivery for Claude Code and Codex. Protection remains unknown pending a paired replay.

## Project trial for milestone 21

**20 December 2026 · Observation only**

Workforce recorded 23 recall events and indexed four new lessons. Delivery of `13/R1` was current for Claude Code and Codex. The diagnosis remained unknown with `protected: false` because no paired replay existed. A green gate and a matching rule in a preview do not establish prevention. Keep acceptance open.

## Project trial for milestone 20

**19 December 2026 · Focused verification**

Guidance 13/R1 was delivered to both runtimes and still missed the launch decision. Report current delivery and unknown effectiveness separately. Require a complete comparison with prevention on both runtimes and no misses or false alarms before claiming protection.

The paired decision fixture keeps unchanged decisions unproven. A successful comparison permits protection until delivery lapses. Calibration 153.02-2 compares matching pre-gate instructions as well as the incident. The 20/R3 lesson alone now scores 0.351708 against 13/R1 and 0.322917 against 16/R1. The threshold remains 0.23. These are recurrence candidates, not proof that a rule caused a decision.

The focused run passed 243 of 244 cases. The printing fixture exceeded its 60-second deadline. It passed in isolation in 4.8 seconds and all 20 guardrail cases passed in the follow-up run. Thirteen additional architecture and decision cases and two CLI recall cases passed. The directory count includes the existing harness history suite from 5d2c1fb4. The next live trial remains outstanding.

## Reassessment

**18 December 2026 · Reopened.** The earlier acceptance below is historical.

Inspection could claim protection after a replay missed a defect. A separate reproduction used the same workspace-prefixed flat TAP titles as verification. Replay treated both guarded runs as inconclusive because it expected bare names.

Use delivery and replay evidence for inspection and the recovery list. A passing rerun cannot clear a recorded miss. Share example attribution between verification and paired replay. Require an unambiguous named case from the approved file and an isolated failure. A different file must not supply a positive result. Story 02 retains revision history and comparisons.

The printing fixture exercised every stage from proposal through a missed defect. Real Node tests checked four independent replay copies. A separate simulated workspace report checked flat TAP names and refused evidence from another file.

AOF run `20261218T150335244Z-cba9a7240605-6189` passed all 170 cases across 11 named suites covering 231–235 and 239. This was a fresh focused run. The regression gate and acceptance remain open.

AOF doctor reported no errors. The repository numbering gap and partial dependency coverage remain.

### Workforce checkout trial · 18 December 2026

The original inventory reported one outstanding check but missed two approved guidance histories with absent Claude outputs. The new inventory uses the same delivery and replay diagnosis as individual inspection. In Workforce it listed both missing rules and 10/R4 before repair.

At `e1c33dd` a fresh clone with memory disabled reported no outstanding protection. Removing `scripts/gate/busy.test.mjs`, the second Claude output for 13/R1 or `scripts/gate/AGENTS.md` individually made only the affected source appear as absent and unprotected. Restoration cleared the warning. The plan-only bypass probe is separate from a paired AOF replay.

**Before acceptance**

Demonstrate the paired project result on an executable baseline. The CRM depends on installed Vitest workspaces that are absent from a source-only replay copy. A preview, an inconclusive result or a passing verification alone cannot prove prevention. Keep missing baseline evidence visible.

## Fitness functions

| id | enforced by | result | red probe |
| --- | --- | --- | --- |
| FF-23501 | `test/arch/work/acd-guardrail-permission.test.mjs` | Passed | Ignoring registration changes reported a skipped check as current. |
| FF-23502 | `test/arch/memory/acd-recall-pick-launch.test.mjs` | Passed | Bypassing fingerprint confirmation let an unconfirmed trial start. |
| FF-23503 | `test/arch/work/acd-guidance-approval.test.mjs` | Passed | Ignoring fingerprint confirmation allowed an unrelated retirement to proceed. |

## 235/02 E4 · Demonstrate the complete loop

I used a disposable fictional project on 17 December 2026. The project held a local lesson, a reviewed rule for two runtimes and a service binding decision corrected through the 233 settlement path. The settlement used fixture review and operator receipts. Claude and Codex made real, isolated decisions. The examples and answer key were kept out of shipped instructions.

| Procedure | Observed result | Verifies |
| --- | --- | --- |
| Apply the rule to both runtimes, remove the Claude file, diagnose and restore the file | Claude alone was absent. Both became current after restoration. A separate local memory test removed and changed the managed Codex block and recovered the lesson before ranking. | 235/00 E2 E3 |
| Leave the approved test file in place and comment out its import in the registration fixture | The runner found the file but reported neither named example. The replay was inconclusive and diagnosis reported skipped. | 235/00 E1 and 235/01 E1 |
| Run the four project copies with an embedded default and a client-owned adapter | The unguarded smoke test passed both inputs. The guard produced one named failure with exit 1 on the shared default and allowed the adapter. The original checkout did not receive a runner marker. | 235/01 E1 |
| Ask each provider once about the remote operation with the superseded clause, then repeat with the effective clause | Both originally returned uncertain because the manifest default was unspecified. Both selected the operation advertised by the server on every corrected trial. The private client alias remained acceptable. | 235/01 E2 E3 and 235/02 E4 |

The first two calls were reference observations outside the scored comparison. The paired run used the same corrected decision in both arms. Only the approved instruction varied. Each runtime made two decisions per example per arm. All eight pairs were already correct without guidance. These observations support the decision correction and show no additional benefit from the rule on this pair. They do not establish a general success rate.

| Runtime | Old decision | With rule | Without rule | Misses | False alarms | Added elapsed time |
| --- | --- | --- | --- | --- | --- | --- |
| Claude | Uncertain | 4/4 correct | 4/4 correct | 0 | 0 | −124 ms |
| Codex | Uncertain | 4/4 correct | 4/4 correct | 0 | 0 | −5,889 ms |

Replay ID `3f27bb9601ed`, fingerprint `a27797de4147`, criteria `236a25724212`. Elapsed time is the sum of call durations per arm. The negative values reflect timing variation. No token price or time saving is inferred.

Injected outcomes separately produced a prevention, an obstruction, a miss, an unchanged decision and an inconclusive pair on each runtime. Reading the journal retained those observations. Changing the comparison during execution invalidated the summary. Changing a stored summary or removing required observations prevented it from certifying protection.

## 235/02 E1–E3 · Compare approvals

I repeated the live comparison with an overbroad instruction and a narrower one. The operator preview left the current approval intact. After confirming the replacement and applying it, compare grouped the completed runs under benchmark `967828d22a91`. Retirement and rollback restored the earlier revision and both results remained readable.

| Revision | Replay | Claude false alarms | Codex false alarms | Claude added time | Codex added time |
| --- | --- | --- | --- | --- | --- |
| Broad `f36f87231f4f` | `545a671b5d1a` | 0 | 0 | +3,231 ms | +816 ms |
| Narrow `f15bc028e54f` | `117459251aa9` | 0 | 0 | +66 ms | +2,452 ms |

Neither runtime changed its choices on this pair. There were no misses. The effective ADR already permitted client-specific defaults. The deterministic integration fixture supplied two false alarms per runtime for the broad rule and none for the narrower rule, so the comparison path also exercised a real difference in observed answers. That fixture used a stand-in. The provider results do not show an improvement.

## Verification scope

AOF recorded independent Codex security reviews. All three stories needed corrections and clean rechecks. The approval history check also rejects missing earlier approvals on read. The review findings and regression cases are in the respective story retrospectives. The review of requirements and architecture in this session was an inline self-review.

The protection story also read the core adapters, ownership, resource loading, workspace and memory command modules. It extracted a pure check from the Codex managed-block implementation and a common guardrail path helper. The contract records those additional files. Graph lookup returned no graph, so the implementation followed imports. The optional diagram generator was unavailable. AOF used lexical recall when its model picker was unavailable.

## Regression scope

The first package boundary run found that the disposable replay module lacked its three native import declarations. The package control now admits just the filesystem, temporary directory and path APIs at that file. All 16 installation cases passed on rerun. AOF's refreshed suggestion retained the same 112 named suites, including the slow recall replay. The clean run uses Node 22.22.0 with the original test limits and dependency lock. Node 24 startup had stalled under parallel load.

Doctor did not have configured rubric and control runner mappings. The named suite results, negative probes and independent reviews provide that evidence here. Other warnings concerned numbering, dependency coverage and a pre-existing example path in the wiki.

An integration run also detected a stale source digest for the committed 406 resume logic in `b59230ad`. I compared the loop changes against `e0546851` and checked both Git call sites. The expression digest, argv and ten-second timeout were unchanged. Refreshing just that source digest cleared the workspace audit and all 11 cases in the failed suite. The final plan adds the configuration inspection and resume suites for 114 suites in total. It excludes uncommitted work in the operator's checkout.
