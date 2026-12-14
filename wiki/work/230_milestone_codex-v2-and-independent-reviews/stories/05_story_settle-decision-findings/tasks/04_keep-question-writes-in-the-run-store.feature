@cli @work @work-stream @executable @bug @finding-F-11
Feature: Keep question writes in the run store

  Scenario: Route the question service without introducing another writer
    Given an operator question is due during decision review
    When the drive command delivers it through the question service
    Then the run store records the question exactly once
    And the ownership check still rejects a second writer outside the run store
