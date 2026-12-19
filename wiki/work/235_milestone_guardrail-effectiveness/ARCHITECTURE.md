---
doc: architecture
---
# 235 · Guardrail effectiveness

## ADR-001 · Recheck protection on read

Inspect the approved bytes and current lesson, fitness declaration and toolchain. Use the same rule projection as apply to inspect both runtimes independently. Knowledge keeps a pure shortlist. Core supplies a current lookup for ordinary block recall. Keep status queries, unrestricted views and the lesson text intact. A recurrence can carry direct operator evidence. Report its origin separately from observed drift.

Assumption — a previous verification can establish a prior pass. Only a fresh run can prove current selection. A missing runtime file that still suppresses a lesson would disprove this design.

**Reassessment, 18 December 2026.** Keep recorded status separate from live adoption. Inspection, inventory and recall use the same replay evidence. Surface incomplete work before asking for more history.

**Inventory.** Diagnose approved guidance with the same reader used by individual inspection. Share the render plan only within one request. Return runtime states and repair instructions without rule or session text.

## ADR-002 · Bind a replay to a reviewed pair

An operator previews a private JSON case pair and supplies its fingerprint and the approved revision to run. Bind the comparison to an immutable in-memory snapshot including the criteria. Keep results separate from approvals. Run project tests on disposable copies of an explicit baseline with a reviewed prior control state. Use the existing runner, never a command from the pair. Grade individual results. For guidance send only the decision context and choices with the applicable instruction in the treatment. Use independent isolated calls, alternate arm order, retain timing and grade locally.

Assumption — the operator trusts project tests and checks the preview for leaks. A later edit changing a case or rubric seen by a trial, or a missing result recorded as a pass, would disprove this design.

**Reassessment, 18 December 2026.** Use the same case attribution in verification and replay. A flat TAP title may include a suite prefix and elapsed time only when the runner attributes it to the reviewed file. Ambiguity or an unrelated failure cannot prove prevention.

## ADR-003 · Keep decisions and observations distinct

Compare like benchmarks by identity. Keep prior results and append explicit human decisions using the existing history validator and lesson lock. Approval of a replacement must name the reviewed version. Apply still owns generated outputs. Checks still need project review and fresh proof.

Assumption — the operator needs an audit trail within the project. A score changing policy, an orphan rollback or a superseded instruction still selected after apply would break that contract.

## Coupling

Graphify was unavailable. Source inspection traced memory composition, rule generation, the project test command and the isolated evaluator. The stories share the guardrail command and integrate in sequence. Test and decision replay have independent execution paths inside the second story.

## Fitness functions

| ID | Invariant | Enforced by | Source |
| --- | --- | --- | --- |
| FF-23501 | Current target evidence governs protection | `test/arch/work/acd-guardrail-permission.test.mjs` | ADR-001 |
| FF-23502 | An approved, frozen comparison is blind and operator initiated | `test/arch/memory/acd-recall-pick-launch.test.mjs` | ADR-002 |
| FF-23503 | Only reviewed revisions can change guidance without losing history | `test/arch/work/acd-guidance-approval.test.mjs` | ADR-003 |
