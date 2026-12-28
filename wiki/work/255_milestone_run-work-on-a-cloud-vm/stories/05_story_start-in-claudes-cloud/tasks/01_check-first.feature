@cli @work @work-stream
Feature: Check before a Claude cloud run

  @executable
  Scenario: A ready project passes without a pool
    Given a machine with no `cloud` key in its config
    And a project on GitHub that has aof's commands committed
    When the operator runs `aof cloud claude check` there
    Then it says the project is ready, and creates nothing

  @executable
  Scenario Outline: Each thing that is missing is named with what to do
    Given <missing>
    When the operator runs `aof cloud claude check`
    Then it is not ready, and says <what to do>

    Examples:
      | missing                                         | what to do                                 |
      | a `claude` that is not installed                | to install Claude Code                     |
      | a `claude` too old to know `--cloud`            | to update Claude Code                      |
      | a `claude` signed in with an API key            | to sign in with a claude.ai account        |
      | a project whose `origin` is not on GitHub       | that Claude's cloud needs GitHub           |
      | a project whose aof commands are not committed  | to commit `.claude/commands/aof`           |
      | a `gh` that cannot push to the repository       | to sign in with an account that can        |

  @executable
  Scenario Outline: The environment that applies is named
    Given `remote.defaultEnvironmentId` is set in <where>
    When the operator runs `aof cloud claude check`
    Then it says <what>

    Examples:
      | where                                             | what                                                        |
      | the user's Claude settings                        | that environment, and that it is the user's default         |
      | the user's settings and the project's own         | the project's environment                                   |
      | no settings file                                  | that Claude picks one, and how to choose with `/remote-env` |

  @executable
  Scenario: What aof cannot see is said
    Given a project that is ready
    When the operator runs `aof cloud claude check`
    Then it says that it cannot tell whether the Claude GitHub App covers the repository, and where to look
