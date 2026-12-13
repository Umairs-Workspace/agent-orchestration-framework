@cli @work @planning
Feature: Plan decision review on the owning item

  Rule: R1 · Assessment schedules one budgeted review when the enabled owner has decisions
    @executable
    Scenario: E1 · A first decision adds the missing step even without an intake plan
      Given milestone 7 has no saved plan and work.agents.decisionReview is {}
      And its step budget is 3 attempts
      When I assess 7 as Decide records ADR-001
      Then its plan requires decision-review once after refine and before build
      And the step gives its source, reason and budget of 3 attempts
      And a separate preview of the same decisions without a saved plan shows the same requirement

    @executable
    Scenario: E2 · Reassessment at refine close reuses the owner's clean result
      Given 7/2 and 7/3 share a clean review of milestone 7's current decisions
      When I reassess 7 at refine close and preview both stories
      Then the plan retains one decision-review step on 7 with its reason and budget
      And neither story owes another attempt

    @executable
    Scenario: E3 · Controls identify a review with no usable attempts
      Given 7's decision-review step has a budget of 0 attempts
      When I run aof work controls check
      Then plan-step-unbudgeted identifies the decision-review step in 7's plan

    @executable
    Scenario Outline: Assessment responds to the current decisions and the item type
      Given review is configured and intake found no decisions
      When I assess the <item> with <material>
      Then the outstanding decision-review step count is <count>

      Examples:
        | item             | material                      | count |
        | standalone story | D1 added after intake         | 1     |
        | milestone        | only a verify operation       | 0     |
        | milestone        | no decisions                  | 0     |
        | milestone        | a new ADR after a clean check | 1     |
        | chore            | D1                            | 0     |
        | spike            | D1                            | 0     |

    @executable
    Scenario Outline: Controls recognise a verifier of refine and enforce the plan rules
      Given a plan consisting of refine followed by a justified decision-review with 1 attempt
      When I run controls check with <change>
      Then the plan check reports <result>

      Examples:
        | change                              | result                  |
        | no change                           | valid                   |
        | review before refine                | plan-step-out-of-order  |
        | build before review and verify last | plan-step-out-of-order  |
        | a second decision-review            | plan-step-duplicate     |
        | no attempt budget                   | plan-step-unbudgeted    |
        | a signal with no reason             | plan-step-unexplained   |
