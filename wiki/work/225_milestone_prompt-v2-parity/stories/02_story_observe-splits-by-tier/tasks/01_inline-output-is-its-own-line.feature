@cli @work @executable
Feature: The session's own output is reported as inline, unsplit
  In order that a solo run's report says what the session spent instead of saying nothing
  the main-thread output of each session the item's runs record is counted inside those runs' time,
  reported as inline, and never added to build or governance

  Rule: R3 · The session's own output is reported as inline, unsplit, and never added to build or governance

    Scenario: E5 · a solo refine with no agents still reports what the session wrote
      Given a run on the item whose session's main thread writes 24,000 output tokens inside the run's start and end
      And no agent run is attributed to the item
      When the item is observed
      Then inline is 24,000 output tokens, 100% of all output
      And the report states no build or governance percentage

    Scenario: E6 · one session holding two stories' runs is counted once in the milestone's report
      Given one session holds a run on story 1 of a milestone and a run on its story 2, both open from 10:00 to 10:30
      And the session's main thread writes 9,000 output tokens between 10:00 and 10:30
      When the milestone is observed
      Then inline is 9,000 output tokens, not 18,000
      And when story 1 is observed its inline is 9,000 output tokens
      And when story 2 is observed its inline is 9,000 output tokens

    Scenario: E7 · a run whose record names no session is not measured, not zero
      Given a run on the item whose record has no session id
      When the item is observed
      Then the report says the inline output of 1 run is not measured
      And the JSON tokenSplit's inlineUnmeasuredRuns is 1
      And inline is not reported as 0 for that run

    Scenario: Inline output sits beside the split and never changes its percentages
      Given a run on the item whose session's main thread writes 1,000 output tokens
      And agent runs attributed to the item: aof-developer writing 3,000 output tokens and aof-qa 1,000
      When the item is observed
      Then build is 75% and governance is 25% of build plus governance
      And inline is 1,000 output tokens, 20% of all 5,000

    Scenario Outline: Only the session's own messages inside a run's time are inline
      Given a run on the item that started at 10:00 and <ended>
      And the session's main thread has a message of 100 output tokens <when>
      When the item is observed
      Then inline is <inline> output tokens

      Examples:
        | ended                | when                                          | inline |
        | ended at 10:30       | at 10:15                                      | 100    |
        | ended at 10:30       | at exactly 10:00                              | 100    |
        | ended at 10:30       | at exactly 10:30                              | 100    |
        | ended at 10:30       | at 09:59                                      | 0      |
        | ended at 10:30       | at 10:31                                      | 0      |
        | is still running     | at 11:45, the transcript's last row           | 100    |
        | ended at 10:30       | at 10:15 on a sidechain row                   | 0      |
        | ended at 10:30       | at 10:15 in a subagent transcript             | 0      |

    Scenario: A Codex run adds nothing to inline
      Given a Codex run on the item, recorded with its own native usage
      When the item is observed
      Then inline is 0 output tokens and no inline output is marked not measured for it
      And the Codex run is still reported in its own native section

    Scenario: A session whose transcript is missing is not measured
      Given a run on the item whose session id names no transcript under the projects folder
      When the item is observed
      Then the report says the inline output of 1 run is not measured
