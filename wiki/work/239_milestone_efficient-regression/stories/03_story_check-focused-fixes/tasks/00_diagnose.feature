@cli @work @validate
Feature: Check the correction without an exploratory full run
  Rule: R1 · Diagnose the cause and retry only affected checks
    @executable
    Scenario: E1 · Missing board build
      Given 38 passing suites and a two-suite CLI run missing its UI build
      When I inspect the failure and correct the prerequisite
      Then I see the failed case, the missing build and a retry limited to the CLI pair

    @executable
    Scenario: E2 · Separate diagnosis from coverage
      Given a changed shared fixture and an earlier failed case
      When I check the fix
      Then the retry includes affected consumers
      And startup delays, service failures and unattributed results call for specific probes without a full trial
