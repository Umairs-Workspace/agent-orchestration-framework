---
doc: architecture
---
# 234 · Independent retrospective evaluation

## ADR-001 · Show exactly what the evaluator receives

Resolve the local owner and selected children through work discovery. Use the objective, contract and decisions, original feedback with attribution, findings, check receipts and an optional local incident. Separate interpretations from observations. Use relevant prior lessons across classifications, including archived sources. Show gaps, provenance and bounds. A declaration alone cannot count as execution.

Assumption — the operator can recognise missing material in a preview. The existing grade, test and gate records carry results. A preview that presents a plan, override or a skipped run as passing would disprove the design.

**Reassessment, 18 December 2026.** A story preview also reads its parent's findings register. Include an observation only when the destination column identifies the selected story alone. Keep the original source line and finding ID. Do not treat the parent’s regression status as execution evidence for the story.

## ADR-002 · Keep evaluation separate from execution

A direct operator request names Claude or Codex and opts into one fresh call. Use the bounded one-shot model launcher, an empty working directory, a fixed instruction and strict output schema. Report no findings, missing evidence, incomplete evaluation or findings explicitly. Ask for causal reasoning, who owned the faulty assumption, what checks missed and an earlier signal. Prefer repairs, then deterministic checks, then focused guidance or review. Require scope, limits and supporting references. Allow leaving a sound design alone.

Assumption — project material can be treated as data. A model can return a misleading opinion, so only a schema-checked recommendation is allowed. Any tool use, escalation or evaluation criteria supplied by a report would invalidate this boundary.

## ADR-003 · Hand suggestions to the existing project review

Keep reports in project-local state. Merge duplicate changes for inspection while retaining the individual calls, evidence and disagreement. Preserve the original feedback and source identity when preparing a proposal. Require explicit human selection and exact project edits through the 231 or 232 review route. Refuse to displace an existing decision or pending alternative. A transferable lesson is a suggestion for separate AOF review.

Assumption — an opinion can explain what to change without authority to install it. The existing guardrail command separates proposals from approval and verification. A model response changing a live rule or an accepted document would disprove the assumption.

## Coupling

Graphify was unavailable. Source inspection traced guardrail commands to their work package and test record binding. The execution package already owns isolated model calls. Review history is separate from that transport and feeds both proposal destinations. The public command and its tests are shared, so the three stories integrate in sequence.

## Fitness functions

| ID | Invariant | Enforced by | Source |
| --- | --- | --- | --- |
| FF-23401 | Only scoped evidence reaches the preview and execution claims need receipts | `test/arch/work/acd-guardrail-permission.test.mjs` | ADR-001 |
| FF-23402 | Only explicit evaluation starts a bounded fresh process with no approval authority | `test/arch/memory/acd-recall-pick-launch.test.mjs` | ADR-002 |
| FF-23403 | Duplicate recommendations preserve attribution and cannot overwrite an operator decision | `test/arch/work/acd-guidance-approval.test.mjs` | ADR-003 |
