# Testing AOF

Read this file before choosing a test run. Choose suites for the behaviour you changed, and record
why with `aof test <suite>… --reason "<why these suites>"`. Use `aof test --suggest` to check direct
imports, test-helper reach and whole path mentions. The scan cannot see paths assembled from
fragments or reach through the core application assembly: use the area mapping below as well.
Name any suite deliberately left out and its reason in the recorded reason.

After a fix, use `aof test --failed` to check the failures and the importers of the fix's changes.
A `test-fix-stopped` refusal hands the problem to the operator; do not reopen an automatic chain.
Record failures labelled pre-existing by case name in the item's STATE feedback.

## Choose by area

| Change | Suites to consider |
| --- | --- |
| Testing instructions and declaration compilation | `test/testing/test-layout-check.test.mjs`, `test/work/lifecycle/work-update-test-layout.test.mjs`, `test/work/lifecycle/work-test-declared.test.mjs` |
| Importer suggestions | `test/testing/test-importer-scan.test.mjs` |
| Test CLI and run records | `test/testing/test-command-contract.test.mjs`, `test/testing/test-run-record.test.mjs`, and the relevant suites under `test/work/lifecycle/` |
| ACD command prose and runtime rendering | `test/work/lifecycle/map-tests-command.test.mjs`, `test/loop/autonomous-shell-out-prompt.test.mjs`, `test/arch/bundle/`, `test/golden/work-init.test.mjs`, `packages/core/test/bundle-runtime-variants.suite.mjs` (its prompt audit pins the words each high-risk command must keep) |
| Learning commands | the owning `.suite.mjs` files in `packages/learning/test/` |
| Work lifecycle, gates and records | the relevant suites under `test/work/lifecycle/`, `test/work/gate/`, `test/work/record/` and `packages/work/test/` |
| Work-stream placement and templates | `test/golden/work-stream.test.mjs` and `test/work/stream/` |
| Golden baselines and fixtures | `test/golden/work-stream.test.mjs` reads `test/golden/baselines/work-stream-*` and its fixtures through `test/golden/work-stream.lane.mjs`; `test/golden/golden-harness.test.mjs` exercises the runner and file adapter; `test/arch/testing/acd-golden-baselines-eol-pinned.test.mjs` and `test/arch/work/acd-work-stream-golden-boundary.test.mjs` are the path controls |
| Core application bindings | their owning feature suites plus `packages/core/test/`; many import `aof/default-application`, so direct import reach alone is incomplete |
| Memory and knowledge | `test/memory/` and the owning suites in `packages/knowledge/test/` |
| UI | the changed component's suites in `apps/ui/test/` and `packages/design-system/test/`, plus `yarn ui:build` |
| A new module, or a changed import, in a workspace package | `test/bundle/yarn-installation.test.mjs` (its package import allow-list pins each module's imports, and no importer scan reaches it) |
| A module added, removed or emptied of a capability | the `test/arch` controls that name the file or what it does (search `test/arch` for its path, and for the concern: a worktree, a record-doc map, a graph reader); allow-lists that check their own honesty go red when an entry stops being true |
| A file or control deleted | search all of `wiki/work` for its path, run the stream-wide `aof work validate`, and run `test/arch/work/acd-milestone-66-controls-resolve.test.mjs` (FF-6607b reads every accepted register) |
| A command added to the catalog or the bundle | the native `packages/core/test/application.test.mjs` (catalog count), `packages/core/test/bundle-runtime-variants.suite.mjs` (member count and its `wiki/prompt-audit.md` row), `test/loop/autonomous-shell-out-prompt.test.mjs`, and `packages/core/test/hyperagent-runtime.suite.mjs` for a new practice package |
| Dependencies or install behaviour | `node scripts/supply-chain-audit.mjs` first, then the affected install and packaging suites |

Directory entries describe where to choose suite files; do not pass a directory as a suite. Inspect
the scenario names and the area's `index.mjs` to identify the files that exercise the change.
Architecture tests under `test/arch/` often read source text or build paths from fragments. Include
the controls for the invariant being changed even when the suggestion does not find them.

## Changes that need no run

A change to only `wiki/work/**` records needs no run. Ordinary docs-only wording edits need no run
when no executable consumer reads them. Bundle command prose, templates, test fixtures, generated
runtime instructions and golden baselines have executable consumers; they are not ordinary docs.
Changing criteria is a contract change, and does not make an already green implementation proven.

## Runners and native tests

`scripts/test.mjs` assembles the registered `{ name, run }` array suites through directory indexes.
The focused runner `scripts/test-shard.mjs` imports named suite files and uses the same test harness.
A new array suite must be imported and spread by its directory's `index.mjs`.

Workspace native `node:test` files are not array suites and are excluded from the focused array
runner. Run their workspace script with `yarn workspace <package-name> test`, or use
`node scripts/test-workspace.mjs <package-name>`. That runner executes the workspace's array suites
and its native files via `node --test --test-reporter=tap`, with an isolated `AOF_GLOBAL_HOME`.
`node scripts/test-workspace.mjs --all` is a broad gate check, not a fix-loop command. Do not add a
native file to the array registry merely to make it selectable.

## Machine hazards and slow lanes

Tests that launch daemons or bind ports may need the host's sandbox approval. Never stop the live
control daemon (`:4182`, relay `:4183`) to test. `test/store/global-work-propagation.test.mjs` is
safe beside it: since the 129 gate it injects a fake control stream server and turns the relay
off, and it ran green beside the live daemon in milestone 210's gate.

`test/memory/recall-replay.test.mjs` is a slow lane involving recall evaluation. Include it when
recall behaviour changes; avoid adding it to unrelated fix checks. Report its actual result and
executed count. A successful process with no trustworthy test summary is not evidence of green.

Golden changes are authored through `node scripts/golden.mjs --lane <lane> --update`, never by
editing baselines. Review the generated delta, then rerun the same lane without `--update`.

## Regression strategy for both delivery methods

Put the strategy in the milestone SPEC.md. Stories inherit it and may narrow their
checks in STORY.md. Keep sign-off in SPEC.md or VERIFICATION.md. Both delivery methods
allow targeted plans by default. Set `work.test.gate.allowTargeted` to `false`
to require full regression. A milestone without a targeted plan still runs
full regression. For a bounded change, list the required suites in SPEC.md.

```markdown
## Testing
Regression: targeted
Rationale: The change affects the test command and the records it writes.
- Suite: test/testing/test-command-contract.test.mjs
- Suite: test/testing/test-run-record.test.mjs
```

Review the entire change, consumers, controls and earlier failures. Record
native, manual and browser evidence separately. Keep the full gate for unknown
impact or required full coverage. Never drop a suite to escape a failure.
AOF checks the named results. The reviewer judges whether the list is sufficient.

Use `aof test <suite>… --item <ref> --reason "<why>"` on the final content.
Runners without per-file counts need one suite per invocation. Commit generated
spec evidence before the clean checkout check. For a targeted plan,
`aof work regression-gate <ref>` verifies the current results without launching
the whole tree. Acceptance rechecks them in the same repository and environment.

Use small probes for environmental faults. Check for a valid resume before
editing an interrupted checkout. Check host readiness and budget margin before
a full launch. Never repeat a pending or declined request or run a manual
whole-tree trial to check a fix.

## The whole tree belongs to the gate

Never run `aof test --all` in story work. The whole tree is the regression gate's: use the milestone's
`aof work regression-gate <ref>` at acceptance. Follow the recorded strategy during UAT.
For this repo's sharded regression, run from a clean detached worktree with `AOF_GLOBAL_HOME`
isolated. Do not run the whole tree again after every fix. A story's chosen suites are evidence for
that story; the gate supplies whole-tree evidence at its own phase.
