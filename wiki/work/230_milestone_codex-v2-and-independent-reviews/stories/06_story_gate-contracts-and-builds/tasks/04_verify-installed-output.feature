@cli @assets @distribution @executable @bug
Feature: Verify the installed review assets against their owners

  @finding-F-03
  Scenario: Initialisation and update have reviewed output
    Given the supported project and work installation fixtures
    When I compare project init, work init and work update against their reviewed trees
    Then every intended decision workflow and checkpoint change is accounted for
    And repeating the update preserves operator settings and user edits
    And the existing independent code review handoff remains installed

  @finding-F-04
  Scenario: Attribute a generated workflow only to its source
    Given a bundle containing decision review workflows and unrelated commands
    When I check the tracked outputs of manual, review and teach separately
    Then no declaration is demanded for an unrelated decision review workflow
    But omitting an actual tracked sibling still fails the declaration check
