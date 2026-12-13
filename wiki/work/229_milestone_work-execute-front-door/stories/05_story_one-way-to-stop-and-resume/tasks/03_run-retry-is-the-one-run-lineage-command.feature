@cli @work @work-stream @executable
Feature: run-retry is the one run-lineage command
  In order that "resume" means the work and "run-retry" means a run record
  today's aof work resume folds into aof work run-retry: the sweep with no ref, the lineage with one, and every caller follows (229/ADR-006, SPEC scope)

  Rule: R4 · `aof work run-retry` is the one command that re-creates a run lineage

    Scenario: E12 · run-retry with no ref is the sweep
      Given two items with failed runs, one ready to retry and one parked until a session reset
      When I run "aof work run-retry"
      Then it lists both, with whether each is ready, and the ready one's "aof work run-retry <ref>" line
      And it mints no run

    Scenario: E13 · run-retry with a ref re-creates the lineage
      Given item 19 whose last run failed and is retryable
      When I run "aof work run-retry 19"
      Then a new run is minted in 19's lineage, with "retryOf" naming the failed run

    Scenario Outline: run-retry keeps the flags the two faces carried
      Given item 19 whose last run is <state>
      When I run "aof work run-retry 19 <flags>"
      Then <outcome>

      Examples:
        | state                                         | flags              | outcome                                    |
        | parked on a session limit until a later reset | --force            | a new run is minted before the reset       |
        | failed on its third attempt                   | --max-attempts 4   | a new run is minted as attempt 4           |
        | failed on its third attempt                   |                    | it refuses, naming the attempt ceiling     |

    Scenario: E14 · the hand-off text names the new spellings
      Given a loop parked on an unanswered ask for 229
      When I run "aof work questions"
      Then the line that resumes the loop reads "aof work resume 229"
      And no line reads "aof work loop 229 --resume"

    Scenario Outline: the prompts' re-entry step uses run-retry
      When I read the rendered <command> for <runtime>
      Then its re-entry step runs "aof work run-retry" to list retryable runs, and "aof work run-retry <ref>" to re-enter one
      And it never names "aof work resume <ref>" for a run lineage

      Examples:
        | command                         | runtime |
        | build phase's command           | claude  |
        | build phase's command           | codex   |
        | repair command                  | claude  |
        | manual command                  | claude  |
        | teach command                   | claude  |
