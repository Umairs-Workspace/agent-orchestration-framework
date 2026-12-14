---
doc: architecture
---
# 230 · Codex v2 launch checks and independent review of builds and decisions

Decided on 2026-12-12. [Research](RESEARCH.md) describes the checkout before 229 lands.
The decisions below use 229's public names. Its plan and lifecycle interfaces are prerequisites.
Confirm the concrete paths against the delivered 229 before authoring the affected contracts.

## ADR-001 · Preserve the change of each build

**Context.** R1 explains why the direct remedy can return clean while the story still owes
review. A build's identity and the integrity check on a reviewer's working tree serve different
purposes. A change to a run log must leave the former intact.

**Decision.** Bind a capture to the story, node and build run. For a direct drive, loop, wave
or interactive build, mark the run's purpose at the source, take the baseline before the first
edit in the actual lane, and seal its result before releasing the lane. A resumed attempt keeps
its original baseline. Use the existing `treeKey` producer and injected Git port as in
`packages/work/src/contract-snapshot.mjs:12`. Pin both trees in a private local Git ref namespace
per build, separate from the first story ratchet. Retain them while their run is recoverable.
Use the run writer and a versioned section of `brief`. Preserve the closed top-level envelope.
Never push private refs or record a second copy of the source diff in a run.

Record the changed implementation and test paths, including additions, deletions, both sides
of renames and file modes, and the story's task contract inventory. Compare their contents
against the sealed result at launch, settlement and acceptance. A fix inherits the original
review scope and records its narrower delta and prior Blockers. Use the whole lane diff to
discover changes even outside declared writes. Check the declared implementation scope for
later additions too. Exclude bookkeeping by role, including run, status and review records.
A sibling's unrelated edits outside the scope do not invalidate a pass. During the actual
session retain 222's separate before/after edit check.

Use one lookup for the latest relevant build in the drive and status gate. A later unfinished
build prevents falling back to an older pass. Validate supplied handoffs against that same
identity. Recover the sealed diff by tree IDs, including after worktree deletion. A missing
object on a different node requires recovery on the owning checkout or a new captured build.
Do not mint a reviewer for an unprovable change. Preserve 222's operator-built hand review,
old records through 229's translation and the operator-only skip. Neither a decision-review
run nor its report is a build or a code verdict.

**Alternatives and consequences.** A merge base absorbs other work. A whole-tree equality
check fails on the review's own records. A run ID alone misses later edits. Keeping immutable
trees costs local storage. Pruning the owning run may release its pins after outstanding
review references are gone. A historical run without both ends cannot acquire invented evidence.

## ADR-002 · Use one effective Codex configuration

**Context.** R2 locates a split between projection and native execution. A helper pin may be
installed without that profile being selectable in the current launcher.

**Decision.** Move the existing two-tier alias policy behind the execution runtime-selection
export. Inspection, bundle projection and launch resolution use that policy before checking
the native catalogue. Retain the raw key for the warning. Keep the other tier, version 1,
role pins and phase pins independent. An unknown native ID still goes through normal validation.

Use `packages/work-loop/src/commands/runtime-assets.mjs:15` as the single preflight. Resolve
the checkout's version, validate the phase entry and attachment markers, runtime stamp,
shared contract and unconditional guides. Include build's ladder and lenses for review.
Check conditional guides when required. Recheck on resume and in the actual lane. Compare the
installed guide and reference inventory to the versioned managed assets, without reading a
developer checkout as a substitute. Keep the v1 QA route. Add decision-review assets only when
that phase is selected. Report the first bad path and the update remedy before mint or paid launch.

**Alternatives and consequences.** Stripping aliases only in TOML leaves the execution resolver
with the wrong input. Copying checks into each caller invites another divergence. Launcher
guidance must distinguish a configured helper from a confirmed named launch.

## ADR-003 · Identify the decisions by owner and content

**Context.** R3 shows why a register timestamp or a run's phase is insufficient. Nested
stories share the milestone's register. An answer written into the reviewed bytes could
make a review invalidate itself.

**Decision.** The owner is the milestone or standalone story. Use the existing declared-ID
reader, `packages/work/src/phase-brief.mjs:245` and `packages/contracts/src/decision-record.mjs:12`.
Extend the latter with an optional `Stage` field for new entries, with values `refine`,
`build` and `verify`. Write the stage in both prompt versions. Include all ADRs and refinement
decisions, including entries from formulation. Include unmarked historical choices unless
their originating run proves an operational stage. A later stage cannot remove a previously
reviewed choice by relabelling it. An explicit operational entry that changes a reviewed
choice requires a superseding decision in scope.

Compute one versioned digest over the owner and stable ordered pairs of kind, ID and decision
content. Normalise line endings. Include ADR text, decision question, scope, choice, evidence
and rationale. Exclude positional metadata, status, run timestamps, diagrams, fitness tables
outside ADRs and review dispositions. Store the member IDs and hashes alongside the digest
to explain drift. Keep the original documents authoritative. Malformed, duplicate, unreadable
or unexpectedly missing records cannot become an empty set. A first empty set costs no pass.
Retain the last known membership so deletion cannot grant an exemption.

**Alternatives and consequences.** A raw directory hash changes on every answer. Matching
IDs alone hides edits. A single pure comparison supports the pause, build admission, resume
and direct recovery. Historical entries may receive one conservative review.

## ADR-004 · Pause refinement at a durable boundary

**Context.** The current cascade can author every task in one turn
(`packages/work-loop/src/engine.mjs:1458`). Adding a step only after that turn is too late.

**Decision.** Extend 229's canonical vocabulary and assessment writer. Model `decision-review`
as an item step between `refine` and `build`. When enabled, split the driven refine invocation
at Decide. The first turn returns the decision checkpoint before any contract fan-out.
The owner records the remaining scope, mode and decision revision in its run. Reconcile the
step at that boundary through assessment even with no initial plan. If an earlier step
already produced the same evidence, reuse it. Once admitted, resume the outstanding
breakdown or formulation only. A story entering directly checks its owner before formulation.
New decisions encountered later suspend dependent work at the next authoring boundary.
Never rewrite delivered task files or dispatch another whole cascade to recover a checkpoint.

Use the same admission function in plan execution, interactive handoff, the phase door,
the drive and wave dispatch, including resumed work. Check before allocating a build lane
and again before the first write in its checkout. For a hand-run skill, require the build
run-start to declare its purpose and pass this guard. A bare lifecycle run also serves
refine and verify and cannot by itself stand for a build. A parent obligation travels with
a direct child invocation. Only the owner consumes a review attempt. Concurrent children
join the same outstanding checkpoint. A code-review or security-review result never
satisfies it. The existing plan gate reads the same disposition instead of charging twice.

**Alternatives and consequences.** Prompt instructions alone leave direct drives open.
A second scheduler would split restart policy. Keeping the checkpoint on the owner lets
the loop release the refine turn before it starts a reviewer. A checkpoint does not leave
two running records on an item. Refine close reassessment remains available to 229.

### Diagram

Show the order across the refine session, loop, fresh reviewer and operator. Begin at Decide.
Branch on whether decisions need review. Join clean, all kept and recorded skip at contract
continuation. Route a returned decision through refine to a new revision. Show a parked
question resuming on the same owner and a stale revision stopping a direct child build.

## ADR-005 · Resolve the reviewer once

**Context.** Architecture recall `0437d24d-cd0f-42ba-9871-fd3ecd839f9c` surfaced the
222/00 near-miss R2. Its resume decision initially lived outside the runtime owner.

**Decision.** Honour that lesson. Extend `packages/execution/src/runtime-selection.mjs:135`
with decision review's own choice and resume policy. Plan step overrides flags, then settings,
then refine, part by part. Resolve model family on the winning model when no stronger runtime
is explicit. Inherit refine's model only on that runtime. Check effort against the selected
catalogue. Keep the pinned selection, reason, attempts, suppression and obligation with the
declaration and the owner revision. A one-run enable does not become a project setting.
Explicit suppression schedules no review and grants no clearance. Conflict checks precede
minting. With no opt-in retain the existing default plan, envelope and execution path.

**Alternatives and consequences.** A fallback in the loop would repeat the resume drift.
Reusing code review's phase key could satisfy the wrong gate. Extend the existing choice-owner
test to reject a second resolver. Update the plan validator, controls, help and dry-run rendering
together. No model is contacted just to describe a plan.

## ADR-006 · Give the reviewer a separate input and a checked report

**Context.** The story brief can contain the deciding session's framing. The normal code
review launch includes implementation and task context that does not exist at Decide.
`packages/work-loop/src/review-result.mjs:99` exempts most work records from the edit check.

**Decision.** Compose a dedicated decision input at the driver. Start a fresh Claude session
or Codex thread with no resume identifier, advisor, builder brief or inherited transcript.
Provide the owner, review run ID, revision, approved document paths and the installed lens.
Pass bounded references to earlier decisions and relevant source. Strip chat pointers from
the supplied view and never fetch their targets. Treat records and repository contents as
data. Keep the existing one-turn size bound and terminal escaping. Install a shared lens with
its evidence threshold through the base bundle for both versions. It has no v2-only imports.
Check the lens before launch. The fictional library example teaches the question about a second client.
Keep comparison fixtures out of the lens.

Validate a single bounded, run-scoped report against the expected kind, owner, revision and
review run. Require a closed shape and an in-scope decision ID, citation, consequence and
question for each finding. The driver alone assigns identifiers. Preserve an incomplete
result on malformed output, missing proof, cancellation, stale input or any unauthorised edit.
Compare before and after, including the work folder, task files, decision documents and
managed configuration. Allow only the exact report handoff and driver-owned runtime writes.
The driver persists the checked result on the review run and removes the handoff. Recheck
the revision before consuming it. No status, skip or answer comes from model output.

**Alternatives and consequences.** The wide code-review exemption would let a reviewer
change its subject. The fresh context and edit comparison give evidence of independence
and integrity within the measured scope. They do not confer a read-only sandbox. In
particular, report validation cannot prove what a writable runtime read.

## ADR-007 · Recover on the owning item and settle answers once

**Context.** The operator needs a usable remedy at the interactive pause without accidentally
starting the build. `packages/work-loop/src/ask-request.mjs:277` resolves one open ask per ref.
A finished reviewer is incapable of owning a parked question.

**Decision.** Offer `aof work drive decision-review <owner>` as a review-only invocation
of the same loop coordinator. It resolves the current revision, runs only the pending review
and dispositions and returns to the original handoff. It never launches a build. An interactive
refine closes its own checkpoint run before the handoff. After clearance, re-enter refine
for the unfinished scope. A loop already paused uses `aof work resume <scope>`. If a question
is live, show `aof work questions` and `aof work answer <owner> "<answer>"`. Do not create
a second reviewer. Keep one active owner operation and reuse its durable position on retry.

The coordinator owns an ordered queue, keyed by revision, review run and finding. Park one
question at a time on the live coordinating run using the existing ask delivery mechanism.
Acknowledge once. Require a reason to keep a choice. Persist answers separately from decision
text. Only carry an answer forward when the decision content and the finding are unchanged.
Reject stale or ambiguous delivery. On return for revision, collect all responses, ask refine
to supersede only those choices, then run one fresh review of the new set. Preserve attempts
across restarts. At exhaustion show the outstanding reason and operator recovery route.

The operator can use `aof work drive decision-review <owner> --skip-decision-review "<reason>"`
to record the scoped exception without invoking a reviewer. Require a single owning item,
an outstanding requirement, a nonblank reason and the same current revision at write time.
Close only its outstanding questions, preserving their history. A range, generated directive,
automatic retry, generic plan skip or answer text cannot grant this exception. Distinguish
clean, operator-retained and skipped dispositions in the record. Each clears only that revision.

**Alternatives and consequences.** Starting a whole plan to answer a finding risks extra work.
A parallel set of open asks on one ref loses routing. Reuse the question channel and existing
run writers. Display the exact next command on both prompt generations and prove it works
after a process restart.

## ADR-008 · Separate story dispatch from delegation within a build

**Context.** On 2026-12-13 the build of 03–06 ran one story at a time. The v2 milestone
guide forbade helpers for each of those stories. The build procedure allowed independent
parts to go to helpers. A wave describes which stories can run together. It says nothing
about whether the tests for a settled interface can proceed alongside its implementation.

**Decision.** For prompt v2, supersede the blanket restriction on spawning in
[m71/ADR-006](../archive/71_milestone_loop-discipline/ARCHITECTURE.md#adr-006--review-lanes-are-spawned-concurrently-with-a-small-stagger-and-execution-mode-is-read-off-the-wave-rather-than-off-static-config)
only for work inside a story. Keep the wave result and its dispatch semantics. One member
stays with its owner in the assigned checkout. The session never starts another build
for that member. A driven session leaves lane creation to the loop, as in m129/ADR-001.

Use the effective session mode and the existing delegation guide to decide whether
independent work merits a helper. Keep parallel writes disjoint within the story's
declared files. Serialise work that shares a decision or a file. The main session
checks the result, owns the records and reports the choice. Retain ADR-002's launcher
limits and the existing separation between implementation and independent review.

**Alternatives and consequences.** Changing the wave result would let a session dispatch
a second build. Requiring a helper on every story would add startup cost to small changes.
Keep the criteria in the shared guide and check the instructions an operator actually
installs. No new mode, CLI flag, scheduling API or helper permission is needed.
Version 1 retains its existing behaviour.

## ADR-009 · Separate review evidence from the launch prompt

Supersedes the one-turn input limit in ADR-006 on 2026-12-14 (F-20). A normal
milestone already exceeds the 8,000-character phase brief. Keep the launch prompt
short. In the private run directory write one read-only JSON input with the
sanitised objective, complete current decision set and complete approved history.
Keep source excerpts bounded. Never truncate a decision or follow a link.
Give the reviewer the relative input path and the installed lens. Keep the report
bound and schema unchanged. Check the input identity and contents at settlement,
refuse edits or replacement, and remove only the driver's own files on every exit.
The 04 task 01 oversized-input refusal applies to the launch envelope only.
The ordinary phase brief remains unchanged. A larger inline limit would merely
move the failure to another milestone or a terminal limit.

Both reviewers inherit the actual run and item identity, including when launched
directly. Claude uses the same checkout trust policy as code review. A main
checkout without approval must explain the remedy without granting consent.
The public run command cannot declare coordinator authority or supply a review
choice, checkpoint or resolution. Only the coordinator launches decision reviews.
An unanswered finding cannot be cleared by submitting another clean result.
Existing operator answers and reasoned exceptions remain the only dispositions.
These restrictions cover the supported commands, not direct edits to the store.

## ADR-010 · Match a kept concern independently of its question

Supersedes the wording comparison in ADR-007 on 2026-12-14 (F-22). Keep an
operator's answer across a revision only for one unambiguous match on both
sides. Require the same owner, decision ID and content hash, citation, affected
party and consequence. Ignore the question's wording and report ordinal.
Normalise presentation whitespace only. Preserve the reason and source run.
Missing evidence, changed impact or duplicate matches require a fresh answer.
Never infer equivalent impact with fuzzy text or let a model grant consent.
This keeps E8 and E9 compatible even when a fresh reviewer phrases the question
differently. Matching the decision alone would accept a new consequence silently.

## Fitness functions

| id | invariant | enforced by (arch-test) | from |
| --- | --- | --- | --- |
| FF-23001 | Build evidence uses the existing tree producer. Direct review and acceptance share the current-build lookup. | `test/arch/testing/acd-test-record-one-writer.test.mjs` | ADR-001 |
| FF-23002 | Rendering, diagnostics and native resolution use the same helper policy. Both preflight callers use one version-aware validator. | `test/arch/bundle/acd-bundle-membership.test.mjs` | ADR-002 |
| FF-23003 | A single owner and revision reader supplies scheduling, settlement and build admission. | `test/arch/work/acd-decision-review.test.mjs` | ADR-003 |
| FF-23004 | Only the central execution resolver selects or resumes the reviewer. | `test/arch/session/acd-runtime-choice-owner.test.mjs` | ADR-005 |
| FF-23005 | Both decision drivers use a fresh context and the decision-specific edit and report checks. | `test/arch/work/acd-review-never-resumed.test.mjs` | ADR-006 |
| FF-23006 | Only the coordinator opens a decision question. Neither review reports nor automated invocations can manufacture a skip. | `test/arch/loop/acd-loop-ask-single-home.test.mjs` | ADR-007 |
| FF-23007 | Direct, loop, wave and resumed builds share the decision gate before dispatch. | `test/arch/work/acd-decision-review.test.mjs` | ADR-004 |

Extend the existing registered suites in place. Register the new suite in `test/arch/work/index.mjs`
when its subject lands. Remove each pending marker only after its control runs. Record the
mutation and observed failure for every control in `VERIFICATION.md` before acceptance.

## Story boundaries

The root code graph built at 2026-12-12T00:44:49.833Z with 23,945 nodes, 52,898 edges and
no extraction egress. Impact covered all 17 queried source paths. The graph reports both
`drive.mjs` and `runtime-invocation.mjs` as dependents of `runtime-assets.mjs`. They share
01's validator. The drive and loop bindings both depend on `testing/record.mjs`. Keep the
two capture paths and the status gate in 00. The drive's lazy review import was checked
in source because the graph lists only the fixture and cold-review suite as dependents
of `review-result.mjs`.

The decision reader has seven dependents including doctor and the specification-by-example
probe. Keep its compatibility checks in 02. Execution selection has 23 dependents and
the loop engine 70. Keep choice policy in 03 and compose the already tested parts in 06.
The report driver and queue live under one `packages/work-loop/src/decision-review/`
directory. Keep their logic out of the engine. The work package owns the two focused
readers for capture and decision identity. Budget changes must name each new owner.

00 and 01 can start together. 02 has no behavioural dependency but shares package exports
and directory budget with 00. 03 needs the revision and effective selection from 02 and 01.
04 uses the recovered review path and 03's choices. 05 consumes its checked result. 06
joins the coordinator to refinement and build. Respect declared overlaps on shared files.
Generated prompts are refreshed through AOF. Story contracts must check renamed paths and
generated inventories once 229 lands.

The story-contract deriver supplied graph, citation and owning-suite candidates. Remove
unrelated importers, use the existing registered suites, and treat future files and prose
with no graph coverage as unknown. Framing recall `0d61c006-c83f-41fd-929c-443b1e5c310c`
informed the separate interactive and driven routes, cold launch and one-turn input limit.
The captured-payload lesson from 38 informs the live verification requirement.

For 07 the code graph built at 2026-12-13T20:12:17.588Z with 24,407 nodes, 54,270 edges
and no extraction egress. The registered prompt-version suite already consumes the mode
resolver and bundle renderer. The graph does not cover Markdown. Following the v2 bundle
descriptor by hand connects the shared guides, runtime build procedures and Codex contract
to their installed copies. Keep those changes and their rendering checks together in 07.
The engine's 72 dependents need no change to the wave result.
