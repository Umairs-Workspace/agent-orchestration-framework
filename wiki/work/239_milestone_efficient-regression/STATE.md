---
doc: state
---
# 239 · Verify changes without repeating unnecessary tests — State

## Progress

The [imported baseline](SPEC.md#imported-implementation) stays in history.
Refinement completed on 15 December. Build run 20261215T235247756Z-0001
started with three isolated lanes. AOF advanced 00, 01 and 06 to review.
The next wave covers replay, diagnosis and runner overhead (02, 03, 07).
Overlapping writes to the test and regression commands serialize 04, 05 and 08.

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

## Feedback (for retro)

- The single-selector control caught a dynamic Markdown fence expression in
  the imported parser. Story 01 switched to fixed expressions and retained
  the red probe. Include this control when changing any testing parser.
- The source-local loop test failed on the baseline too. Milestone 237 D4
  added a durable declaration before the first act. In 00 the b02 and b04
  assertions now require one completed start, no provider call on a UAT halt
  and the same loop ID on the single successful verification. The JSON probe
  remains inert. Rechecking that suite alone passed 32 cases.
- A dry run against the adjacent ai-workforce-platform checkout identified
  single-file reporting and its local full-run instruction. No remap or
  downstream write was needed.
- The compatibility check caught an ambiguous configuration literal in the
  upgrade advice. Story 03 clarified the message. Its assembly check also
  reproduced a missing UI build in the clean lane. The dry run identified
  the failed case and the missing file. Building it and checking only the
  assembly suite gave eight passes on the unchanged tree.
- Directory and package controls identified unregistered modules and stale
  source digests. Compare expressions before refreshing fingerprints. All
  nine original expressions matched, including the loop benchmark launch
  whose source digest had changed in 237.
- A golden-harness fixture that requested two temporary lane modules pulled
  in all production lanes. After stopping that replay, the fixture now
  explicitly selects only those modules and checks the two output folders.
  The three related suites then passed 65 cases.
