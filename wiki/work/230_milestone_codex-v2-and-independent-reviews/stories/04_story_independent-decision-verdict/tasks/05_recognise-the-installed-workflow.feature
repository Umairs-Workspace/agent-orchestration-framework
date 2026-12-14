@cli @assets @distribution @executable @bug @finding-F-02
Feature: Recognise a managed decision review workflow

  Scenario: Install and update the Claude decision review workflow
    Given a Claude project without an installed decision review workflow
    When I install the workflow and then repeat the update
    Then the installed workflow carries exactly one recognised marker for its file type
    And managed detection recognises the workflow and ignores an unmarked user file
    And the repeated update leaves the installed content unchanged
