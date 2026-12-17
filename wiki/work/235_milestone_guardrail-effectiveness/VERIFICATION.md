---
doc: verification
---
# 235 · Verification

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
