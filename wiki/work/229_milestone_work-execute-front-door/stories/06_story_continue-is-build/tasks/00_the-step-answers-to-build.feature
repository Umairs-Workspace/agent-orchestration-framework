@cli @assets @distribution @executable
Feature: The step answers to build
  In order that the step's name on the plan is the name a person types
  the command, the CLI door, the drive phase and the mesh assignment are all "build", and "continue" is refused with no alias (229/ADR-007 §1)

  Rule: R1 · The step is called `build` wherever a person types or reads it, and `continue` is refused

    Scenario Outline: E1 · /aof:build is installed on every runtime and prompt version
      Given a scratch repository
      When I run "aof work init --runtime claude,opencode,codex" with prompt version <version>
      Then "/aof:build" is installed for Claude, OpenCode and Codex
      And no runtime has a "continue" command, skill or workflow section

      Examples:
        | version |
        | 1       |
        | 2       |

    Scenario: E2 · the CLI door is aof work build
      When I run "aof work build 229/03 --json"
      Then it answers the build door for 229/03
      When I run "aof work continue 229/03"
      Then it answers "Unknown work command \"continue\"."
      And it exits 1

    Scenario: E3 · the drive phase is build
      When I run "aof work drive continue 229/03"
      Then it refuses, naming "build" among the phases it accepts
      When I run "aof work drive build 229/03 --dry-run"
      Then it answers a build drive for 229/03

    Scenario: E4 · a worker is told to build
      Given a mesh assignment of phase "build" for 229/03
      When the worker resolves its directive
      Then the command it types is "/aof:build 229/03"

    Scenario: E5 · the board's action reads Build
      Given a refined story in progress on the board
      When its primary action is derived
      Then the action's label is "Build" and its command is "/aof:build <ref>"

    Scenario Outline: the other prompts name the step build
      When I read the rendered <command> command for claude
      Then it names "aof:build" wherever it named "aof:continue"

      Examples:
        | command |
        | refine  |
        | verify  |
        | review  |
        | repair  |
        | manual  |
        | teach   |
