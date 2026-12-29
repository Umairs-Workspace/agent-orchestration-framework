@cli @work @work-stream
Feature: Bring a Claude cloud run home

  @executable
  Scenario: The work comes home and the run is over
    Given a run in Claude's cloud that is done
    When the operator runs `aof cloud collect <run>`
    Then its commits are on the local branch `aof/claude/<ref>-<run>`, and that branch is gone from GitHub
    And changes to files that run by themselves are named
    And the operator's branch, index and files have not changed
    And the run is not listed any more, and `aof cloud status <run>` still says how it ended

  @executable
  Scenario Outline: What can be collected
    Given a run in Claude's cloud that is <state>
    When the operator runs `aof cloud collect <run>`
    Then <outcome>

    Examples:
      | state                             | outcome                                                                                       |
      | started or running                | it refuses, and names `aof cloud stop <run>`                                                  |
      | needs-you                         | the work comes home, with the question                                                        |
      | stopped                           | the work comes home                                                                           |
      | quiet, with work                  | the work comes home, and it says that the session may go on and how to collect what it adds    |
      | quiet, with no commit             | its branch goes, and it says that nothing was done and that the session may still be there    |
      | failed, with its branch on GitHub | its branch goes, and the run is not listed any more                                           |
      | gone from GitHub, with work seen  | what this machine has seen of it comes home                                                   |

  @executable
  Scenario Outline: A branch that is still needed stays on GitHub
    Given a run in Claude's cloud that is done, and <reason to keep it>
    When the operator runs `aof cloud collect <run>`
    Then the work comes home, the branch stays on GitHub, and it says why

    Examples:
      | reason to keep it                                             |
      | an open pull request from its branch                          |
      | a `gh` that cannot say whether there is such a pull request   |
      | a commit that arrives there while the work is being collected |

  @executable
  Scenario: Later work can be collected too
    Given a collected run whose session has pushed again
    When the operator runs `aof cloud collect <run>`
    Then the new commits are on the local branch
    And when the operator has worked on that branch, it is left alone and the new commits are on one beside it

  @executable
  Scenario: Rewritten commits are kept and named
    Given a run whose session has rewritten commits that `aof cloud status` had seen
    When the operator runs `aof cloud collect <run>`
    Then the work comes home as it is now, and it names where the earlier commits are kept

  @executable
  Scenario: Work that does not start from what was sent is refused
    Given a run whose branch no longer holds the commit it was started from
    When the operator runs `aof cloud collect <run>`
    Then it refuses, and there is no local branch and nothing is removed from GitHub

  @executable
  Scenario: The work can be opened as a draft pull request
    Given a run in Claude's cloud that is done
    When the operator runs `aof cloud collect <run> --pr`
    Then a draft pull request is opened from the run's branch, which stays on GitHub
    And when there is one already, its link is given and no other is opened

  @executable
  Scenario: A changed CI workflow is read before it is published
    Given a run in Claude's cloud that changed a CI workflow
    When the operator runs `aof cloud collect <run> --pr`
    Then it names the file, says that GitHub may have run it already, and opens no pull request
    And the same command opens it the second time

  @manual
  Scenario: A real run goes from start to end without a question
    Given a small item in a repository that the Claude GitHub App covers
    When it is started, gets one message with `aof cloud claude send` while it works, and is left alone
    Then `aof cloud status` shows it running and then done, and nobody has answered a question
    And its commits show that it read the message
    And `aof cloud collect <run>` brings it home and removes its branch from GitHub
