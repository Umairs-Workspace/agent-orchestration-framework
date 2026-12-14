@cli @work @validate @executable @bug @finding-F-36
Feature: Match the replacement as well as its target

  Scenario: Match the replacement as well as its target
    Given an operational replacement and a matching superseding refinement
    When the owner revision is checked
    Then changing only the operational replacement leaves review outstanding
