@cli @assets @distribution @executable
Feature: /aof:assess replaces aof:loop-diagram on every runtime
  In order that the judgement half and the diagram are one command an operator or the loop can run
  /aof:assess is rendered for Claude, OpenCode and Codex, and aof:loop-diagram and its loop subject are removed (229/ADR-002 §4, §5)

  Rule: R2 · `/aof:assess` is installed on every runtime, and `aof:loop-diagram` is gone

    Scenario: E6 · an update installs /aof:assess for every runtime
      Given a consumer repository initialised with runtimes "claude,opencode,codex" by the previous aof
      When I run "aof work update"
      Then ".claude/commands/aof/assess.md" and ".opencode/commands/aof/assess.md" exist
      And ".agents/skills/aof-assess/SKILL.md" exists

    Scenario: E7 · an update removes the generated loop-diagram command and keeps an edited one
      Given the same repository, with ".opencode/commands/aof/loop-diagram.md" edited by hand
      When I run "aof work update"
      Then ".claude/commands/aof/loop-diagram.md" and ".agents/skills/aof-loop-diagram/" no longer exist
      And ".opencode/commands/aof/loop-diagram.md" still exists
      And the update names ".opencode/commands/aof/loop-diagram.md" as kept

    Scenario: E8 · loop is no longer a diagram subject
      When I run "aof diagram plan 228 loop"
      Then it refuses, naming "plan" as the subject that draws an item's plan
      And it exits 1

    Scenario Outline: the installed command runs the mechanical half first, then adds, then draws
      When I read the rendered assess command for <runtime>
      Then it runs "aof work assess <ref> --json" before reading any item document
      And it hands its additions back with "aof work assess <ref> --add <file>", each with a reason
      And it then runs "aof diagram plan <ref> plan --json" and "aof diagram export <ref> plan --json"
      And it never edits "execution/plan.json" by hand

      Examples:
        | runtime  |
        | claude   |
        | opencode |
        | codex    |

    Scenario Outline: the command stops on what the mechanical half answers
      When I read the rendered assess command for claude
      Then it says that <answer> means <outcome>

      Examples:
        | answer                       | outcome                                         |
        | "judgement": "not-needed"    | there is nothing to add, so it goes on to draw  |
        | a refusal from "assess"      | it reports the refusal and stops                |
        | "available": false           | the plan stays written and nothing is drawn     |
