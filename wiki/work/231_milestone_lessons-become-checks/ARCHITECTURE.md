---
doc: architecture
---
# 231 · Lessons become checks

## ADR-001 · Separate review from execution

**Context.** A correction may contain arbitrary text. A retrospective already identifies a lesson, and the fitness register names a control.

**Decision.** Add a project-local guardrail command. Use one revision history per qualified lesson under .aof. Keep the wording, evidence, cause, scope, choice and exact proposed edits together. Bind approval to the revision digest. AOF never writes executable files from that data. The reviewer lands or reverses those through project review. A separate explicit verification calls the existing fresh whole-project test command and requires unique passing cases for both examples. Recheck the live register, code and registration. Only then publish the control reference on that lesson. Treat drift or a failed recheck as unprotected. Preserve all earlier decisions.

**Alternatives.** A generated script would turn arbitrary text into authority. A green exit alone would accept skipped tests. A memory hit cannot enforce a check on another checkout.

**Consequences.** Start with projects exposing named cases in their normal test report and controls registered in a fitness table. Evidence describes the last confirmed revision. The project remains responsible for code review and execution permissions. Keep one story because proposal identity, evidence and reversion all update the same history and promotion field.

## Fitness functions

| ID | Invariant | Enforced by | Source |
| --- | --- | --- | --- |
| FF-23101 | Only a separate permitted verification may run project checks or promote a lesson | `test/arch/work/acd-guardrail-permission.test.mjs` | ADR-001 |
