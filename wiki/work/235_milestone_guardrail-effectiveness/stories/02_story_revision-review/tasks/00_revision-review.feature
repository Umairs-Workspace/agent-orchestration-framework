@cli @work @validate
Feature: Compare, narrow and retire a guardrail
  Rule: R1 · Compare, narrow and retire a guardrail
    @executable
    Scenario: E1 · Compare like evidence across revisions
      Given results for more than one revision
      When I compare the revisions
      Then I can distinguish matched cases from changed benchmarks and inspect earlier results alongside the original lesson

    @executable
    Scenario: E2 · Narrow a rule deliberately
      Given an approved rule that obstructs legitimate work
      When I review a replacement and approve its exact revision
      Then the old approval stays active until my decision and the new scope is visible through the existing delivery path

    @executable
    Scenario: E3 · Retire and recover
      Given two approved versions
      When I retire the active rule and restore a previous one
      Then the decision trail, lesson and earlier evidence survive and a stale or automated request cannot change approval

    @manual
    Scenario: E4 · Demonstrate the complete loop
      Given a removed runtime rule, a bypassed registration, a client-owned adapter and a corrected decision
      When I diagnose and replay the cases
      Then I can tell whether a fresh session changed course and see any inconclusive result
