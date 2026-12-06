@cli @work @work-stream
Feature: Resume the review selection that belongs to the loop

  Rule: R2 · Resume the review selection that belongs to the loop

    @executable
    Scenario: E4 · Resume a new mixed plan after config edits
      Given a recorded loop builds on Codex and reviews on Claude
      When the project changes its review model before resume
      Then the resumed review uses the original Claude choice

    @executable
    Scenario: E5 · Read historical three-phase records
      Given a historical declaration pins continue to Sol at medium and contains no review entry
      When an operator resumes after configuring a different review model
      Then the resolved review inherits the recorded Sol and medium and the historical record stays readable

    @executable
    Scenario Outline: Refuse contradictory resume input
      Given the run pins one review plan
      When an explicit override conflicts with the recorded <part>
      Then the loop reports a resume conflict before launching

      Examples:
        | part |
        | review model |
        | review effort |
        | review runtime |
