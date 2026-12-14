@cli @work @work-stream @executable @bug @finding-F-25
Feature: Protect ignored work records and local settings

  Scenario Outline: Review edits an ignored file outside the owner
    Given an otherwise valid clean review
    When a reviewer changes <file>
    Then the result is incomplete

    Examples:
      | file                            |
      | an ignored sibling run          |
      | a sibling heartbeat batch       |
      | the local configuration override |
      | the permissions of the local configuration override |
