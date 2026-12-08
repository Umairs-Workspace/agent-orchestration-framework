@cli @assets @executable
Feature: The version key selects the prompts, and version 1 is untouched
  In order that a project opts into version 2 on purpose and every other project renders as before
  the top-level "version" key is read in one place, and only 2 or "2" selects version 2

  Scenario Outline: A config value selects a prompt version
    Given a project config whose top-level "version" is <value>
    When the bundle is rendered for it
    Then it is rendered as version <selected>

    Examples:
      | value     | selected |
      | unset     | 1        |
      | "1"       | 1        |
      | 1         | 1        |
      | "2"       | 2        |
      | 2         | 2        |
      | "v2"      | 1        |
      | " 2"      | 1        |
      | 2.5       | 1        |
      | "3"       | 1        |

  Scenario: An unversioned project renders byte-for-byte what it rendered before the key existed
    Given three project configs: the "version" key unset, "1", and an unknown value
    When each is rendered for Claude Code, Codex and OpenCode
    Then all three renders are the same files with the same bytes
    And the golden init baselines are unchanged

  @validate
  Scenario: Validate reports a version value it would render as version 1
    Given a project config whose top-level "version" is "v2"
    When the project is validated
    Then validate reports "unknown-prompt-version" as an error at the path "version"
    And a config whose "version" is unset, "1", 1, "2" or 2 reports no such finding

  Scenario Outline: The default agent mode follows the prompt version, and an explicit mode wins
    Given a project at prompt version <version> whose "work.agents.mode" is <mode>
    When the session's agent mode is resolved
    Then it is <resolved>

    Examples:
      | version | mode           | resolved     |
      | 1       | unset          | solo         |
      | 2       | unset          | orchestrated |
      | 2       | "solo"         | solo         |
      | 1       | "orchestrated" | orchestrated |
