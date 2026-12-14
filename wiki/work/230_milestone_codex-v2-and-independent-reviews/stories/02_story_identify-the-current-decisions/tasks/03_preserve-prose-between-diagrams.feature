@cli @work @validate @executable @bug @finding-F-35
Feature: Preserve text between diagrams

  Scenario: Preserve text between diagrams
    Given two diagram fences with different indentation
    When the owner revision is checked
    Then a change to the paragraph between them changes the revision

  Scenario: A commented diagram marker has no structural effect
    Given an ADR with a commented diagram opener between two real diagrams
    When visible decision prose after the comment changes
    Then the revision changes

  Scenario Outline: Diagram text cannot hide visible prose
    Given an ADR with <shape>
    When visible decision prose after it changes
    Then the revision changes

    Examples:
      | shape                                                         |
      | a comment opener inside a diagram and an arrow in a later one |
      | a diagram fence that never closes                             |
