---
doc: state
---
# 213 · Autonomous mode — State

## Progress

Accepted on 2026-11-30. All eight stories are done. The acceptance command used the green whole-tree result for `ba4e7ce4`.

## Operator decisions and implementation record

Operator decisions, 2026-11-22, taken while the milestone was framed:

1. `/aof:autonomous` passes `--autonomous` through to the loop.
2. A `@uat` acceptance stops the work item that owns it. Autonomous mode delivers as much of its
   sub-items, such as a milestone's other stories, as it can.
3. The internal `autonomous` field (the whole-item cascade, chore 200's leftover) is renamed to
   `all` first.

Existing `autonomous` names that stay (surveyed at framing): the `aof:autonomous` skill,
`work.autonomous.{maxAttempts,refine}`, the `loop:autonomous-cascade` loop id, and the mesh
assignment phase `autonomous`.

Operator answers at refine's end review, 2026-11-29:

1. **213/01 Q1:** a policy question that nothing in the record, the chat or research bears on is
   not decided on reasoning alone: it blocks its story, which waits at its Contract gate while its
   siblings go on, and is asked at the end stop (ADR-002 §4, ADR-004 §2).
2. **213/06 Q1:** in an autonomous loop, a completely blocked session's question parks its item
   (posted at once) and the loop keeps driving the others, as for a `@uat` (ADR-006 §5).

The `depends: [193]` edge carried from framing was removed (operator, 2026-11-29). All five of
193's stories are done and only its acceptance is pending; 213/03, the one story that writes 193's
discovery fragments, builds on them as delivered.

Default decisions taken at refine, 2026-11-29 (each is the architect's, recorded in its ADR):

- **The two bundle slots are renamed too** (`autonomous.milestone` → `all.milestone`,
  `output.autonomous` → `output.all`). The SPEC named only the code field; the slots carry the same
  cascade and would otherwise sit beside autonomous-mode prose (ADR-001 §2).
- **213/00 supersedes the internal names in 143/01 task 01**, whose delivered feature names
  `autonomous: true` and `ctx.loopDrive.autonomous`; chore 200 had already superseded the same
  feature's flag. The delivered `.feature` is not edited (ADR-001 Consequences).
- **Decisions are recorded in a per-item `DECISIONS.md`**, beside `RESEARCH.md`, read by a pure
  reader in contracts. The map cites them as `decided D<n>` (ADR-002, ADR-003).
- **The loop adds `--autonomous` to refine, continue and verify, not to review or repair.** The
  SPEC says "every phase command"; review is Codex's independent review and repair already asks
  only what is the operator's. The drive door refuses the flag for those two (ADR-005 §4).
- **The NEEDS_INPUT text changes only for an autonomous drive.** A loop without the flag keeps
  today's text and launch argv byte-for-byte, so its prompt cache is untouched (ADR-005 §5).
- **The design-mock approval under the flag** is Approve when the whole scope is drawn, otherwise
  Later; never Revise. It is a recorded decision, and the import's approval reference names it
  (ADR-007).
- **Continue never widens a span under the flag**; a member waiting outside it is a block for that
  member alone (213/05 Q2).
- **The read and write sets were derived from `aof graph impact`** (graph built
  2026-11-29T16:11:00Z, egress none) plus the owning-suite convention, then subtracted by hand. The
  deriver in `packages/work/src/story-contract-derive.mjs` has no CLI verb to run it from a
  session.
- **diagram not drawn: diagram-generator-missing** (ADR-005's brief is kept; `aof diagram plan`
  answered `available: false`: the diagram-design plugin is not installed).

## Verification

The original seven stories passed 578 scoped checks. The 213/07 repair passed 78 focused cases plus the four milestone architecture controls. Live Claude verify kept the tone story in review with one UAT sign-off, completed its run with no asks, and accepted the independent print story. The full regression finished green with six isolated retries.

[Verification](VERIFICATION.md) · [Regression](REGRESSION.md) · [Outcome](OUTCOME.md) · [Retrospective](RETROSPECTIVE.md)
