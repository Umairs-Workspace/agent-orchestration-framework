@cli @work @validate @executable @bug @finding-F-35
Feature: Preserve text between diagrams

  Scenario: Preserve text between diagrams
    Given two diagram fences with different indentation
    When the owner revision is checked
    Then a change to the paragraph between them changes the revision
