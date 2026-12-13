@cli @work @work-stream @executable
Feature: A step runs on its own model and budget
  In order that a plan can give one step a stronger model or a tighter bound without touching the rest
  a step's model, effort, runtime and attempts apply to that step alone, and are pinned for the run (229/ADR-003 §4, §5)

  Rule: R2 · A step's own model and budget apply to that step only

    Scenario: E5 · a step's model beats --model for that step only
      Given a story whose plan's "code-review" carries "model": "opus"
      When I run "aof work loop <story> --model sonnet" and it builds the story to green
      Then the build session ran on "sonnet"
      And the code-review session ran on "opus"

    Scenario: E6 · a step's budget is its drive ceiling
      Given a story whose plan's "build" carries "budget.attempts": 1, and a build that fails once
      When I run "aof work loop <story>"
      Then the loop halts as "cap-exhausted" for "build" after one drive

    Scenario: E7 · a resumed loop keeps the overrides it started with
      Given a loop on a story whose "code-review" carried "model": "opus", stopped after build
      And "plan.json" was since edited to "model": "haiku"
      When the loop is resumed
      Then the code-review session runs on "opus"

    Scenario Outline: precedence for one step's model
      Given <plan>, <flag> and <config>
      When the loop launches that story's code-review session
      Then it runs on "<model>"

      Examples:
        | plan                            | flag                         | config                                   | model  |
        | the step carries "opus"         | "--model code-review=sonnet" | codeReview.model "haiku"                 | opus   |
        | the step carries no model       | "--model code-review=sonnet" | codeReview.model "haiku"                 | sonnet |
        | the step carries no model       | no flag                      | codeReview.model "haiku"                 | haiku  |

    Scenario: a step's model that its runtime cannot launch is refused before the run starts
      Given a story whose plan's "code-review" carries "model": "gpt-5" and "runtime": "claude"
      When I run "aof work loop <story>"
      Then it refuses before any session starts, naming the step, the model and the runtime

    Scenario: --dry-run shows each step with its model
      Given a story whose plan's "code-review" carries "model": "opus"
      When I run "aof work loop <story> --dry-run"
      Then the probe lists "code-review" with "opus" beside it
