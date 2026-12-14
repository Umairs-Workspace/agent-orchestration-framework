@cli @work @work-stream @executable @bug @finding-F-22
Feature: Remember an operator's reason across a reworded question

  Scenario: The reviewer asks the same question differently
    Given the operator kept the first finding and returned a different decision
    When the revised review changes only the first question wording and ordinal
    Then the earlier reason remains attached to the same concern without another question
    And the new report and earlier answer remain distinct

  Scenario Outline: Uncertain or changed evidence requires an answer
    Given a retained concern from an earlier revision
    When the new review has <difference>
    Then no earlier answer authorises the new finding

    Examples:
      | difference                       |
      | different decision content       |
      | a different citation             |
      | a different affected party       |
      | a different consequence          |
      | multiple matching findings       |
      | multiple matching prior findings |
