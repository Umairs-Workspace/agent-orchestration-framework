@cli @work @work-stream
Feature: Resume a declaration without changing the reviewer

  Rule: R4 · Resume preserves the recorded choice and outstanding work for that revision
    @executable
    Scenario: E10 · Changing the project cannot replace the pinned reviewer or reset its budget
      Given 7 recorded Claude sonnet at high effort for revision A because of its required step
      And it used 1 of 3 attempts before stopping
      When I switch the project reviewer to Codex and resume 7
      Then the choice remains Claude sonnet at high effort for 7 at A
      And the reason remains the required step with 2 attempts left

    @executable
    Scenario: E11 · A new start sees the unresolved obligation left by a suppressed run
      Given 8 stopped with automatic review of D1 suppressed by --no-decision-review
      When I resume after removing the project review setting
      Then review remains suppressed and outstanding without spending an attempt
      And a separate start of 8 still reports the review owed for that revision
      And the earlier suppression applies only to its original run

    @executable
    Scenario: E12 · A historical declaration still resumes
      Given the recorded phases predate decision review and no review is owed
      When I resume the declaration
      Then the same phases and models resume with no decision reviewer

    @executable
    Scenario Outline: Re-entry cannot silently replace a recorded choice
      Given 7's active review requirement records Claude opus at high for revision A
      When the recorded declaration is resolved for re-entry with <change>
      Then I see <result> and the stored choice, revision and attempt count stay intact

      Examples:
        | change                             | result                    |
        | new plan preference for sonnet     | original reviewer         |
        | --model decision-review=opus:high  | original reviewer         |
        | --model decision-review=sonnet     | execution-resume-conflict |
        | --thinking decision-review=medium  | execution-resume-conflict |
        | runtime decision-review=codex      | execution-resume-conflict |
        | --no-decision-review               | execution-resume-conflict |
