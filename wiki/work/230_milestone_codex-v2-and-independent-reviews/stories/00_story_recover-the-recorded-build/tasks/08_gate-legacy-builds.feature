@cli @work @work-stream @executable @bug @finding-F-32
Feature: Check decision admission for the legacy build name

  Scenario: An older client starts a build
    Given a decision review is outstanding
    When a direct or nested brief marks the phase as continue
    Then run-start refuses before minting a build
