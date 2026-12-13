@cli @assets @distribution @executable
Feature: aof:autonomous is not installed anywhere
  In order that aof work start is the one front door to the work
  aof:autonomous is removed from every runtime and prompt version, and the --autonomous flag keeps working (229/ADR-007 §2)

  Rule: R1 · `aof:autonomous` is installed on no runtime, and the `--autonomous` flag stays

    Scenario Outline: E1 · a fresh install has no autonomous command
      Given a scratch repository
      When I run "aof work init --runtime claude,opencode,codex" with prompt version <version>
      Then no runtime has an "autonomous" command, skill or workflow section
      And no installed file names "aof:autonomous"

      Examples:
        | version |
        | 1       |
        | 2       |

    Scenario: E2 · an update removes the generated command and keeps an edited one
      Given a consumer repository rendered by the previous aof, with ".opencode/commands/aof/autonomous.md" edited by hand
      When I run "aof work update"
      Then ".claude/commands/aof/autonomous.md" and ".agents/skills/aof-autonomous/" no longer exist
      And ".opencode/commands/aof/autonomous.md" still exists, and the update names it as kept

    Scenario Outline: E3 · the --autonomous flag keeps its meaning
      When I run "<command> --autonomous --dry-run"
      Then it accepts the flag, and the probe says decisions are settled from evidence

      Examples:
        | command            |
        | aof work start 229 |
        | aof work loop 229  |

    Scenario Outline: the prompts that kept the flag still describe it
      When I read the rendered <command> command for claude
      Then it describes "--autonomous" as settling decisions from evidence
      And it never names "aof:autonomous"

      Examples:
        | command |
        | refine  |
        | build   |
        | verify  |
