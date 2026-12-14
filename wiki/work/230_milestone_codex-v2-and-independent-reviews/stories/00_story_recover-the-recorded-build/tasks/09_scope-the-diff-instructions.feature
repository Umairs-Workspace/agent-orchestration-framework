@cli @work @work-stream @executable @bug @finding-F-33
Feature: Limit large diff instructions to the captured paths

  Scenario: The diff is too long for the review handoff
    Given a sealed change with a large diff and unrelated bookkeeping
    When the reviewer follows the supplied Git instructions
    Then only the listed literal paths are returned

  Scenario: A replacement file has the path of an excluded directory
    Given a story replaces a sibling run directory with a file
    When the review resolves the sealed paths in both trees
    Then the path expansion cannot expose the sibling records

  Scenario: A filename has a terminal control character
    Given a large sealed diff with a control character in the filename
    When the review handoff supplies the literal argument array
    Then the terminal input contains no raw control and the decoded filename stays exact
