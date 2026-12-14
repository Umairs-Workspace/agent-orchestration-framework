@cli @work @work-stream @executable @bug @finding-F-24
Feature: Exclude private context from earlier decisions

  Scenario: The decision handoff includes a historical register
    Given a prior decision with evidence and a session identifier in its Taken field
    When either runtime receives the approved history
    Then the decision survives without the identifier or chat link
