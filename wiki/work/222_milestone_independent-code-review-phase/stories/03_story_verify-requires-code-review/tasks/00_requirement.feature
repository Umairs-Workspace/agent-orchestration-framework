@cli @work @work-stream
Feature: Refuse acceptance of a story owed a code review

  Rule: R1 · Refuse acceptance of a story owed a code review

    @executable
    Scenario: E1 · Settings require code review
      Given settings carry `work.agents.codeReview` and story 05 has a green build with no code review
      When the operator runs `aof:verify 05`
      Then verify stops on `code-review-missing`, names the story and the remedy, and the story stays `in-review`

    @executable
    Scenario: E2 · The building loop run required code review
      Given code review is off in settings, and the loop run that built story 05 had `--model code-review=opus:high`
      When the operator runs `aof:verify 05` with no clean pass recorded
      Then verify stops on `code-review-missing`

    @executable
    Scenario: E3 · A clean code review admits the story
      Given settings carry `work.agents.codeReview` and story 05 has a clean code review for its current change
      When the operator runs `aof:verify 05`
      Then acceptance proceeds as it does today

    @executable
    Scenario: E4 · A stale clean pass does not admit a changed story
      Given story 05 had a clean code review, then a later build changed it
      When the operator moves it to `done` by hand with `aof work status 05 done`
      Then the status verb refuses with `code-review-missing`, because the clean pass was for an earlier change

    @executable
    Scenario: E9 · A run with code review off does not exempt its stories from settings
      Given settings carry `work.agents.codeReview`, and the operator ran the loop that built story 05 with `--no-code-review`
      When the operator runs `aof:verify 05`
      Then verify stops on `code-review-missing`, because settings still require a code review

    @executable
    Scenario: E10 · A clean aof:review of an operator-built story counts as its code review
      Given settings carry `work.agents.codeReview`, and the operator built story 05 with `aof:teach`
      And a clean `aof:review 05` has run on its current change
      When the operator runs `aof:verify 05`
      Then acceptance proceeds as it does today

    @executable
    Scenario Outline: Only a requirement makes a story owe a code review
      Given <requirement>
      When story 05 is moved to `done`
      Then the door <answer>

      Examples:
        | requirement | answer |
        | no codeReview block and a building run with code review off | admits it as today |
        | no codeReview block and an operator-built story | admits it as today |
        | a codeReview block and a story with only a Blocker-bearing code review | refuses with `code-review-missing` |
        | a codeReview block and an operator-built story whose clean `aof:review` predates its latest change | refuses with `code-review-missing` |
        | a codeReview block and an operator-built story whose `aof:review` reported a Blocker | refuses with `code-review-missing` |
        | a codeReview block on a milestone whose stories are all done | admits the milestone with no code-review check of its own |
