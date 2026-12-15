@cli @work @work-stream @bug @finding-F-48
Feature: A halt shows a parked decision finding once, with its answer commands
  In order that the operator can read a parked finding and answer it at once
  the loop must print the finding once, in labelled lines, beside the commands that answer it (D5)

  Background:
    Given `aof work start 406` reaches review r1, which reports F1 on D3, and halts with F1 parked

  Rule: R4 · A parked finding is shown once, with its answer commands

    @executable
    Scenario: E13 · the halt prints the finding once, labelled, with its answer commands
      Then the loop's output contains F1's question exactly once
      And the finding, decision, citation, affected party, consequence and question each print on their own labelled line
      And `aof work answer 406 "<token> keep <reason>"`, `aof work answer 406 "<token> return"` and `aof work questions` follow them
      And the halt line names `decision-review-missing` and `aof work resume 406` and does not repeat the question

    @executable
    Scenario Outline: Every reader shows the same labelled question
      When the operator reads F1 through <reader>
      Then it shows the labelled lines and both answer commands for F1's token

      Examples:
        | reader                                |
        | aof work questions                    |
        | aof work drive decision-review 406    |
