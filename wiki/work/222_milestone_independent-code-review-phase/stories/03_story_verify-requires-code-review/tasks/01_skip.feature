@cli @work @work-stream
Feature: Skip code review for one story with a recorded reason

  Rule: R2 · Skip code review for one story with a recorded reason

    @executable
    Scenario: E5 · Skip with a reason
      Given story 05 owes a code review
      When the operator runs `aof:verify 05 --skip-code-review "reviewed by hand in PR #41"`
      Then the story is accepted and its record carries the reason

    @executable
    Scenario: E6 · A skip needs a reason
      Given story 05 owes a code review
      When the operator passes `--skip-code-review` with no reason
      Then the status verb refuses and nothing is accepted

    @executable
    Scenario: E7 · A milestone ref cannot skip code review
      Given milestone 222 has stories owed a code review
      When the operator runs `aof:verify 222 --skip-code-review "<reason>"`
      Then verify refuses the flag on a milestone ref, names the stories that owe a code review, and accepts nothing

    @executable
    Scenario: E8 · An autonomous verify never skips code review itself
      Given an autonomous verify reaches story 05, which owes a code review
      When it settles the story
      Then it sets the story aside, never passes the skip itself, and reports the story with the exact skip command at the end

    @executable
    Scenario Outline: A skip carries a real reason or is refused
      Given story 05 owes a code review
      When the operator passes `--skip-code-review <reason>`
      Then the status verb <answer>

      Examples:
        | reason | answer |
        | "reviewed by hand in PR #41" | accepts the story and records that reason |
        | "   " | refuses as a skip with no reason, and nothing is accepted |
        | "" | refuses as a skip with no reason, and nothing is accepted |
