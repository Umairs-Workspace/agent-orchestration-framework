@cli @work @work-stream
Feature: Start an item in a Claude cloud session

  @executable
  Scenario: One command starts the item
    Given a committed item and a terminal
    When the operator runs `aof cloud claude run <ref>`
    Then the last commit is on GitHub as a new branch `aof/claude/<ref>-<run>`
    And `claude --cloud` is started once, in the operator's checkout and terminal
    And the operator's branch, index and files have not changed

  @executable
  Scenario: The session is told what to do and where to stop
    Given a run that is being started
    When the session gets its first message
    Then it names the run's branch as the only one to work on and push to
    And it asks for a first commit that says what the machine is missing, before the work
    And it asks for aof's start command on the item, and a push after every commit
    And it says to call no tool that waits for the operator's consent

  @executable
  Scenario Outline: What cannot be started pushes nothing
    Given <situation>
    When the operator runs `aof cloud claude run <ref>`
    Then it refuses and says <reason>
    And there is no new branch and no session

    Examples:
      | situation                                      | reason                                                    |
      | no terminal, as in a script                    | that Claude starts a cloud session only from a terminal   |
      | an item with changes that are not committed    | to commit the item first                                  |
      | an item that is done                           | that it is already done                                   |
      | a backlog item                                 | that it needs a number first                              |
      | a project that is not ready                    | what `aof cloud claude check` says                        |

  @executable
  Scenario: Files that stay behind are named
    Given changes outside the item that are not committed
    When the operator runs `aof cloud claude run <ref>`
    Then the run starts, and those files are named as not sent

  @executable
  Scenario Outline: An item is not started twice by accident
    Given an item whose run in <place> has not been collected
    When the operator starts it again in <other>
    Then they get that run's name back, and nothing new starts

    Examples:
      | place          | other          |
      | Claude's cloud | Claude's cloud |
      | Claude's cloud | a pool VM      |
      | a pool VM      | Claude's cloud |

  @executable
  Scenario: A session that came to nothing can be started again
    Given an item with a run in Claude's cloud
    When the operator runs `aof cloud claude run <ref> --again`
    Then a new run starts on a branch of its own, and the earlier branch stays

  @executable
  Scenario: A start that Claude refuses leaves nothing behind
    Given a `claude` that ends with an error
    When the operator runs `aof cloud claude run <ref>`
    Then the run is recorded as failed, and its branch is removed if nobody has added to it

  @executable
  Scenario: A run in Claude's cloud is listed with the others
    Given one run on a pool VM and one in Claude's cloud
    When the operator runs `aof cloud status`
    Then both are listed, each with its place
    And the one in Claude's cloud shows its branch and, once a commit names it, the link to its session

  @executable
  Scenario Outline: What only works on a VM says so
    Given a run in Claude's cloud
    When the operator runs `aof cloud <verb> <run>`
    Then it refuses, and gives the session's link or claude.ai/code

    Examples:
      | verb    |
      | logs    |
      | stop    |
      | collect |

  @manual
  Scenario: A real session starts and names itself
    Given a small item in a repository that the Claude GitHub App covers
    When `aof cloud claude run <ref>` is run in a terminal
    Then the run's branch gets a first commit with a `Claude-Session` link
    And `aof cloud status` shows that link
