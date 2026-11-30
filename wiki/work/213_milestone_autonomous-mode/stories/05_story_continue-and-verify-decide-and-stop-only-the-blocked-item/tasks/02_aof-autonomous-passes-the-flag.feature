@executable @docs @assets @work-stream
Feature: `/aof:autonomous` passes `--autonomous` to its loop

  WHY. `/aof:autonomous` is the operator's door to an unattended run, so the loop it starts is
  autonomous (operator, 2026-11-22; ADR-005 §6). It forwards the flag and still re-implements
  nothing the shell owns.

  Rule: R4 · /aof:autonomous always runs the loop autonomously

    Scenario Outline: the shell command it runs
      When `/aof:autonomous <arguments>` is rendered and its process step is read
      Then the command it runs is "<shell>"

      Examples:
        | example | arguments            | shell                                             |
        | E7      | 7-9                  | aof work loop 7-9 --level L2 --autonomous         |
        | E8      | 7-9 --max-attempts 2 | aof work loop 7-9 --level L2 --cap 2 --autonomous |
        |         | 7                    | aof work loop 7 --level L2 --autonomous           |

    Scenario: the probe form is still never added
      When the rendered autonomous command is read
      Then it still says the `--json` form is a read-only probe and is not added

    Scenario Outline: every rendering forwards the flag
      Given a fixture project rendered for <runtime>
      When <file> is read
      Then its loop command line ends with "--autonomous"

      Examples:
        | runtime  | file                                        |
        | claude   | `.claude/commands/aof/autonomous.md`        |
        | opencode | `.opencode/commands/aof/autonomous.md`      |
        | codex    | `.agents/skills/aof-autonomous/SKILL.md`    |
