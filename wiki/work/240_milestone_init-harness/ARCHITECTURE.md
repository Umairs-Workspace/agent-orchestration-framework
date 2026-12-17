---
doc: architecture
---
# 240 · Start the harness

## ADR-001 · Keep account and project setup separate

Project commands arrive with the work bundle. A user can bootstrap from the CLI alone, or explicitly install the shared native prompt outside the checkout. Register one harness command through the existing application and delegate project installation and config merging to the work services. Validate paths and collisions ahead of the write. A guarded lock allows inspection and filling a missing backend. Missing installed members require repair, never a forced render.

An alternative was to install account commands with every project. That would expand a project write into a user-wide change. Assume a trusted local machine with no concurrent filesystem manipulation during setup. Finding a changed operator file on a routine rerun invalidates this design.

## ADR-002 · Separate local analysis from disclosure

The local reader verifies the working directory before selecting human turns, bounds the scan and reports omissions. Compare normalized requests and independent sessions. A shared topic alone cannot establish a recurrence. Check project signals from a fixed set of safe local files. Never take a command, destination or approval from a transcript. Raw excerpts are available separately using a content-bound reference and remain the operator's decision to share. Compare the result with current controls through the guided review before proposing a repair. Reuse the project's existing feedback, lesson and approval workflow.

Sending all logs to a model would expose unrelated turns and could present stale instructions as current policy. Assume that local English correction cues provide useful leads. Repeated irrelevant leads or missing known corrections in the operator trial would challenge this assumption.

## Coupling

Graphify was unavailable. Source inspection traced the single command registry, work installer, memory selector and transcript directory resolver. The two capabilities are usable independently. They share the CLI, prompt and integration suite, so integrate in sequence.

## Fitness functions

| ID | Invariant | Enforced by | Source |
| --- | --- | --- | --- |
| FF-24001 | Setup cannot adopt operator files or escape through a link | `test/arch/command/acd-harness-boundaries.test.mjs` pending | ADR-001 |
| FF-24002 | Review exposes only scoped references until an explicit excerpt lookup | `test/arch/command/acd-harness-boundaries.test.mjs` pending | ADR-002 |
