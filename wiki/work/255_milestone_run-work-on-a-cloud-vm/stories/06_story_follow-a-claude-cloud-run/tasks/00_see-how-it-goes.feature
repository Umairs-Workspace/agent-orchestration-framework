@cli @work @work-stream
Feature: See how a Claude cloud run is going

  @executable
  Scenario Outline: The run's branch says how it is going
    Given a run in Claude's cloud, <what its branch shows>
    When the operator runs `aof cloud status`
    Then the run is `<state>`, and it says <what else>

    Examples:
      | what its branch shows                                     | state     | what else                                                          |
      | started 5 minutes ago, with no commit                     | started   | that no commit names its session yet                               |
      | started 20 minutes ago, with no commit                    | quiet     | that a question may be waiting, and to look at claude.ai/code      |
      | with a commit from 10 minutes ago                         | running   | that commit's subject and age, and the item's status               |
      | with no commit for 60 minutes                             | quiet     | for how long, that a question may be waiting, and the session link |
      | where the item is done                                    | done      | how to collect it                                                  |
      | whose newest commit says `Aof-Cloud: needs-you`           | needs-you | the question in that commit, and how to answer it                  |
      | with a new commit after one that said so                  | running   | the new commit's subject and age                                   |
      | whose newest commit says `Aof-Cloud: stopped`             | stopped   | how to collect it                                                  |
      | where the item is done and the newest commit is a day old | done      | how to collect it                                                  |

  @executable
  Scenario Outline: What cannot be read is not guessed
    Given a run in Claude's cloud whose session has pushed work that `aof cloud status` has shown before
    When <problem>, and the operator runs `aof cloud status`
    Then it says <reason>, and the run is not called failed

    Examples:
      | problem                          | reason                                     |
      | GitHub cannot be reached         | that GitHub could not be asked             |
      | its branch has gone from GitHub  | that its branch is not on GitHub any more  |

  @executable
  Scenario: Looking changes nothing for the session
    Given a run in Claude's cloud
    When the operator runs `aof cloud status` and `aof cloud logs <run>`
    Then no message is sent to its session
    And the operator's branch, index and files have not changed

  @executable
  Scenario: The log is what the session wrote in its commits
    Given a run in Claude's cloud with three commits
    When the operator runs `aof cloud logs <run>`
    Then it shows their times and messages, the newest last
    And `--lines <n>` shows only the last lines

  @executable
  Scenario: The session is asked to say when it stops
    Given a run that is being started
    When the session gets its first message
    Then it asks for a push at least every 30 minutes, and for no rewriting of what was pushed
    And it asks for a last commit that says `Aof-Cloud: needs-you`, with the question above it, when only the operator can go on
