@cli @work @validate
Feature: Preserve the case inventory with fewer process starts
  Rule: R1 · Reduce process launches without hiding missing tests
    @executable
    Scenario: E1 · Isolated work-stream comparisons
      Given a fixed set of work-stream cases and an intentionally broken comparison
      When I compare the old and new paths in different orders
      Then outputs and failures agree without sharing fixture state
      And I can measure launch savings while process-sensitive cases still exercise the CLI

    @executable
    Scenario: E2 · Native tests get their own results
      Given native workspace tests under a shared worker limit
      When a native test fails or its inventory entry is missing or duplicated
      Then the affected unit is identified and the run cannot pass
