# 217 · Verification

## Verification evidence

Source commit `29256353b8df6534ae1406b8fed54fb6fd852402` changed the runtime instructions. The following evidence covers what AOF installs.

| Acceptance criterion | Evidence |
|---|---|
| Decide assigns engineering choices supported by the record | The default and all-practices work-init snapshots of the Codex refine procedure matched during verification of the implementation commit. |
| Refine completes unblocked contracts and keeps the local run open for pending input | The runtime-variant case “refinement questions and UAT sign-off retain their owners in installed Codex instructions” checks both the refine entry and its procedure. |
| Task authors identify a judgment and reviewer | The same case checks the installed add-task skill. |
| Verify supports an operator-owned decision in an unfamiliar domain | The same case checks profile lookup, research, a cited source, a recommendation and a concrete product question. |
| Required specialist sign-off stays with its owner | The same case checks the specialist condition and the pending sign-off. |

verifies → `tasks/00_refinement-handoffs.feature` and `tasks/01_operator-sign-off.feature`.

The assimilation reran the following command at commit `29256353`. All 35 cases passed.

```sh
node scripts/test-shard.mjs packages/core/test/bundle-runtime-variants.suite.mjs test/bundle/refine-autonomous-prose.test.mjs test/bundle/continue-verify-autonomous-prose.test.mjs test/arch/command/acd-bundle-runtime-variants.test.mjs
```

The implementation-time comparison against parent `196ac09d` found six changed Codex outputs and byte-identical Claude and OpenCode outputs. Both changed snapshot profiles matched. The profile check in a disposable project resolved the founder role and all three domain levels from `aof.config.json`.

## Accept decision

Structural review passed. QA coverage is sufficient for the installed-instruction contract. The model's behavior in a live Sijil session is unverified. The audit describes two replay cases and the outcome records what would close that evidence gap.

AOF recorded story 217 as `done`. `aof work validate 217` returned `PASS — 217 is well-formed.` The scoped doctor reported that this project has no configured rubric report for automatically joining scenarios to runner results. The coverage mapping above was checked directly against the suite.
