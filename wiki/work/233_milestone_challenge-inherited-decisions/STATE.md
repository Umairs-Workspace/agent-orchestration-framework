---
doc: state
---
# 233 · New evidence can reopen an accepted decision

## Progress

All three stories passed independent AOF security review in an isolated checkout based on c70cd79957dfae2fd5dba69663b11dadfb7aabb0. AOF selected acceptance criteria. The connector walkthrough and all nine examples are executable.

## Notes & decisions

D1–D3 separate reliance, evidence requests and contradictions from operator resolution and reconciliation. Milestone 230 supplies independent review. No lesson or guardrail is required to report a contradiction. The operator assesses the quality of reconciliation evidence.

## Verification

AOF accepted all three stories and the milestone on 16 December 2026. The targeted gate at cc309dad includes ec42d082's session heartbeat change. All 3,938 cases across the 181 required suites passed on Node 22.22.0 in a clean detached checkout. See [REGRESSION.md](REGRESSION.md) for the run records. Earlier runs hit process startup timeouts. The final run used the original limits.

VERIFICATION.md records the same-session and fresh-session tests, negative probes and independent reviews. The isolated Graphify binary was unavailable. The Graphify backend test used a prepared graph and a stale index. Recall during delivery used lexical fallback. The operator walkthrough is in wiki/decision-challenges.md.

## Feedback (for retro)

FF-12404 leg 7 had drifted from the cap helper introduced by 9d14d0ef. The control now checks the caller, fallback and explicit lift. The structural ADR replacement lesson is in 233/02.
