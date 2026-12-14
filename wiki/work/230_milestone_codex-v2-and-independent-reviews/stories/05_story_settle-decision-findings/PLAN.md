# 05 · The operator can keep or return each decision and recover after a stop

## Mechanism

Use the coordinator from ADR-007 for both direct recovery and resumption. Resolve the
owner and current membership through the shared decision reader. Reuse the recorded
reviewer and the step's remaining attempts. Serialise competing requests on that owner.
An interruption after launch must leave a recoverable attempt even without a report.

The question channel routes to the latest question on a ref. Keep the queue on the
owner and publish only its head after the reviewer exits. Give each displayed answer
enough context to distinguish a replay from an answer to the next finding. Check that
identity and the current revision at settlement. Save the answer before acknowledging
delivery so replay can finish acknowledgement without advancing twice.

Keep the checked report and dispositions separate. Match a prior answer on unchanged
decision content and finding evidence across passes. Apply ADR-010 before carrying
a reason forward. Ignore a reworded question and reject ambiguous matches. Hand returned choices to refine
together after collecting the last response. Recheck the target before recording an
operator skip. Extend FF-23006 over question creation and skip authority.

## Verification step

Exercise the printed commands from separate processes against a disposable owner with
a scripted reviewer. Race two callers, interrupt delivery on both sides of the answer
write and compare the original report, queue, launch count and remaining attempts.
Check the return handoff, unchanged and changed findings, and the absence of a build.
Run the registration, run-store and question controls alongside the coordinator cases.

## Out of scope

The reviewer's input and report validation belong to 04. Story 06 connects these
outcomes to the refinement and build entry points and exercises a live cascade.
