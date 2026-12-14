@cli @work @work-stream @executable @bug @finding-F-17
Feature: A public run cannot substitute a decision reviewer

  Scenario: A hand-written brief cannot choose a reviewer
    Given an owner has an outstanding finding
    When a caller supplies a direct or nested decision review brief to run-start
    Then no review is minted even if the caller claims coordinator authority
    And the pinned choice and attempt budget are unchanged

  Scenario: A later clean report cannot overrule unanswered findings
    Given an unanswered findings report for revision A
    When another run claims a clean result for A
    Then the finding still blocks a build until the operator settles it
