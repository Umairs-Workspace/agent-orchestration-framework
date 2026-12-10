@cli @work @work-stream @executable
Feature: In the loop, a ratchet refusal is a red build
  In order that an unattended build cannot pass review on a smaller contract (228/ADR-001 §4)
  the loop must treat a refused move to in-review as a build that did not reach review

  Background:
    Given a loop over story 9/01 whose build deleted one executable scenario
    And the shrink is not discharged

  Rule: R4 · In the loop, a ratchet refusal is a red build, halted only at the existing no-progress bound
    Scenario: E17 · A clean code review whose move is refused goes back to the build
      Given loop code review is on
      And the code review pass is clean
      When the loop moves the story to in-review
      Then the move is refused with code "ratchet-contract-shrank"
      And the story stays in-progress
      And the loop's next act on 9/01 is a build fix round naming that code

    Scenario: E18 · A shrink that stays past the bound halts as no progress
      Given "work.loop.buildNoProgressRounds" is 2
      And two build rounds leave the shrink in place
      When the loop decides its next act on 9/01
      Then the loop halts with stop "no-progress", as it does for any build that cannot go green

    Scenario Outline: The build round that follows a refusal
      Given loop code review is <review>
      And the next build round <repair>
      When the loop runs that round
      Then the story <result>

      Examples:
        | review | repair                                              | result                      |
        | off    | restores the deleted scenario                       | moves to in-review          |
        | on     | restores the deleted scenario                       | moves to in-review          |
        | on     | leaves the deletion in place                        | stays in-progress           |
