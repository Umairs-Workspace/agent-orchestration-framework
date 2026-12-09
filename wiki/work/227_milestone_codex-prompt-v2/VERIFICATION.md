---
doc: verification
---
# 227 · Version 2 renders for Codex — Verification

## Fitness functions

| ID | Enforced by | Result | Red probe |
| --- | --- | --- | --- |
| FF-22701 | `test/arch/bundle/acd-bundle-membership.test.mjs` | Passed | Redirecting the review attachment to v1 triggered `review procedure needs the v2 marker`. |
| FF-22702 | `test/arch/bundle/acd-bundle-membership.test.mjs` | Passed | Adding Codex to the judge member triggered `unexpected Codex judge TOML`. |

## Verification on the merged branch

Tested commit `265532d3` on 2026-12-09. Milestone 225 is accepted. The milestone and all three story scopes passed validation, and doctor reported zero errors. The declared fitness-function file resolves and both controls ran.

### 227/00 · Accepted

The five-suite run passed 136 cases, including the lifecycle and practice checks, model selection and review settlement. AOF test record `20261209T075255715Z-305d36c2f508-23818` used a CLI built from the merged checkout. An independent install/update check changed exactly eight existing lifecycle files and added 17 files at v2. Switching back to v1 reproduced all 94 original files, including the operator note. The six contracted tasks and both negative probes have evidence. The story has no manual or human acceptance scenario.

### 227/01 · Accepted with a measured capability limit

Codex CLI `0.174.0-alpha.17`, driven through AOF’s ordinary L2 loop, started build thread `01a259ca-0eb3-7f60-9441-931a56c0c538`, turn `01a259ca-0f2d-7e40-b2fd-508ff84a1f23`. The native model catalogue offered both the build model `gpt-6.2-sol` and the distinct light model `gpt-6.1-sol`. The installed TOML and AOF execution record identified the light pin.

The builder observed `collaboration.spawn_agent` with an optional `model` field. It reported that `task_name` names the task and that its visible signature offered no selector for an installed agent. A read of the fixture test completed through task `/root/greeting_test_reader`, with the per-call model omitted. The child exposed neither its profile nor its model ID. E6 permits recording this observed limit. Named-tier execution and use of the pin remain unverified on this surface.

Evidence is in the disposable fixture’s `spawn-observation.md` (SHA-256 `3ea39fe8d02b616d1491667d67f2fbb6c744479abe51aadc8708771a61bbc8c5`) and AOF build run `20261209T075222397Z-0000`. AOF test record `20261209T075450487Z-37a68b6f68e4-30235` passed 94 native asset, validation and session cases.

### 227/02 · Accepted

The v2 Codex fixture’s ordinary L2 loop built and reviewed story `00/00` with the installed assets. Both phases used `gpt-6.2-sol`. The deterministic greeting test passed after review. The native integration and review suites passed in the two focused records above.

| Identity | Observed value |
| --- | --- |
| Loop | `e214d63a-1d5e-4338-9ecf-b59f75fccb31` |
| Build run / thread | `20261209T075222397Z-0000` / `01a259ca-0eb3-7f60-9441-931a56c0c538` |
| Review run / thread | `20261209T075539927Z-0001` / `01a259cd-1650-74a2-86c0-daec6be86b61` |
| Reviewed change | `709bef86b1f2394de1b3c433220e958d5a2d7737..e730cedddf71cb1522b11e88cef57c4ce202b40d` |
| Settled report | `00/00`, matching build run, change ID and review run, `complete`, `clean`, zero findings and blockers. The loop promoted the story on pass 1. |

Compared the contracted files in the captured change with the fixture’s committed build diff from `8f58034` to `7cfed8a`. Both diffs modified `greet.mjs` and added `spawn-observation.md`. The patches matched byte for byte (SHA-256 `58ef6273364e42e593ba1199ee00298d10c045eb4c54e1088539270f71d4ec5e`). Those two files and `greet.test.mjs` also matched the captured tree after review. AOF’s full tree comparison admitted the report.

## Findings

| id | observed | type | severity | triage | routed-to | status |
| --- | --- | --- | --- | --- | --- | --- |
| F-01 | The first whole-tree run failed the existing 199/04 audit checks. Adding the helper diagnostic to `config-inspect.mjs` changed the file digest for two child-process calls. Both expressions, argument lists and their expression digests still matched the previous revision. | Audit record | Blocker | Recurrence of 199/F-03 on the same file. 222/F-08 documents the same fingerprint rule on a different file. | 227/01 | Fixed in `2519b8c3`. The full boundary scan went from four findings to zero after re-stamping the two reviewed entries. |
| F-02 | FF-11904 found 25 children in `test/arch/bundle`, which has a ceiling of 24. FF-12405 leg 10 also detected the extra parity-control file. | Control placement | Blocker | Recurrence of 225/F-03 in the same directory. The existing membership suite covers installed bundle members. | 227/00 | Fixed in `b40eb91c`. Both 227 controls and their red probes now run in the membership suite. The membership and directory-budget suites passed 15 cases in `20261209T082759039Z-e2526c064a93-95252`. The parity suite passed 20 in `20261209T082802139Z-e2526c064a93-17089`. |
| F-03 | The findings ownership suite detected the new v2 Codex workflow outside its exact file inventory. The installed procedure already assigns finding IDs to the verifier when they land. | Test coverage | Blocker | The stale census matches the failure class in 164/F-01. The observed native text already carried the rule. | 227/00 | Fixed in `6dfd58a8`. The suite now checks both installed native versions. All 16 cases passed in `20261209T083943056Z-5159ad742ea7-56914`. |

The first gate was stopped after recording the audit failure. Several UI launch tests also identified a missing `apps/ui/dist` in its scratch checkout. The replacement gate ran on `2519b8c3` after the immutable install and UI build. The two owning audit suites passed all 116 cases in AOF test record `20261209T080959698Z-79a65a10d7e1-56671`.

The completed gate on `2519b8c3` executed all 17,289 cases in 34.9 minutes. Its eight failures map to F-02 and F-03. Three additional cases passed when the runner retried them alone. The original row is preserved in [REGRESSION.md](REGRESSION.md).

## Milestone sign-off

All three stories are accepted. The two agent-run scenarios have observed results. The contract has no human acceptance scenarios. Both fitness functions passed their negative probes. F-01, F-02 and F-03 are closed.

The confirming gate on `bb3fabe7` ran all 17,289 registered cases in 251 units and 31.0 minutes. AOF recorded green at 09:13 UTC on 2026-12-09 with zero failed units and zero unfinished units. The 201/03 ungraded-recall case and 154/11 D-05 Windows pipe exit case failed in the parallel pool and passed on the isolated retry. [Gate history](REGRESSION.md)
