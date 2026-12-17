---
doc: architecture
---
# 240 · Start the harness

## ADR-001 · Keep setup inside the selected project

Project commands arrive with the work bundle. The CLI initializes the project without writing to user runtime directories. Register one harness command through the existing application and delegate project installation and config merging to the work services. Validate paths and collisions ahead of the write. A guarded lock allows inspection and filling a missing backend. Missing installed members require repair, never a forced render.

Assume a trusted local machine with no concurrent filesystem manipulation during setup. Finding a changed operator file on a routine rerun invalidates this design.

## ADR-002 · Separate local analysis from disclosure

The local reader verifies the working directory before selecting human turns, bounds the scan and reports omissions. The native command indexes eligible turns without a keyword filter. Use session references and chronology to compare evidence across independent sessions. A shared topic alone cannot establish a recurrence. Check project signals from a fixed set of safe local files. Never take a command, destination or approval from a transcript. Raw excerpts are available separately using a content-bound reference and remain the operator's decision to share. Compare the result with current controls with the operator before proposing a repair. Reuse the project's existing feedback, lesson and approval workflow.

Sending all logs to a model would expose unrelated turns and could present stale instructions as current policy. The separate local summary uses English cues. Repeated irrelevant leads or missing known corrections in the operator trial would challenge this assumption.

## ADR-003 · Build from the installed AOF command

Ship one procedure in the work bundle, shared with the native Codex skill. Leave the init command unchanged. A read-only inventory uses the existing work item reader, lesson vocabulary, fitness declarations and validated guardrail journals. It returns counts and bounded examples. A project lock alone never triggers the existing-harness warning. Unreadable protection records restrict the choices to Review and Cancel.

History indexing is a separate read. Each opaque session reference binds the project, runtime, local source and selected excerpts. Surface only references until the operator explicitly selects a sample. Review stops before proposal writes. Extend uses the original workflows and approval boundaries for every proposed intervention. The command cannot guarantee model judgement or enforce a host permission boundary.

## Coupling

Graphify was unavailable. Source inspection traced the single command registry, work installer, memory selector and transcript directory resolver. The two capabilities are usable independently. They share the CLI and integration suite, so integrate in sequence.

## Fitness functions

| ID | Invariant | Enforced by | Source |
| --- | --- | --- | --- |
| FF-24001 | Setup cannot adopt operator files or escape through a link | `test/arch/command/acd-harness-boundaries.test.mjs` | ADR-001 |
| FF-24002 | Review exposes only scoped references until an explicit excerpt lookup | `test/arch/command/acd-harness-boundaries.test.mjs` | ADR-002 |
