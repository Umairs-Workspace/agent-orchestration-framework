@cli @work @design @executable
Feature: The plan is drawn beside it
  In order that an operator can see the shape of the work before it runs
  aof diagram plan and aof diagram export draw an item's or a range's plan into its execution folder (229/ADR-002 §5, ADR-005 §3)

  Rule: R3 · The plan is drawn beside it, for an item and for a range

    Scenario: E9 · an item's plan is drawn and exported beside the plan
      Given milestone 229 holds "execution/plan.json"
      And a diagram generator is available
      When I run "aof diagram plan 229 plan --json"
      Then the answer names "execution/plan.html" as the one file to write
      And its brief names every step in the plan, with each non-default step's reason
      When the brief is drawn and I run "aof diagram export 229 plan --json"
      Then "execution/plan.png" is written beside "execution/plan.json"

    Scenario: E10 · a range's plan is drawn in the range's own folder
      Given "wiki/work/execution/228-230/plan.json" holds a range plan with an item, a decision, a join and a gate node
      And a diagram generator is available
      When I run "aof diagram plan 228-230 plan --json"
      Then the answer names "wiki/work/execution/228-230/plan.html"
      And its brief names each node with its kind, its edges and its reason

    Scenario: E11 · an item with no plan is refused and the remedy is named
      Given story 229/03 has no "execution/plan.json"
      When I run "aof diagram plan 229/03 plan"
      Then it refuses with "plan-not-assessed" naming "aof work assess 229/03"
      And it exits 1

    Scenario: a milestone's diagram draws its build waves inside the item
      Given a refined milestone with four stories in two waves and "execution/plan.json"
      When I run "aof diagram plan <milestone> plan --json"
      Then its brief names both waves inside the "build" step, and the story each wave holds

    Scenario: with no generator, the plan stays and the fix is named
      Given milestone 229 holds "execution/plan.json"
      And no diagram generator is installed
      When I run "aof diagram plan 229 plan --json"
      Then the answer says "available": false with the generator's fix
      And "execution/plan.json" is unchanged and no "plan.html" is written
