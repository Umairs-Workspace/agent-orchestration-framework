@cli @assets @executable
Feature: Version 2 renders its own set, and only that
  In order that switching a project to version 2 changes exactly what version 2 is
  the version 2 render is version 1's with one overlay applied: four commands replaced, guides and
  three tier helpers added, nothing removed

  Background:
    Given the bundle rendered for Claude Code, Codex and OpenCode at version 1 and at version 2

  Scenario: Version 2 removes nothing and changes only the four lifecycle commands
    When the two renders are compared file by file
    Then every version 1 file is still rendered at version 2
    And the only files whose bytes differ are refine, continue, verify and review, for Claude Code and OpenCode
    And every role agent's brief is unchanged

  Scenario: Version 2 adds exactly the guides and the three tier helpers
    When the files only version 2 renders are listed
    Then they are the 14 guides under ".aof/guides/"
    And "aof-helper-light", "aof-helper-standard" and "aof-judge" for Claude Code and OpenCode
    And "aof-helper-light" and "aof-helper-standard" for Codex, with no Codex judge

  Scenario: The judge is read-only and the build helpers are not
    When the helpers' tool grants are read
    Then the Claude Code judge is granted "Read, Grep, Glob" alone
    And the OpenCode judge denies every tool but read, grep and glob
    And the standard helper is granted "Read, Grep, Glob, Bash, Edit, Write"

  Scenario Outline: A tier helper takes its model from the model map, keyed by its name
    Given "work.agents.models" is <map>
    When the bundle is rendered at version 2
    Then the Claude Code "<helper>" carries the model "<model>"

    Examples:
      | map                                               | helper              | model   |
      | unset                                             | aof-helper-light    | haiku   |
      | unset                                             | aof-helper-standard | sonnet  |
      | unset                                             | aof-judge           | inherit |
      | {"aof-helper-light": "sonnet", "aof-judge": "opus"} | aof-helper-light    | sonnet  |
      | {"aof-helper-light": "sonnet", "aof-judge": "opus"} | aof-judge           | opus    |

  @validate
  Scenario: A tier helper is a model-map key at version 2 and an unknown role at version 1
    Given a model map keyed by "aof-helper-light" and "aof-judge"
    When the project is validated at version 2
    Then validate reports no "model-map-unknown-role"
    When the same map is validated at version 1
    Then validate reports "model-map-unknown-role" twice

  Scenario Outline: An overlay that cannot mean what it says is refused at load, by name
    Given a version 2 overlay that <declares>
    When the bundle is loaded at version 2
    Then the load is refused with a message naming the overlay file and "<names>"

    Examples:
      | declares                                    | names                                        |
      | removes a member no bundle declares         | remove names "command:no-such"               |
      | replaces a member no bundle declares        | replace names "command:no-such"              |
      | adds a member that is already declared      | add names "command:continue"                 |
      | removes and replaces the same member        | "command:continue" is named more than once   |
