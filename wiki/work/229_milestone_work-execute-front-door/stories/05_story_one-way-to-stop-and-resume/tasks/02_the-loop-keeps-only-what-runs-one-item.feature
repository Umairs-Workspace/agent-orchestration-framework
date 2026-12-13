@cli @work @work-stream @executable
Feature: The loop keeps only what runs one item
  In order that stopping and resuming have one spelling each
  aof work loop loses its lifecycle switches with no alias, and the supervisor relaunches through the lifecycle verbs (229/ADR-006 §3, §4)

  Rule: R3 · `aof work loop` keeps only what runs one item

    Scenario: E10 · a removed switch is an unknown flag
      When I run "aof work loop 229 --resume"
      Then it answers with the CLI's unknown-flag message for "--resume"
      And it exits 1

    Scenario Outline: every lifecycle switch is gone from the loop
      When I run "aof work loop 229 <flag>"
      Then it answers with the CLI's unknown-flag message for "<flag>"

      Examples:
        | flag             |
        | --stop           |
        | --reclaim        |
        | --hand-off       |
        | --hand-off-start |

    Scenario: the loop's help lists only the flags that run one item
      When I run "aof work loop --help"
      Then it lists none of "--stop", "--resume", "--reclaim", "--hand-off" or "--hand-off-start"
      And it still lists "--dry-run", "--supervised", "--autonomous", "--model" and "--no-code-review"

    Scenario: E11 · the supervisor relaunches a halted supervised start through resume
      Given a supervised start on 229 that halted, with a resume request written for it
      When the supervisor reads its declarations on its next poll
      Then the command it launches is "aof work resume 229"

    Scenario: the supervisor starts a requested scope through start
      Given a start request for 229, written by "aof work start 229 --hand-off"
      When the supervisor reads its declarations on its next poll
      Then the command it launches is "aof work start 229 --supervised"

    Scenario: a resume or start request written before this change is still honoured
      Given a resume request for 228 written by "aof work loop 228 --hand-off" before this change
      When the supervisor reads its declarations on its next poll
      Then the command it launches is "aof work resume 228"
