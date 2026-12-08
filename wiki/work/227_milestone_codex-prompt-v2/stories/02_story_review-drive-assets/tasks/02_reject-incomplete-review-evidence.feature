@cli @work @validate @executable
Feature: Incomplete v2 review evidence leaves the build without a verdict

  Rule: R3 · An incomplete review cannot clear the build
    Scenario: E6 · A clean report for yesterday’s change cannot clear today’s change
      Given a v2 reviewer was given change "a..c" for story "03/01"
      When it returns a well-formed clean report for "a..b" with all other identities matching
      Then the review is incomplete with reason "result-stale" and carries no clean verdict

    Scenario: E7 · A reviewer that edits production cannot clear its own result
      Given a v2 reviewer writes a matching clean report
      When the before-and-after comparison finds it also changed "src/app.mjs"
      Then the review is incomplete with reason "review-modified-tree"
      And the recorded failure identifies the edited path

    Scenario Outline: Settlement checks the report as well as session completion
      Given an otherwise successful v2 review with no out-of-scope edits
      When the returned report has <defect>
      Then the recorded result is incomplete with reason <reason> and no clean verdict

      Examples:
        | defect                        | reason           |
        | no report file                | result-missing   |
        | a different story ref         | result-mismatch  |
        | a different build run ID      | result-mismatch  |
        | a different review run ID     | result-mismatch  |
