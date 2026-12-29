@cli @work @work-stream
Feature: Send a Claude cloud run a message

  @executable
  Scenario: A message reaches the session
    Given a run in Claude's cloud whose session is known
    When the operator runs `aof cloud claude send <run> "<message>"`
    Then that message is queued in that session once, word for word
    And it says that the reply is not waited for, and gives the session's link

  @executable
  Scenario Outline: A message that cannot be sent says why
    Given <situation>
    When the operator runs `aof cloud claude send <run> "<message>"`
    Then it refuses and says <reason>

    Examples:
      | situation                                 | reason                                                             |
      | a run on a pool VM                        | that only a session in Claude's cloud takes messages               |
      | a run with no commit that names a session | that the session is not known yet, and to look at claude.ai/code   |
      | an empty message                          | that there is nothing to send                                      |
      | a session that is archived                | what Claude answered, and how to collect the run                   |
      | a `claude` that is signed out             | what Claude answered                                               |

  @executable
  Scenario: Stopping asks the session to finish
    Given a run in Claude's cloud that is running
    When the operator runs `aof cloud stop <run>`
    Then the session gets a message to commit and push what it has, say `Aof-Cloud: stopped` and do no more
    And it says that a session waiting for consent does not read it, and gives the link to end it there

  @executable
  Scenario: A session that is archived is over
    Given a run in Claude's cloud whose session the operator has archived
    When the operator runs `aof cloud stop <run>`
    Then the run is `stopped`, and can be collected

  @executable
  Scenario: A run that has ended is sent nothing
    Given a run in Claude's cloud that is done
    When the operator runs `aof cloud stop <run>`
    Then it says how the run ended, and no message is sent
