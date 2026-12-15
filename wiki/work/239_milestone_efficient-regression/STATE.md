---
doc: state
---
# 239 · Verify changes without repeating unnecessary tests — State

## Progress

Framed on 2026-12-15. The [imported baseline](SPEC.md#imported-implementation)
is already implemented. Future stories start at intake. No new implementation
or acceptance is claimed here.

## Notes & decisions

- Keep the existing plan and sign-off locations for both delivery methods.
  Keep the project guide at `work.test.instructions`.
- Distinguish permission to use a targeted plan from automatic selection.
  A full run is still required when coverage cannot be justified.
- Use two incidents as fixtures. In AOF, 236 timed out with no complete report
  after two hours. In ai-workforce-platform, milestone 14 saw repeated launch
  requests after expensive trials, despite a narrow fix being checkable in
  three minutes. Reproduce the decisions with small fixtures, without requiring
  the other checkout or repeated live launches.
- At refinement agree the reference hardware, workload and comparison data.
  Keep the selector under independent comparison when it changes its own tests.

## Verification

Historical evidence belongs to its original revision. At `f03ba35e`, 236 passed
768 cases and all four controls, with one warning about runner registration.
The default change in `6fa70c37` passed 287 focused cases and 12 native checks.
Neither result signs off this milestone.

- [ ] Demonstrate a narrow fix, an affected shared fixture and an unknown consumer in both modes.
- [ ] Interrupt a run, recover the missing work and show the operator’s decline survives a runtime switch.
- [ ] Compare coverage and elapsed time against the same inventory, including failures and interruptions.

## Refinement

Security applies because the gate consumes external results and approval records.
Compliance does not apply. No additional personal or regulated data is required.
Graphify was unavailable (graphify-missing). Source inspection identified the
shared importer scan, ledger writer, command boundary and sharded report reader.
The debt lookup returned no matches for the gate, test command or sharded runner.
Decision review and the configured advisor are off. Memory recall used the lexical
fallback and surfaced the existing resume and single-selector contracts.
ADR-003 diagram not drawn: diagram-generator-missing. The brief is in ARCHITECTURE.md.
