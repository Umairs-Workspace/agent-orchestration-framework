@cli @adapter @work-stream @executable @bug @finding-F-13
Feature: Read the decision owner through the shared record mapping

  Scenario: Review a milestone and a standalone story
    Given a milestone and an unrelated standalone story with separate objectives
    When the reviewer reads each approved decision input
    Then each review contains the correct owner objective and no unrelated brief
    And the single record mapping check passes
