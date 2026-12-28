# Testing AOF

Suite reporting: per-file-counts
Prerequisites: Build apps/ui/dist with yarn ui:build before the application assembly CLI cases.

## Choose checks before running them

Use the local CLI (`node packages/core/bin/aof.mjs` in this checkout) wherever this guide says `aof`.
Read the milestone's testing plan and check the area map below. For example, with the revision
before the milestone in `$BASE`, inspect both intended and actual changes.

```sh
aof test --suggest --item 239 --base "$BASE" --intended packages/work/src/commands/test.mjs,test/testing/test-fix-rounds.test.mjs
aof test --suggest --item 239 --base "$BASE" --json
aof test test/testing/test-fix-rounds.test.mjs --reason "Check failure attribution and affected consumers"
```

Both suggestions are advisory and launch nothing. The item form includes committed and local changes,
earlier failures, declared suites and controls. Bare `aof test --suggest` compares this checkout
with HEAD. The scan follows direct imports, test helpers and whole path mentions. Check paths built
from fragments and consumers through core assembly yourself. Explain any deliberate omissions in
`--reason`. A missing base, unknown reach or unbounded shared change calls for full coverage.
Resolve uncertainty before narrowing. A full recommendation never starts a gate.

Projects can add `work.test.selection` without replacing an existing test map. This example adds
a consumer, a mandatory suite, a full-coverage trigger and a worker-time estimate. These hints
cannot authorise evidence reuse.

```json
{
  "rules": [{"paths":["src/reader/**"],"suites":["test/reader.test.mjs"],"why":"reader contract"}],
  "required": ["test/core.test.mjs"],
  "full": ["scripts/runner/**"],
  "costMs": {"test/reader.test.mjs": 250}
}
```

## Check a fix

Inspect `aof test --failed --dry-run` in the failing checkout before launching anything. It shows
the case, any suspected host issue and the proposed retry. Check a missing build, time one process
start or scratch-file operation, or probe service readiness once on the intended host. If a failure
lacks a suite, locate it in the runner report or suite source before naming the retry.

After a correction, `aof test --failed` follows the latest failure and adds changed suites,
importers and mapped consumers. A missing board build can affect the entire named batch. Restore
the ignored artifact first. Use `--fresh` to force a deliberate repeat if a cached answer would
hide a prerequisite change. A retry covering the whole inventory is refused. Hand a
`test-fix-stopped` refusal to the operator. Record confirmed pre-existing failures by case name
in the item's STATE feedback.

## Choose by area

| Change | Suites to consider |
| --- | --- |
| Testing instructions and declaration compilation | `test/testing/test-layout-check.test.mjs`, `test/work/lifecycle/work-update-test-layout.test.mjs`, `test/work/lifecycle/work-test-declared.test.mjs` |
| Importer suggestions | `test/testing/test-importer-scan.test.mjs` and `test/testing/test-command-contract.test.mjs` |
| Test CLI, fix rounds and run records | `test/testing/test-command-contract.test.mjs`, `test/testing/test-fix-rounds.test.mjs` and `test/testing/test-run-record.test.mjs` |
| ACD command prose and runtime rendering | `test/work/lifecycle/map-tests-command.test.mjs`, `test/loop/autonomous-shell-out-prompt.test.mjs`, `test/arch/bundle/`, `test/golden/work-init.test.mjs`, `packages/core/test/bundle-runtime-variants.suite.mjs` (its prompt audit pins the words each high-risk command must keep) |
| Learning commands | the owning `.suite.mjs` files in `packages/learning/test/` |
| Regression gate and checkpoints | `test/run/regression-gate.test.mjs` and `test/testing/test-sharded-report.test.mjs` |
| `aof cloud` | the native files in `packages/cloud/test/`, (on a Mac, `yarn workspace @aof/cloud test:linux`), `test/arch/cloud/`, and `yarn workspace @aof/cloud test:container`. The last needs Docker and the runner does not collect it, so run it yourself for any change to `packages/cloud/src` |
| Work lifecycle, gates and records | the relevant suites under `test/work/lifecycle/`, `test/work/gate/`, `test/work/record/` and `packages/work/test/` |
| Work-stream placement and templates | `test/golden/work-stream.test.mjs` and `test/work/stream/` |
| Golden baselines and fixtures | `test/golden/work-stream.test.mjs` reads `test/golden/baselines/work-stream-*` and its fixtures through `test/golden/work-stream.lane.mjs`. `test/golden/golden-harness.test.mjs` exercises the runner and file adapter. `test/arch/testing/acd-golden-baselines-eol-pinned.test.mjs` and `test/arch/work/acd-work-stream-golden-boundary.test.mjs` are the path controls |
| Core application bindings | their owning feature suites plus `packages/core/test/`. Many import `aof/default-application`, so direct import reach alone is incomplete |
| Memory and knowledge | `test/memory/` and the owning suites in `packages/knowledge/test/` |
| UI | the changed component's suites in `apps/ui/test/` and `packages/design-system/test/`, plus `yarn ui:build` |
| A new module, or a changed import, in a workspace package | `test/bundle/yarn-installation.test.mjs` (its package import allow-list pins each module's imports, and no importer scan reaches it) |
| A module added, removed or emptied of a capability | the `test/arch` controls that name the file or what it does (search `test/arch` for its path, and for the concern: a worktree, a record-doc map, a graph reader). Allow-lists that check their own honesty go red when an entry stops being true |
| A file or control deleted | search all of `wiki/work` for its path, run the stream-wide `aof work validate`, and run `test/arch/work/acd-milestone-66-controls-resolve.test.mjs` (FF-6607b reads every accepted register) |
| A command added to the catalog or the bundle | the native `packages/core/test/application.test.mjs` (catalog count), `packages/core/test/bundle-runtime-variants.suite.mjs` (member count and its `wiki/prompt-audit.md` row), `test/loop/autonomous-shell-out-prompt.test.mjs`, and `packages/core/test/hyperagent-runtime.suite.mjs` for a new practice package |
| Dependencies or install behaviour | `node scripts/supply-chain-audit.mjs` first, then the affected install and packaging suites |

Directory entries describe where to choose suite files. Do not pass a directory as a suite. Inspect
the scenario names and the area's `index.mjs` to identify the files that exercise the change.
Architecture tests under `test/arch/` often read source text or build paths from fragments. Include
the controls for the invariant being changed even when the suggestion does not find them.

## Changes that need no run

A change to only `wiki/work/**` records needs no run unless it changes a contract or an executable
consumer reads those records. For example, `test/testing/test-layout-check.test.mjs` reads this guide.
Check bundle prompts, templates, fixtures, generated instructions and golden files through their consumers.

## Runners, native tests and golden files

Register new array suites in the area's `index.mjs`. The focused runner `scripts/test-shard.mjs`
runs named suites using the same case harness as `scripts/test.mjs`. Pass individual suite files.

The sharded runner schedules each workspace native `node:test` file separately, checks its TAP summary
and keeps its identity in checkpoints. Native files are excluded from named array runs. Use
`node --test --test-reporter=tap packages/core/test/application.test.mjs` for one such file or
`node scripts/test-workspace.mjs <package-name>` for the workspace's registered and native cases.
Keep an isolated `AOF_GLOBAL_HOME`. Do not add native files to the array registry or run every workspace
to check a fix.

Use `node scripts/golden.mjs --lane work-init --update` for an intentional change to the work-init
fixtures. Review `test/golden/baselines/work-init/`, then rerun the same command without `--update`.
Check dependent `test/golden/work-update.test.mjs` when its inherited files change. Use the matching
lane and scenario for other baselines. Never edit generated baselines by hand.

## Machine hazards and slow lanes

Tests that launch daemons or bind ports may require host approval. Leave the live control daemon
(`:4182`, relay `:4183`) running. `test/store/global-work-propagation.test.mjs` uses a fake stream
server with the relay off. Include the slow `test/memory/recall-replay.test.mjs` for recall changes.
Report actual execution counts. A successful process without a trustworthy summary proves nothing.

## Regression strategy for both delivery methods

Spec and acceptance-criteria milestones use the same `## Testing` section in SPEC.md. Stories inherit
it and can focus their own checks in STORY.md. Keep sign-off in SPEC.md or VERIFICATION.md. Targeted
plans are enabled by default. Set `work.test.gate.allowTargeted` to `false` to require full regression.
Omitting a targeted plan or declaring `Regression: full` also requires full regression.

```markdown
## Testing
Regression: targeted
Rationale: The change affects the test command and the records it writes.
- Suite: test/testing/test-command-contract.test.mjs
- Suite: test/testing/test-run-record.test.mjs
```

Review the whole change, consumers, controls and prior failures. Keep required integration, release,
security and regulatory coverage. Preserve independent approvals, live observations and native,
manual or browser evidence. An approved list still needs a pass for every entry.

1. Inspect `aof test --suggest --item <ref> --base <revision> --json`. For a targeted plan,
   `reconciliation` lists retained receipts, invalidation reasons and outstanding suites.
2. Request the named plan suites with `aof test <suite>… --item <ref> --reason "<why>"`.
   The acceptance-criteria path skips valid passes among the requested suites. `--fresh` bypasses
   reuse. Spec delivery requires current assessment and revision evidence. Runners without
   per-file counts need one suite per invocation.
3. Commit generated spec evidence before the clean checkout check. Use
   `aof work regression-gate <ref>` to check a targeted plan without launching the full runner.
   Acceptance checks the results again. A later failure, interruption or skipped case can invalidate
   an earlier pass.

### Batches before a full gate

Projects with `work.regressionPreflight` enabled can use
`aof test --suggest --item <ref> --json` to preview the gate's own selection.
Finish writing feedback first. Pass the same `reconciliation.content` value as
`--expect-content <tree>` to each named batch. If the checkout changes, stop
and repeat the preview. See [preflight and resume evidence](../guardrails.md#require-suggested-tests-before-a-counted-gate).

### Reuse after a tracked edit

Exact tested content is the default. A project with two independent readers can explicitly declare
their complete private inputs under `work.test.evidence`.

```json
{
  "inputs": {
    "test/a.test.mjs": ["src/a.mjs"],
    "test/b.test.mjs": ["src/b.mjs"]
  },
  "environment": ["AOF_TEST_FLAVOUR"]
}
```

List each planned suite's transitive private source files under `src/` with exact, disjoint paths.
Declare every relevant extra environment variable by name, or use `[]` if none apply. AOF also checks
platform, architecture, Node version, test configuration, LANG, TZ, NODE_OPTIONS, NODE_ENV and CI.
An edit confined to `src/a.mjs` can retain B. Globs, overlaps, missing declarations and changes
to tests, shared fixtures, runners or unknown inputs prevent that narrowing. Omit the mapping when
dynamic dependencies make these boundaries uncertain.

### Signed CI evidence

A trusted operator provisions an Ed25519 public key in SPKI PEM format as `public.pem` and a signed
`<content>.json` in `<git-common-dir>/aof/trusted-ci/` outside the checkout. Use regular files and
directories. Keep the private key in trusted CI. AOF checks this local import during reconciliation.
Use exactly these fields, replacing the illustrative values with the independently verified build data.

```json
{
  "payload": {
    "version": 1, "source": "ci", "item": "17",
    "content": "<tested tree hash>", "binding": "<64 lowercase hex characters>",
    "environment": {"platform": "darwin", "arch": "arm64", "node": 24},
    "instant": "2026-12-15T12:00:00.000Z",
    "suites": [
      {"id":"build17-a","suite":"test/a.test.mjs","total":4,"passed":4,"failed":0,"skipped":0,"exit":0,"complete":true},
      {"id":"build17-b","suite":"test/b.test.mjs","total":2,"passed":2,"failed":0,"skipped":0,"exit":0,"complete":true}
    ]
  },
  "signature": "<base64 Ed25519 signature>"
}
```

Sign the UTF-8 bytes of `JSON.stringify(payload)` in the transmitted key order. Match the milestone,
`reconciliation.content`, `reconciliation.binding`, platform, architecture and Node major exactly.
The binding is SHA-256 over the JSON encoding of the Node version, test configuration and ordered
environment entries produced by `evidenceBinding` in `packages/work/src/testing/evidence.mjs`.
Use a UTC `toISOString()` timestamp no later than now. Include each planned suite once, with a unique
ID matching `^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$` and a positive integer count of all passing cases.
Only a newer matching CI receipt can supersede a local observation. Project prose supplies no trust key.

## The whole tree belongs to the gate

Never run `aof test --all` in story work. The whole tree is the regression gate's responsibility.
For a required full run, check prerequisites, host capacity and time remaining. Use a clean detached
worktree with isolated `AOF_GLOBAL_HOME` and `aof work regression-gate <ref>`.

If the latest gate is `not-finished`, check `aof work regression-gate <ref> --resume` before editing.
The sharded runner checkpoints its inventory and unit outcomes. A matching checkpoint on the same
content lets the gate schedule outstanding work and account for completed units once. Keep the local
ledger and report intact. A missing or invalid checkpoint, changed content or inventory cannot prove
completion. A partial run cannot pass.

After two launches, `--again "<reason>"` requires an operator decision. Review the uncovered work,
alternatives, revision change, estimated duration and remaining budget. For a pending `14 G4`, reuse
the existing question across Claude and Codex. Never repeat it or try an equivalent whole-inventory
command. A decline survives a new commit or wording. The operator must answer `Reopen gate 4`, then
separately answer `Run gate 4` later for that token. For launch N the answers are `Reopen gate N`
then `Run gate N`. AOF cannot enforce decisions on external commands. Keep the same policy for
manual invocations.

## Replay selection without changing coverage

Use `node scripts/test-selection-replay.mjs` for historical incidents. To compare a proposal with
independent CI results, capture it on the clean candidate before seeing outcomes. Use a full base
commit ID and the same HEAD for both steps. Keep the comparison files outside the checkout.

```sh
node scripts/test-selection-replay.mjs --base "$BASE" --snapshot "$TMPDIR/plan.json" --history "$TMPDIR/misses.json"
node scripts/test-selection-replay.mjs --snapshot "$TMPDIR/plan.json" --reports "$REPORTS" --shards 8 --history "$TMPDIR/misses.json"
```

Set the shard count to the actual number of `shard-<n>.json` reports expected. A miss keeps that
rule broad in subsequent comparisons using the same history. Incomplete reports can expose a miss
but cannot establish savings. Replay supplies no acceptance evidence.

## Measuring verification

This checkout sets `work.test.verificationMinutes` to 30. The first named
`--item` request or regression gate starts the clock. Suggestions do not.
The clock stores each request under the Git common directory in
`aof/gate-requests/verification/`, using the item ref across worktrees.
Use the gate's JSON `verification` data to distinguish earlier attempts and
waiting from setup, run and reporting. A killed request counts as unfinished.
The result describes the gate decision. Count any later publication and
acceptance time separately when reporting end to end.

The sharded runner gets the remaining time. A stopped runner preserves its
checkpoint. An incomplete inventory cannot pass. When time runs out,
inspect the unfinished units, worker logs and slowest phases before continuing.
Automatic whole-tree restarts stop. An explicit checkpoint resume or a
separately confirmed continuation remains an overrun against the first start.
A focused correction can still provide evidence. Other projects opt in by
setting a positive number of minutes. Existing per-launch limits still apply.

For a bounded comparison from a prepared checkout, run
`node scripts/benchmark-verification.mjs --samples 5`. Add `--contended`
when other work is competing for the host. Compare the same inventory at
two, four and eight workers. Report sample counts alongside p50 and p95,
first failure, interruption and total worker time. Use two minutes as the
focused feedback target and ten minutes for a typical decision. This sample
cannot predict the duration of the complete regression inventory.

For a change to the golden execution adapter, first use
`test/golden/work-stream-execution.test.mjs` to compare both drivers on the
same fixtures and planted failures. Keep the full work-stream matrix in CI.
