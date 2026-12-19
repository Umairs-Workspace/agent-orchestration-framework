---
doc: architecture
---
# 239 · Evidence for efficient regression

## ADR-001: Explain the complete change before narrowing

**Status:** Accepted
**Date:** 2026-12-15

**Context.** A working diff lost committed changes in 236. Textual imports
miss consumers of generated files. A project may have only TAP output.

**Decision.** Extend the existing test command and its one injected importer
scan. An item proposal names an explicit base revision and includes tracked
and untracked changes through the current checkout. Include both rename ends,
declared suites, prior failures, registered controls and project mapping rules.
Show unknown inputs and fall back to full coverage for unbounded impact.
Use path rules as data. Never execute a project adapter during selection.
Keep proposals advisory until an independent replay supports the rule.
A recorded targeted plan still requires the reviewed suite list in SPEC.

**Alternatives.** A second parser would disagree with fix rounds. A mandatory
graph service excludes existing projects. A working diff alone fails on a clean
checkout after a commit.

**Consequences.** Existing bare suggestions and named invocations remain valid.
Refine can plan with provisional paths and build can compare with actual changes.
Updates refresh instructions and expose stale capabilities without rewriting guides.

### Follow-up on 18 December 2026

[D6](DECISIONS.md#d6--test-scope-during-harness-work) separates guardrail
history from executable changes. The inventory and planner share the same
filename rules. The planner keeps records visible and checks actual imports,
path mentions and project mappings before classifying unmatched records as
metadata. This exception never applies to the check itself, registration,
configuration, unknown files or the input comparison for evidence reuse.

The toolchain reports whether its template can select files. Named runs,
fix retries and configured audits refuse a missing selector. Guardrail
verification uses one fresh named run outside story work, with the normal
record writer. It checks both distinct approved examples and refuses
ambiguous or unrelated suite labels. The harness workflow asks the operator
before widening the selection. An approved suite can scan many source files
without executing their test suites.

## ADR-002: Account for obligations at the existing acceptance boundary

**Status:** Accepted
**Date:** 2026-12-15

**Context.** A complete snapshot match is safe but invalidates all passes on
tracked edits. A failed attempt may be followed by an operator decline.

**Decision.** Keep the record writer and the shared targeted evidence check.
Only a project-declared complete input boundary may narrow the comparison for
a suite. Bind the suite, transitive inputs, fixtures, runner, policy, platform
and relevant environment. Unknown, changed shared or dynamic inputs invalidate
broadly. Prefer exact content. Only accept CI results through a trusted local
import with independently matched provenance. Never let repository prose
declare its own result. Preserve later failure precedence, current spec proof,
required approvals and gate scope. Use the owning item and launch ordinal for
the operator decision, independent of wording or runtime. Preserve a pending
or refused launch until the operator acts.

**Alternatives.** File timestamps cannot establish freshness. A refusal stored
in a prompt disappears on resume. Automatically accepting an imported summary
would let a partial inventory settle a full obligation.

**Consequences.** Explain missing or invalid evidence per suite. Diagnostic
runs can narrow without changing the acceptance plan. Whole-suite trials
outside AOF remain outside its authority.

## ADR-003: Count completed work once across interruptions

**Status:** Accepted
**Date:** 2026-12-15

**Context.** The outer timeout on 236 left no usable summary. Hidden nested
workers and incomplete timings distorted both cost and attribution.

**Decision.** The runner owns planned units, durable completion and timings.
Publish checkpoints by atomic replacement before work and as units settle.
Use the existing gate record and resume contract to preserve the content key.
Keep ordered cases together. Isolate native tests, retain process tests for
process semantics and compare case inventories before removing duplication.
Use monotonic elapsed time within an attempt and durable start instants across
attempts. Distinguish a wall time from aggregate worker time.

**Alternatives.** Parsing loose logs can invent a pass. Reducing the timeout
alone loses evidence. Bulk in-process conversion can hide process failures.

**Consequences.** A partial result is useful for recovery, never acceptance.
Measure on a fixed representative subset and report incomplete comparisons.

### Diagram

Show the runner saving an inventory, workers publishing completions, then the
gate recovering a matching checkpoint and scheduling only the outstanding work.

## Fitness functions

| id | invariant | enforced by (arch-test) | from |
| --- | --- | --- | --- |
| FF-23901 | Selection and fix rounds use one importer scan. | `test/arch/testing/acd-one-selector-one-changed-set.test.mjs` | ADR-001 |
| FF-23902 | Only the ledger writer creates local test receipts. | `test/arch/testing/acd-test-record-one-writer.test.mjs` | ADR-002 |
| FF-23903 | A gate result stays evidence for the command that decides acceptance. | `test/arch/grade/acd-gate-result-is-evidence.test.mjs` | ADR-002 |
