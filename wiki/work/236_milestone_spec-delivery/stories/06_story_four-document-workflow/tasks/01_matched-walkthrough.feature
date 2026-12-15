@cli @work @round-trip
Feature: Measure the effort of a verified change

  Rule: R2 · Compare effort without hiding failures
    @manual
    Scenario: E4 · Exercise the same ordering error with both methods
      Given disposable projects from the same revision with the same filtered CSV request
      And a descending table exposes the same wrong-order defect in both
      When I exercise spec and acceptance-criteria delivery on Claude Code and Codex
      Then each run holds acceptance until the ordering error is corrected and rechecked
      And I can inspect the material decision and recall the correction in a fresh session
      And the comparison records model, effort, sessions, tokens, elapsed time, interruptions, rework and missed defects
      And it reports mandatory gate time separately and identifies any unmatched conditions

    @manual
    Scenario: E5 · Missing measurements remain explicit
      Given one walkthrough has no attributable token measurement
      When I prepare the comparison from the run records
      Then the missing value and its cause are visible beside the measured values
      And the comparison makes no claim of token savings from that pair
