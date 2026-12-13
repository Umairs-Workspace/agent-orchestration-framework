@cli @work @work-stream @executable
Feature: The loop takes its steps from the plan
  In order that the plan the assessment recorded is the sequence that runs
  aof work loop asks the item's plan for each next step, and an item with no plan runs the default plan, which is today's loop (229/ADR-003 §1-§3)

  Rule: R1 · The loop takes each next step from the plan, and an item with no plan runs today's loop

    Scenario: E1 · an item with no plan runs exactly today's loop
      Given milestone 228 has no "execution/plan.json", and "work.agents.codeReview" is not set
      When I run "aof work loop 228 --dry-run"
      Then the probe it prints is identical to the probe recorded before this story

    Scenario: E2 · a plan's code-review step turns code review on
      Given a story whose plan holds "refine", "build", "code-review", "verify"
      And "work.agents.codeReview" is not set
      When the loop builds the story to green
      Then an independent code-review session runs before the story reaches "in-review"
      And the declaration records code review on, with the plan as its source

    Scenario: E3 · --no-code-review takes the step out for this run
      Given the same story
      When I run "aof work loop <story> --no-code-review" and it builds the story to green
      Then no code-review session starts
      And the declaration records code review off by "--no-code-review"

    Scenario: E4 · a chore runs its build and verify steps
      Given a chore whose plan is "build", "verify"
      When I run "aof work loop <chore>"
      Then the loop drives "build" on the chore and then "verify" on the chore
      And it never halts as "unmapped-item-type"

    Scenario Outline: the default plan of each type, with no plan.json
      Given a <type> with no "execution/plan.json"
      When I run "aof work loop" on it with "--dry-run"
      Then the next step it names is "<first>"

      Examples:
        | type                            | first   |
        | milestone with no stories       | refine  |
        | story with no tasks             | refine  |
        | story with tasks, not started   | build   |
        | spike, not started              | build   |
        | chore, built and in-progress    | verify  |

    Scenario: a plan without refine does not refine a story that has tasks
      Given a story with tasks whose plan is "build", "verify"
      When I run "aof work loop <story> --dry-run"
      Then the next step it names is "build"

    Scenario: a uat session still halts at its human gate
      Given a uat session whose plan is "verify"
      When I run "aof work loop <uat>"
      Then it halts as "uat-gate", as it does today
