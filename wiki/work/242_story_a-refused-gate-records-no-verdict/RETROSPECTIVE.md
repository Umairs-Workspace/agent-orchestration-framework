---
doc: retrospective
promotionFrom: 1
---
# 242 · A gate the runner refuses to start records no verdict, and a gate naming no failure never hides a named pass — retrospective

## R1 · A generic runner protocol was narrowed to one project's runner name

**Kind:** mistake · **Area:** architecture · **Stage:** build · **Owner:** developer · **Raised by:** architect · **Recurs:** none · **Promoted to:** none

**What happened:** the `# refused - <reason>` line was built as a gate-program protocol any runner can
print. A later edit to `ranNothing` made the gate honour it only when the failing TAP point is named
`"test-gate: " + reason`, the name ai-workforce-platform's runner happens to use. The tests passed
because their double prints that same name, so nothing showed that AOF's own sharded runner, or any
other project's, could no longer use the line.

**Why:** the fix was driven by the one project that reported it, and its test double copied that
project's output. Nothing in the suite exercised a second runner.

**Lesson:** when AOF reads a line a project's program prints, match the protocol, never the reporting
project's naming. Give the test double a runner name AOF does not ship, so a match on one project's
spelling fails at once.

**Refs:** `## Findings` F-01, `packages/work/src/commands/regression-gate.mjs` `ranNothing`

## R2 · A refusal and a failure looked the same to the gate

**Kind:** misunderstanding · **Area:** contract · **Stage:** build · **Owner:** architect · **Raised by:** product-owner · **Recurs:** none · **Promoted to:** none

**What happened:** a runner that declined to start said so the only way TAP allows, a failing point
and exit 1. The gate read that as a red verdict, wrote a row that buried the resumable one, and filed
a test record that superseded a green preflight across 222 suites.

**Why:** the gate's program contract had words for a stop, a budget and a deadline (`not-finished`),
but none for "I ran nothing". Every non-green outcome therefore became a verdict on the code.

**Lesson:** any record that later readers treat as "the latest run" must be written only by a run that
observed something. When adding a way for a run to end, decide whether it observed the code, and keep
every outcome that did not out of the row and the test record.

**Refs:** ai-workforce-platform milestone 22 (2026-12-21), `tasks/00_a-refused-gate-records-nothing.feature`
