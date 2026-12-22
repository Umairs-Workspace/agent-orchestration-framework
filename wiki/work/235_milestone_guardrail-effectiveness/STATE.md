---
doc: state
---
# 235 · The operator can tell whether a guardrail still works

## Current status · 21 December 2026

235/00 · Keep a recurrence, a delivered warning and a demonstrated prevention distinct. See [trial evidence](VERIFICATION.md#project-trial-for-milestone-22). Acceptance remains open.

## Previous trial · 19 December 2026

235/00 · Keep delivered guidance eligible for recall until a paired replay demonstrates prevention on both runtimes. See the [project trial](VERIFICATION.md#project-trial-for-milestone-20). Acceptance remains open for the next project trial.

## Prior reassessment · 18 December 2026

Reopened after the first project trial. Earlier sign-off remains in the history. Acceptance is pending a fresh review of the following work.

- 235/00 — Check that inspection, recall and the installed harness command agree about incomplete and ineffective guardrails, including after a green rerun.
- 235/01 — Exercise the same flat TAP output in proof and paired replay. Require a unique result from the intended suite and keep a missing baseline inconclusive.

Inventory now reports missing guidance on either runtime alongside outstanding checks. The Workforce trial exercised removal and restoration with memory disabled.

See the [reassessment](VERIFICATION.md#reassessment) for evidence and remaining checks.

## Progress

*The entries below record the original delivery. Current acceptance is pending.*

All three stories passed focused verification and independent security review. The [operator walkthrough](../../guardrail-effectiveness.md) covers diagnosis, paired trials and revision decisions. See [verification](VERIFICATION.md) for the live comparison and [regression](REGRESSION.md) for the gate result.

## Notes & decisions in flight

The corrected ADR resolved the fictional decisions. Neither runtime needed the extra rule on that pair. Model results inform operator judgement. They never approve a change.

## Verification

- [x] Executable examples and fitness functions passed their focused checks.
- [x] The three negative probes failed at the intended assertions.
- [x] The agent-run demonstration covered both installed runtimes, a missing target, a skipped registration, legitimate client work and a corrected decision.
