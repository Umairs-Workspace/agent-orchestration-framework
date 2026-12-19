---
doc: architecture
---
# 233 · Challenging a decision

## ADR-001 · Identify a clause at the point of reliance

An executing owner records a qualified ADR, an exact clause, its assumption, support and disconfirming observation. The clause can belong to an earlier owner. A question requests evidence without asserting failure. A contradiction names its basis, counterexample, consequence and affected refs. Preserve this evidence in the work stream, separately from delivered records. The same report is idempotent. Bind review to the evidence and the cited text. Check the affected owner and children at the existing admission boundary. Leave ordinary 230 coverage intact.

Assumption — a clause can be identified uniquely within the ADR. Evidence — the connector example singles out the binding clause. Two identical clauses would make that ambiguous, so refuse to guess.

**Reassessment, 18 December 2026.** Apply the same hold to a single reference and to every supported range containing affected work. Compare the numeric milestone and story positions, so padding does not change the outcome.

## ADR-002 · Route the challenge through the independent coordinator

Reuse 230's reviewer selection, checked report, owner lock, attempt accounting and token-bound question. Isolate that review from the ordinary owner decision set. A contradiction requires a human disposition even after a clean review. Neither suppression nor an autonomous run can decide it. Ask for an explicit reason and evidence to retain, or return the clause for a successor. A pending disposition still blocks affected work until reconciliation.

Assumption — an owner can serialize operator questions. Evidence — decision resolution already parks a single owner run. A stale token settling a new challenge would invalidate that design.

## ADR-003 · Publish a successor without rewriting history

Check the operator disposition and the reconciliation of each affected contract and check. Append a retained or superseding decision to the same history under the project lock. Apply exact replacements in order inside the cited block. Project that view at brief and memory read time so a stale index cannot resurrect an old binding. Keep unrelated clauses and provenance. A new reliance can cite the successor.

Assumption — all consumers can share a live projection. Evidence — both phase compilation and memory ranking have a read boundary. A fresh session seeing the old binding after replacement would disprove it.

## Coupling

Graphify was unavailable in the isolated checkout. Source inspection linked admission to plan-store, direct build, dispatch and status. The coordinator and driver share the owner revision and answer validation. The phase reader and both memory backends consume architecture independently. These three responsibilities define the story boundaries.

## Fitness functions

| ID | Invariant | Enforced by | Source |
| --- | --- | --- | --- |
| FF-23301 | A contradiction holds exactly its affected work across entry points | `test/arch/work/acd-decision-challenges.test.mjs` | ADR-001 |
| FF-23302 | Only a current operator answer can settle a reviewed challenge | `test/loop/decision-challenge.test.mjs` | ADR-002 |
| FF-23303 | A replacement preserves the original and the other clauses in fresh reads | `test/work/lifecycle/effective-decisions.test.mjs` | ADR-003 |
