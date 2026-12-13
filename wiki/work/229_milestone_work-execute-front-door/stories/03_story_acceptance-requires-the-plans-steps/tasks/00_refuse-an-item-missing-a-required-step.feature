@cli @work @work-stream @executable
Feature: Refuse an item missing a required step
  In order that no door can accept work that skipped a step its plan requires
  the move to done reads the plan's required steps and refuses until each has a passing record (229/ADR-004 §1-§3)

  Rule: R1 · A story is not accepted while a per-story step its plan requires has no passing record

    Scenario: E1 · a missing security review refuses the story and names the way to run it
      Given story 229/03, in review, whose plan requires "security-review" for the reason "SECURITY.md exists"
      And no security-review run is recorded for it
      When I run "aof work status 229/03 done"
      Then it refuses with "plan-step-missing"
      And the message names "security-review", "SECURITY.md exists" and "aof work start 229/03"
      And the story's status is still "in-review"

    Scenario: E2 · a clean verdict for the current change admits the story
      Given the same story with a clean security-review verdict recorded for its current change
      When I run "aof work status 229/03 done"
      Then the story's status is "done"

    Scenario: E5 · the gate holds for a story built by hand
      Given the same story, built by hand with no loop run, and no security-review run
      When I run "aof work status 229/03 done"
      Then it refuses with "plan-step-missing"

    Scenario Outline: what is and is not a passing security-review record
      Given the same story, with <record>
      When I run "aof work status 229/03 done"
      Then the move is <outcome>

      Examples:
        | example | record                                                         | outcome                       |
        | E3      | a clean verdict for an earlier change, built again since       | refused as plan-step-missing  |
        |         | a verdict holding one Blocker for the current change           | refused as plan-step-missing  |
        |         | a security-review run that never recorded a verdict            | refused as plan-step-missing  |
        |         | a clean code-review verdict and no security-review run         | refused as plan-step-missing  |

    Scenario: E4 · a story with no plan is accepted exactly as today
      Given a story in review with no "execution/plan.json", owing no code review
      When I run "aof work status <story> done"
      Then the story's status is "done"
      And the result carries no plan-gate entry

  Rule: R2 · A milestone is not accepted while an item step its plan requires has no passing record

    Scenario Outline: a milestone's item steps
      Given a milestone whose stories are all done, whose plan requires "benchmark" and "approve"
      And <records>
      When I run "aof work status <milestone> done"
      Then the move is <outcome>

      Examples:
        | example | records                                               | outcome                                  |
        | E6      | no benchmark run and an approval answered Approve     | refused as plan-step-missing: benchmark  |
        | E7      | a passing benchmark and an approval answered Reject   | refused as plan-step-missing: approve    |
        | E8      | a passing benchmark and an approval answered Approve  | admitted                                 |
        |         | a failed benchmark and an approval answered Approve   | refused as plan-step-missing: benchmark  |

  Rule: R3 · A plan's `code-review` is owed through 222's gate, never checked twice

    Scenario: E9 · the plan is a third source of an owed code review
      Given a story whose plan requires "code-review", in a project with no "work.agents.codeReview"
      And no clean code-review pass for its current change
      When I run "aof work status <story> done"
      Then it refuses with "code-review-missing", naming the plan as the source
      And it does not also report "plan-step-missing" for "code-review"
