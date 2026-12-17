---
doc: state
---
# 235 · The operator can tell whether a guardrail still works

## Progress

All three stories passed focused verification and independent security review. The [operator walkthrough](../../guardrail-effectiveness.md) covers diagnosis, paired trials and revision decisions. See [verification](VERIFICATION.md) for the live comparison and [regression](REGRESSION.md) for the gate result.

## Notes & decisions in flight

The corrected ADR resolved the fictional decisions. Neither runtime needed the extra rule on that pair. Model results inform operator judgement. They never approve a change.

## Verification

- [x] Executable examples and fitness functions passed their focused checks.
- [x] The three negative probes failed at the intended assertions.
- [x] The agent-run demonstration covered both installed runtimes, a missing target, a skipped registration, legitimate client work and a corrected decision.
