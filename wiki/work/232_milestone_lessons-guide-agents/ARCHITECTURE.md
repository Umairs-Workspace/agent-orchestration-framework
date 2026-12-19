---
doc: architecture
---
# 232 · Project guidance

## ADR-001 · Review one destination at a time

An operator may want both a mechanical check and a review question. Use the 231 lesson reader, revision digest, local lock and operator boundary. An explicitly selected guidance history beside the existing history binds reviewed wording, selectors, obligations and lesson evidence. An unstructured judgement stays open. Re-read the current lesson before use. Never replace the check promotion, execute feedback or treat delivery as proof of a change in behaviour.

## ADR-002 · Render an approved rule through the project asset pipeline

Derive project rule resources from approved local revisions at project load. Do not write instructions into operator configuration. Apply them through the ordinary renderer, ownership checks and lock. Keep a literal directory as narrow as each adapter allows. Report lossy mapping. Revoke by withdrawing approval and reapplying. Runtime rules give ongoing context, while decision delivery still needs a phase brief.

**Reassessment, 18 December 2026.** Compare only the existing approved guidance against its recorded hash after checkout conversion. Preserve the operator's surrounding text and the exact hash used to detect concurrent writes. The conversion does not confer ownership on a local file.

**Checkout delivery.** Project asset rendering lists each approved Claude rule in the managed ignore file. Include the generated files in the project commit. Withdrawal removes its exceptions and retains the baseline ignore policy so private settings stay local. Refuse to overwrite an edited ignore file. Global output is unchanged.

## ADR-003 · Resolve live work before each decision

Match a bounded decision phrase, a project path and a phase together. Read the current work item, including declared areas and decisions discovered in refinement. A deterministic reader explains each match once. Supply this same information to direct work, resumed work and both runtime drivers. Associate source and claim with an item and an approved revision. Track presence separately from reviewer judgement. A local fixture cannot supply peer evidence. Evaluation of effectiveness and ADR disputes remain with later milestones.

## Fitness functions

| ID | Invariant | Enforced by | Source |
| --- | --- | --- | --- |
| FF-23201 | Only reviewed guidance can reach a project and a separate check stays intact | `test/arch/work/acd-guidance-approval.test.mjs` | ADR-001 |
| FF-23202 | Rule application preserves operator contents | `test/bundle/guidance-rules.test.mjs` | ADR-002 |
| FF-23203 | Only relevant decisions receive guidance and missing evidence survives re-entry | `test/work/lifecycle/guidance-brief.test.mjs` | ADR-003 |
