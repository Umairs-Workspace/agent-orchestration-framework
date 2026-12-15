# Testing AOF and testing projects with AOF

15 December 2026 · Engineering assessment and proposal

**Decision to make.** Can a milestone close on evidence that covers its changes, while the project still checks the whole product regularly? I recommend making that possible. First prove the selection rules against known failures. Keep the current acceptance rule until that comparison is credible.

The operator's target is a trustworthy answer within 30 minutes. Cutting a deadline changes how long we wait for an incomplete answer. It saves no test work. Measure elapsed time from requesting verification to receiving usable evidence, including setup, queues, retries and reporting.

## What the evidence says

I examined the tracked regression records at `f347fc7f`, the runner, the workflow instructions, the saved suggestions for 236/04–06 and the interrupted detached run on `bd6d8f5a`. This is an analysis of existing runs. The timings do not predict performance on a different host.

| Observation | What it tells us |
| --- | --- |
| From 1–15 December, before 236, 12 of 13 timed attempts exceeded 30 minutes. Median duration was 61.4 minutes. The two green runs took 31.0 and 54.3 minutes. | The normal path already missed the target before 236. Even leaving out the longest outliers, this is systemic. |
| Of ten distinct items with December records, eight ended in an override and two in green. From 1 November the corresponding figures were 11 overrides, ten green and one red across 22 items. | Overrides have become routine. They include scoped rechecks after real fixes, deliberate focused sign-off and host failures. Counting them all as test failures would be misleading. |
| 236 ran for 120 minutes and finished with `not-finished`. Its result contained empty unfinished and slowest lists and no log path. There were 269 local unit logs. | The outer deadline discarded the runner's opportunity to report useful progress. A raw log is insufficient proof that all assigned tests completed. |
| The 236 logs contained 1,255 distinct file timings, totalling 43,409 seconds across workers. The work-stream golden suite contributed 8,544 seconds across 108 chunks, about 20%. | This is accumulated time including waits, not wall time or CPU time. Even eliminating the largest suite entirely would leave about 34,866 seconds of observed work. At eight workers that would still take roughly 73 minutes if conditions stayed the same. |
| The local timing file had 15 entries, with 13 matching those 1,255 files. The 105 cases in `config-inspect.test.mjs` had a fallback estimate of 52.5 seconds. They recorded about 2,498 seconds. | A schedule based on missing history and case counts cannot reliably balance this workload. The gap includes host delays. It does not establish that the test itself needs 42 minutes on a healthy machine. |
| A standalone Node version check took 36.5 seconds, then 0.78 seconds on a later sample. The copied-core suite previously timed out and subsequently passed all 11 cases. | Host contention was real. The samples do not establish its root cause. I also ran golden regeneration and focused checks alongside the gate, adding competing work and making this run unsuitable as a clean benchmark. |
| The saved suggestions for stories 04, 05 and 06 contained 112, 96 and 95 suites, 227 distinct. Their union omitted the work-stream goldens, CLI startup ceiling and board freshness control. The earlier-commit gate found problems in all three. | Selection needs stronger dependency information. These were snapshots of different working diffs, not a replay of the entire milestone. They identify gaps, not a measured false-negative rate. |

**Counting method.** Read the tracked `wiki/work/**/REGRESSION.md` tables, including archived items. Filter by the recorded UTC instant. Count each timed attempt once, including reds and interruptions. Take the latest row per item for the outcome distribution. Exclude overrides from timing. For 236, sum the `# file` durations by path in the original worker logs. These omit unreported work, including interrupted files. The 236 run is separate from the historical figures. No CI timings were inferred from workflow declarations.

## Where the work comes from

### AOF's general policy

1. **The developer already has a shorter path.** [Story guidance](../../../.agents/skills/aof-build/procedure.md) calls for named suites, suggestions and a focused failure round. [The test command](../../../packages/work/src/commands/test.mjs) supports reuse on matching content, a lock against duplicate requests and `--failed`. Keep these. A new version of the old selector that expands an unfamiliar path to the whole repository would repeat [210's failure](../../work/210_milestone_bounded-test-runs/SPEC.md).
2. **Selection lacks a durable change boundary.** [Changed files](../../../packages/work/src/testing/changed.mjs) are ordinarily the working tree against HEAD. A clean checkout after several story commits can have an empty working diff. [The scan](../../../packages/work/src/testing/importers.mjs) follows imports and helpers under test roots and literal path mentions. It cannot generally traverse production dependencies or infer a rendered asset, CLI binding, runtime configuration or dynamically enumerated architecture check. [This project's mapping](../../work/TESTING.md) supplies some missing knowledge in prose.
3. **Evidence reuse is coarse.** [The ordinary test record](../../../packages/work/src/testing/record.mjs) uses Git tree content, including untracked, non-ignored files. Unrelated changes can invalidate it. Spec evidence has a separate content calculation and `--item` requests fresh execution. Reuse of a test result and approval of the current spec are separate decisions.
4. **Final acceptance resets the scope.** [Item status](../../../packages/work/src/commands/item-status.mjs) calls the regression check for both milestone methods. [The predicate](../../../packages/work/src/regression-record.mjs) requires a green whole-tree row. [The gate](../../../packages/work/src/commands/regression-gate.mjs) launches a new full run except on a valid same-content resume. A focused green cannot settle a gate failure after a fix. Conversely the row predicate itself checks scope and result without comparing the current inputs to the tested inputs. Require that comparison in any new acceptance model.

### This repository's implementation

| Cost | Evidence | Recommended change |
| --- | --- | --- |
| Multiple layers of child processes | [Work-stream](../../../test/golden/work-stream.test.mjs) applies 150 scenarios to five store configurations. [The harness](../../../test/support/golden/harness.mjs) starts a fixture process which [starts the CLI](../../../test/golden/fixtures/work-stream/run-case.mjs) and sometimes more observation commands. | Keep the matrix initially. Execute pure behaviour in isolated application instances with fresh fixture data. Retain real processes where startup, argv, environments, exit codes, persistence or a fresh session are the behaviour. Compare all old and new outputs before retiring duplicate execution. |
| Hidden concurrency and coarse failures | [One registered case](../../../test/command/command-core-contract.test.mjs) invokes [all native workspace tests](../../../scripts/test-workspace.mjs) with a 90-second timeout inside another worker. The parent cannot select or attribute these tests individually. | Register native files or owner groups as independent tasks with a shared concurrency budget. Preserve an inventory check that catches missing and duplicate cases. Remove the aggregate rerun only after parity is demonstrated. |
| Unreliable scheduling | [The sharded runner](../../../scripts/test-sharded.mjs) replaces the timing file with the current run's observations. A completed partial run can overwrite broad history. Stopped runs write no timings. [Fallback estimates](../../../scripts/test-harness.mjs) assume half a second per case. | Merge observations by file and environment, keeping unrelated entries. Mark incomplete, stale or contended samples. Verify partial updates and concurrent writes against a known full history. The exact writer of the observed 15-entry file is unknown. |
| Expensive late feedback | [The pool](../../../scripts/test-sharded-pool.mjs) waits for all workers before replaying failed units serially. A packed unit can rerun unrelated files. [The report](../../../scripts/test-sharded.mjs) is finalised after the pool returns. | Report first failure immediately. Persist the planned inventory before launch and checkpoint verified completions atomically. Recheck the smallest safe unit once. Preserve ordered fixtures as a group. Distinguish an assertion failure from a worker that never started. |
| Duplicate full verification | [Pull request CI](../../../.github/workflows/test.yml) already partitions the suite over eight jobs and checks combined coverage. [The milestone workflow](../../../.github/workflows/gate.yml) separately invokes the gate. | Let verified CI results satisfy the corresponding checks when the tested revision, platform, inventory and policy match. A Linux result alone cannot settle a macOS-specific requirement. CI's configured ten-minute goal is not evidence of its actual duration. |

## Proposed decision rule

**Choose checks by the change and its consequences.** Keep delivery method independent. A spec can change a shared contract. A milestone with detailed acceptance criteria can make a local change.

| Change | Minimum evidence to request | When to broaden |
| --- | --- | --- |
| Work record or documentation | Structure, links and relevant readers | A template, example, prompt, fixture or published input needs its consumers exercised. Classify by use, not suffix. |
| Local implementation | Changed tests, owning behaviour, downstream consumers, applicable controls and previously failing checks | Public exports, schema or shared state reach additional owners. |
| Shared CLI, record format, provider or install workflow | Contract and compatibility tests across consumers, affected golden cases, real CLI and installed-runtime checks | Unknown consumer set, unbounded effects or a project requirement triggers full verification. |
| Runner, dependency graph, lockfile, selector or global configuration | Full inventory and applicable platform checks | Also require independent comparison when changing the mechanism that decides what ran. |
| Regulated or security-critical work | Project-mandated checks, audit evidence, independent review and human sign-offs | These requirements are additive. Selection may never remove a required check. |

For **236**, a change spanning CLI, storage, work lifecycle, workflows, UI and memory, I would still require broad verification. It is a good test of whether the planner expands scope correctly. Use a small isolated fix to demonstrate that the same planner can narrow scope.

### What AOF should own

1. Record an explicit base revision for the item and compute the complete change set through the candidate, including local edits, deletions and renames. Detect missing bases and unrelated concurrent work. Distinguish an empty working diff from an unchanged item.
2. Ask the project's test adapter for test identities, input relationships and runnable groups. Combine those with project path rules, required controls, previous failures and the item's checks. Prefer the build system's own dependency model where available. A generic scanner is a fallback. An unknown file expands to an owner only when that boundary is demonstrable. Otherwise run the full inventory.
3. Produce an inspectable plan listing each required check, why it was selected, which evidence can be reused, what is unresolved and the estimated duration. Let agents add checks. Require a recorded policy decision to remove mandatory checks.
4. Reuse a passing result only when the check, inputs, dependencies, fixtures, toolchain, relevant environment and policy still match. Use broader invalidation for dynamic readers. Keep approvals, current-revision proof and required live observations separate. A missing or interrupted result supplies no pass.
5. Accept when every obligation in the current plan is satisfied. Record explicitly whether coverage was targeted or full, with the base, candidate and per-check provenance. Never relabel a partial result as a full run. Keep full verification as the conservative default for projects without reliable mappings.

## One testing guide for both delivery methods

Keep one project-owned guide at the path declared by `work.test.instructions`, normally [wiki/work/TESTING.md](../../work/TESTING.md). The existing [map-tests command](../../../packages/acd/assets/commands/map-tests.md) can draft it. Reuse an equivalent guide when the project already has one. Both build and verify should consult it. Keep it outside the milestone so it adds no routine paperwork to either delivery method.

The guide should explain which behaviours share dependencies, how to run the smallest useful checks, which changes require additional coverage, how to test the runner itself, and which environment faults have cheap diagnostic probes. Derive commands, time limits and retry policy from configuration wherever possible. Validate any examples against that configuration to prevent drift.

Keep item-specific obligations with the work. A spec result names the check and its evidence in SPEC. Acceptance criteria name the scenario and its evidence in the existing verification record. Store actual test plans, attempts and decisions as machine-readable run records. The agent should be able to explain which results remain valid after a change in either mode.

### Decide the next action before asking for another gate

| Situation | Default action |
| --- | --- |
| A fix needs checking | Run the failing cases and affected consumers. If a failure lacks suite attribution, resolve it from the logs or name the owning suites explicitly. A direct runner invocation of the whole inventory counts as a full run too. |
| The runner or environment appears faulty | Measure the suspected cause with small probes and representative suites on the intended host. Check runtime variation and budget margin. A full run is a poor diagnostic experiment. |
| The gate stopped early | Preserve the tested checkout and inspect the checkpoint before editing it. Resume only if the evidence is valid, the relevant inputs are unchanged and the remaining work fits the budget. Otherwise identify the missing evidence. |
| A complete run had a narrow failure | Under a validated selection policy, retain unaffected passes and replace only the failed and invalidated results. Reconcile the complete obligation list before acceptance. A changed runner, shared fixture or environment may invalidate much more than the failing case. |
| A new full run might be needed | Show which obligation remains uncovered, why narrower checks or a resume cannot cover it, what has changed since the previous attempt and how the estimate fits the budget. Without that justification, do not request a launch. |
| A request is pending or declined | Persist the decision across sessions and runtimes. Reuse the pending request or honour the decline. A retry, new commit or reworded rationale must not reopen it. Only an operator reopening the decision should permit another request for the same launch. |

The [current gate](../../../packages/work/src/commands/regression-gate.mjs) counts launches and checks for an affirmative answer after two. It does not establish that another full run is useful. Handle pending, declined and unanswered states explicitly in the shared decision logic. Prompt guidance alone cannot enforce this for hand-launched commands. Record full runs through a shared launcher where possible, and make the decision visible before invoking a project runner.

**Acceptance tests for this proposal.** In both modes, a local fix after a complete red run should reuse valid checks, a missing checkpoint should prevent a false pass, and changing a shared test fixture should invalidate all dependent results. Simulate a refused fourth launch, restart the agent in a different runtime and verify that no second question or equivalent whole-tree trial occurs. Check that an explicit operator decision to reopen works.

## Order of work and experiments

| Priority | Experiment | Evidence needed to proceed |
| --- | --- | --- |
| 1. Make the current gate measurable and recoverable | Compare the same fixed revision on an otherwise idle host at two, four and eight workers using a representative subset first. Include process-heavy, pure, native and integration cases. Force a controlled interruption in a small fixture. | Record startup latency, wall time, total worker time, retries, first useful failure and completed inventory. A killed worker leaves a readable checkpoint. Resume finishes only missing safe units and accounts for each case once. No missing result can produce green. |
| 2. Reduce work per check | Prototype the work-stream matrix and separate native tasks. Repair timing history. Compare cold and warm runs with the same case list. | Identical verdicts and output deltas, including intentionally broken fixtures and shuffled order. Report saved process launches and elapsed time separately. Check for shared state leakage. |
| 3. Evaluate selection without changing acceptance | Replay historical changes and confirmed failures, including 219, 222, 228, 229, 230 and 236. Include narrow edits, deleted inputs, changed assets and shared contracts. Compare predicted selections with existing full runs and future CI runs. | Every known regression in the agreed corpus must be selected or trigger broader coverage. Investigate every missed failure. Publish misses, unnecessary selections, fallback rate and cost saved. A finite replay cannot prove zero future misses. |
| 4. Enable targeted acceptance selectively | Start with well-mapped projects and low-risk changes. Use full CI at integration and release, plus scheduled comparisons. Keep existing gates for broad changes. | Measure request-to-verdict p50 and p95, override rate, infrastructure failures and defects first detected by broader checks. A missed regression restores broader coverage for the affected rule until fixed. |

**Proposed service targets for this repository.** Aim for typical focused feedback within two minutes, typical milestone decisions within ten, and a complete verification decision within 30 minutes on a declared reference environment. Report all attempts including timeouts. At the limit, preserve progress and treat an incomplete run as a testing-system failure requiring investigation. Chaining fresh 30-minute runs defeats the target.

The first two changes improve correctness and speed under today's gate. The last two change what AOF may accept and need measured evidence before rollout. No timeout, acceptance rule or test coverage was changed for this assessment.
