@cli @work @validate @executable @bug @finding-F-37
Feature: Recognise formatted replacement targets

  Scenario: Recognise formatted replacement targets
    Given an operational replacement naming a bold or inline-code decision ID
    When the owner revision is checked
    Then the replacement requires a corresponding refinement
