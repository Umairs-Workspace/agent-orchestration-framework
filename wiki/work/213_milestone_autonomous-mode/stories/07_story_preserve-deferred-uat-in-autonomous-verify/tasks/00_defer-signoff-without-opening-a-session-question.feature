@bug @finding-F-01 @executable @cli @work @work-stream
Feature: A deferred human sign-off keeps its UAT stop

  Scenario: The only remaining work is formal sign-off
    Given an autonomous loop whose independent story has been accepted
    And the remaining story has passed its executable and agent-run checks
    And its only pending scenario is a human UAT sign-off
    When the driven verify session reports the pending sign-off and ends
    Then the story remains in-review and the milestone remains open
    And the loop reports one uat-gate stop naming the story and its UAT count
    And the run has no open session question and the report offers no work answer command

  Scenario: A separate blocking question still needs an answer
    Given the same pending UAT and a sibling with a genuine unanswered policy question
    When the autonomous loop exhausts its available work
    Then its one session-needs-input stop names the question and the pending sign-off
    And answering the policy question re-enters that sibling on its original run
