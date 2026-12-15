---
doc: architecture
---
# 236 · Delivery contracts on a shared milestone

## ADR-001: Resolve delivery at creation

**Status:** Accepted
**Date:** 2026-12-14

**Context.** The milestone already owns SPEC, STATE, a dependency identity and review
history. Both a ready spec and an unrefined scenario milestone can have zero children.
The [initialiser](../../../packages/core/src/application/bindings/work/init.mjs) already
distinguishes a fresh configuration from a missing option on an existing one.

**Decision.** Put pure method parsing and resolution in the contracts workspace.
Expose distinct creation and recorded-item operations. Creation selects an explicit
choice, then the project default, then the legacy fallback. A confirmed requirement
for scenarios takes priority. Persist the canonical result before promotion. Readers
use only the record, including legacy fallback for genuine absence. Treat malformed,
duplicate or conflicting values as an error. An unavailable record has unknown
delivery. Never substitute a local default for an unavailable remote record.

**Alternatives.** Inferring from children makes deletion change the contract. Adding a
new type duplicates milestone ownership and requires renumbering or migration on escalation.

**Consequences.** The creation surfaces share one resolver. Extend a current status
or detail response for the CLI and expose the method through the board projection.
Preserve the frozen default list shape. Avoid loading every document on each poll.

## ADR-002: Schedule the unit that owns the contract

**Status:** Accepted
**Date:** 2026-12-14

**Context.** Readiness drills through milestones and the loop treats zero stories
as a request for breakdown. Assessment and acceptance also assume that a story
already discharged build-level obligations before the milestone can close.

**Decision.** Derive the execution unit from the recorded method. A spec milestone
owns both the build and item obligations. Use the existing dependency, lease, range,
retry, stop and resume paths. Do not fabricate a child or treat the milestone as a
chore. The assessor remains the plan writer. Pin the method, contract and decision
revision with the plan. Compare again on resume, dispatch and acceptance. A missing
plan cannot excuse a required check.

At escalation, checkpoint the existing ref and record the reason and obligations.
Pause delivery until the recorded method and reassessed plan agree. Recovery resumes
that transition, retaining all declared obligations and reachability of the original
evidence. Reject a downgrade after execution starts. A policy requiring scenarios
is distinct from a review requirement. A dedicated security or compliance record
required by policy also calls for escalation so its owner and evidence are retained.
Unresolved material uncertainty holds the affected work. An isolated keyword supplies
no decision. Allow explicit reselection before execution when policy permits.

**Alternatives.** A prompt-only switch cannot govern direct status calls or a resumed
range. A second scheduler would need its own recovery and cancellation semantics.

**Consequences.** Route once before dispatching phase-specific instructions. Pending
human approvals remain pending under autonomous execution. Keep decisions visible
throughout, using the existing register and replacement rules. Include an assumption
in the relevant decision revision when present. Preserve hashes of older entries.

### Diagram

Show why a paused spec build cannot resume a superseded plan. Draw a state view
of the milestone record, assessor, running build, checkpoint, scenario refinement
and acceptance. Follow the normal spec path and the escalation path through a
still-required human approval. Label the retained reference and the revision check.

## ADR-003: Verify the pre-acceptance revision

**Status:** Accepted
**Date:** 2026-12-14

**Context.** The plan gate assumes that primary phases ran. The current test record
key includes tracked documents. Appending a verdict changes that key.

**Decision.** Resolve each observable result and its required verifier against the
agreed SPEC before build. Maintain stable result identities in run evidence tied to
the owner, scope, contract, decision revision and tested content. Retain the latest
applicable verdict per result, including failure or withdrawal. Resolve pointers
against existing run, test and human-answer records. Manual observations must name
actor, procedure and observed result. Never interpret free-form prose as authority.

The status command checks evidence and existing plan, audit, regression and review
obligations on the same snapshot. Serialize with the owning transition. Recheck
the revision before publishing. Use a recoverable, idempotent close keyed to that
snapshot. The generated summary and done status share one record update. Stage the
outcome before publication and exclude unfinished spec outcomes from recall. Only
generated closing writes are accounted for in the receipt. Never exclude the whole
work directory from evidence validity.

**Alternatives.** Reading a self-reported PASS conflates a claim with its evidence.
Requiring the final commit to match the test key after writing sign-off cannot converge.

**Consequences.** Leave failed attempts inspectable. A retry can finish a pending
publication exactly once. A different revision must establish its own evidence.

## ADR-004: Select one lesson source per owner

**Status:** Accepted
**Date:** 2026-12-14

**Context.** OUTCOME supplies product facts. Retrospective parsing, validation,
accounting and promotion independently expect a separate retrospective today.

**Decision.** Expose a work-owned lesson source with the original path, section bounds
and line offsets. A delivered spec milestone supplies only the Lessons section of
OUTCOME. ACD continues to use the retrospective. Reuse the existing lesson grammar,
composite identity, feedback IDs and promotion rules. Separate capability and gap
parsing from lesson parsing. Keep authored product facts intact on promotion.

**Alternatives.** Mirroring entries into a generated retrospective gives two histories.
Parsing the whole outcome as a retrospective mistakes similarly named capabilities
for lessons.

**Consequences.** The doctor, validator, index, recurrence and promotion readers
must agree on ownership. Rebuilds preserve source citations and avoid double counting.
An uneventful delivery has no lesson and incurs no additional evaluation session.

## Fitness functions

| id | invariant | enforced by (arch-test) | from |
| --- | --- | --- | --- |
| FF-23601 | Only the creation resolver consults the project delivery default. Execution and display consume recorded identity. | `test/arch/work/acd-delivery-resolution.test.mjs` pending | ADR-001 |
| FF-23602 | Assessment owns plan writes. The scheduler and the acceptance path share the execution unit and required step scope. | `test/arch/loop/acd-delivery-unit.test.mjs` pending | ADR-002 |
| FF-23603 | The status transition checks current evidence before publishing a spec acceptance. No prompt or board writer issues a verdict. | `test/arch/work/acd-spec-acceptance.test.mjs` pending | ADR-003 |
| FF-23604 | Indexing, validation, recurrence and promotion share the lesson source and canonical vocabulary. | `test/arch/memory/acd-lesson-source.test.mjs` pending | ADR-004 |

Register each suite in its directory index. At build, record a red probe for each
control in this milestone's verification register. Retain existing controls on the
plan writer, frozen list output, canonical item status and source directory budgets.

### Planned failure checks

In a disposable fixture, introduce each change separately. Record the observed
failure message and confirm the control passes again after restoring the fixture.

| Story | Control | Change that must fail |
| --- | --- | --- |
| 00 | FF-23601 | Make the reader consult a changed project default for an existing milestone. |
| 03 | FF-23602 | Have the scheduler omit an item-level obligation that the assessor retained for a direct build. |
| 04 | FF-23603 | Let a direct status transition publish acceptance before checking the current revision. |
| 05 | FF-23604 | Have one index reader use a retrospective for a spec outcome with a lesson. |

## Boundary evidence

The whole-root graph build timed out after 600 seconds. Graph coupling is unknown.
No impact count or historical graph was used. These boundaries follow source inspection.

- `packages/work/src/readiness.mjs:126` reads the work view and dependencies.
  `packages/work-loop/src/engine.mjs:1499` treats no children as refinement.
  Keep selection and plan execution aligned with the same resolved method.
- `packages/work/src/commands/assess.mjs:86` already selects decision and security
  reviews. Keep reassessment with dispatch, including the scope handed to the gate.
- `packages/work/src/commands/item-status.mjs:746` combines build review and plan
  admission. The status owner integrates the proof rules. Keep new proof logic
  in a focused module. The loop engine and status command already span 2,141 and
  954 lines. Do not introduce another private task traversal (debt item 94).
- `packages/server/src/board-ui.mjs:81` obtains rows from the list command.
  `apps/ui/src/board/Overview.tsx:205` infers progress from story count. Keep the
  read model and its visual consumers together and keep raw operator text out.
- `packages/knowledge/src/memory/local-indexing.mjs:892` and
  `packages/work/src/memory-accounting.mjs:210` both select retrospective input.
  Change those consumers together, along with their doctor and validation paths.
  The 1,056-line index should delegate source selection to the work layer.

Debt 55 concerns ADR compaction and 87 concerns experimental edit controls. Neither
is changed by the method selector. Retain their existing ledger scope.
