@cli @work @validate @executable @bug @finding-F-36
Feature: Match the replacement as well as its target

  Scenario: Match the replacement as well as its target
    Given an operational replacement and a matching superseding refinement
    When the owner revision is checked
    Then changing only the operational replacement leaves review outstanding

  Scenario: A changed Settles reference must remain visible
    Given a reviewed replacement names D2 in both Settles and Decision
    When the operational entry changes only Settles to D1
    Then the old review cannot clear the conflicting replacement
