---
doc: state
---
# 233 · New evidence can reopen an accepted decision

## Current status · 19 December 2026

233/00 · Check for unresolved contradictions before direct regression gate entry. See the [project trial](VERIFICATION.md#project-trial-for-milestone-20). Acceptance remains open for the next project trial.

## Prior reassessment · 18 December 2026

Reopened after the first project trial. Earlier sign-off remains in the history. Acceptance is pending a fresh review of the following work.

- 233/00 — Extend the affected-work check to story spans, milestone ranges and equivalent numeric references. Prove the disputed story stays held and unrelated siblings can proceed.

See the [reassessment](VERIFICATION.md#reassessment) for evidence and remaining checks.

## Progress

*The entries below record the original delivery. Current acceptance is pending.*

All three stories passed independent AOF security review in an isolated checkout based on c70cd79957dfae2fd5dba69663b11dadfb7aabb0. AOF selected acceptance criteria. The connector walkthrough and all nine examples are executable.

## Notes & decisions

D1–D3 separate reliance, evidence requests and contradictions from operator resolution and reconciliation. Milestone 230 supplies independent review. No lesson or guardrail is required to report a contradiction. The operator assesses the quality of reconciliation evidence.

## Verification

AOF accepted all three stories and the milestone on 16 December 2026. The targeted gate at cc309dad includes ec42d082's session heartbeat change. All 3,938 cases across the 181 required suites passed on Node 22.22.0 in a clean detached checkout. See [REGRESSION.md](REGRESSION.md) for the run records. Earlier runs hit process startup timeouts. The final run used the original limits.

VERIFICATION.md records the same-session and fresh-session tests, negative probes and independent reviews. The isolated Graphify binary was unavailable. The Graphify backend test used a prepared graph and a stale index. Recall during delivery used lexical fallback. The operator walkthrough is in wiki/decision-challenges.md.
