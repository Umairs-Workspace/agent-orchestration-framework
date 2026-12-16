---
doc: decisions
---
# Decisions

## D1 · Can a check and a rule coexist?

- **Stage:** refine
- **Settles:** 232/00 Q1
- **Decision:** Keep separate review histories keyed by one lesson. Use the existing operator actions with an explicit guidance selector. A bare guidance concern stays open. Approving a scoped instruction authorises guidance only. Retain the single promotion field for the verified control.
- **Evidence:** SPEC.md#scope and 231/ADR-001
- **Why:** A reminder cannot establish test protection and withdrawing it must preserve a verified check.
- **Taken:** run 20261216T181223741Z-0000

## D2 · How should rules be applied?

- **Stage:** refine
- **Settles:** 232/01 Q1
- **Decision:** Apply static project rules through the existing asset pipeline. Preserve operator text and warn when the runtime cannot represent a selector exactly.
- **Evidence:** SPEC.md#demonstration and the existing Codex directory scope in packages/core/src/model.mjs
- **Why:** Runtime path scope alone misses a root launch. Role, memory and the working directory cannot tell us which decision is under consideration.
- **Taken:** run 20261216T181223741Z-0000

## D3 · What can the machine establish about independent evidence?

- **Stage:** refine
- **Settles:** 232/02 Q2
- **Decision:** A claim needs an identified peer implementation or observed interaction, its source and the claim it addresses. Keep the reference with the affected work and approved revision. Show missing evidence to the next session. The reviewer evaluates support.
- **Evidence:** SPEC.md#scope and wiki/planning/self-learning-harness.md
- **Why:** Copying a local manifest into a fixture cannot establish an interface contract. Recording a reference does not prove the claim or decide an ADR challenge.
- **Taken:** run 20261216T181223741Z-0000

## D4 · Which session receives an instruction?

- **Stage:** refine
- **Settles:** 232/02 Q1
- **Decision:** Match phase briefs against the live work description or explicit decisions, affected paths and phase together. Recompute at each launch and on demand during refinement.
- **Evidence:** SPEC.md#demonstration
- **Why:** A root session can miss a rule below the working directory. Reassessing an updated contract catches boundaries discovered after intake.
- **Taken:** run 20261216T181223741Z-0000
