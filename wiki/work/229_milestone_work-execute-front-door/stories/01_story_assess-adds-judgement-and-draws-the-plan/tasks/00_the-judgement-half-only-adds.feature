@cli @work @work-stream @executable
Feature: The judgement half only adds
  In order that a model can widen a plan but never quietly shrink it
  aof work assess --add writes a model's additions to the plan, each with its reason, and refuses anything else (229/ADR-002 §4)

  Background:
    Given a story whose plan was written by "aof work assess" as "refine", "build", "code-review", "verify", with "code-review" from a signal
    And the plan carries the "pending-judgement" marker

  Rule: R1 · The judgement half only adds steps, and every addition records its reason

    Scenario: E1 · an addition is stored with its reason and clears the pending marker
      Given an additions file adding "security-review" with the reason "ADR-002 changes how the session token is signed"
      When I run "aof work assess <story> --add <file>"
      Then the plan holds "security-review" between "code-review" and "verify"
      And it carries "source": "model" and that reason
      And the plan no longer carries the "pending-judgement" marker

    Scenario Outline: an addition that is not a pure, explained widening is refused and the plan is unchanged
      Given an additions file that <addition>
      When I run "aof work assess <story> --add <file>"
      Then it refuses with "<code>"
      And "execution/plan.json" is byte-identical to before
      And it exits 1

      Examples:
        | example | addition                                                    | code                         |
        | E2      | adds "benchmark" with an empty reason                       | plan-step-unexplained        |
        | E3      | sets "required": false on "code-review"                     | plan-weakened                |
        | E4      | adds the step "deploy"                                      | plan-step-unknown            |
        | E5      | marks "build" irreversible, with no "approve" before it     | plan-irreversible-unapproved |
        |         | changes the reason recorded on "code-review"                | plan-weakened                |
        |         | is not a JSON object                                        | plan-additions-unreadable    |

    Scenario: an approve placed before the irreversible step is accepted with both entries
      Given an additions file marking "build" irreversible because "ADR-003 drops the legacy table", and adding "approve" before "build" with the same reason
      When I run "aof work assess <story> --add <file>"
      Then the plan's steps are "refine", "approve", "build", "code-review", "verify"
      And "build" carries "irreversible": true

    Scenario: a per-step model override is stored on the step
      Given an additions file adding "security-review" with the reason "auth change" and the model "opus"
      When I run "aof work assess <story> --add <file>"
      Then "security-review" carries "model": "opus"

    Scenario: an addition of a step already in the plan keeps the existing entry
      Given an additions file adding "code-review" with the reason "the model wants it"
      When I run "aof work assess <story> --add <file>"
      Then "code-review" still carries "source": "signal" and its signal's reason
