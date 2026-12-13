@cli @work @work-stream @executable
Feature: controls check validates every plan
  In order that a hand-edited or malformed plan is caught by a check rather than by the run
  aof work controls check reads every execution/plan.json under work.dir and applies the plan's control rules (229/ADR-008)

  Rule: R3 · `aof work controls check` refuses a plan that breaks the vocabulary or a control rule

    Scenario: E14 · plans the assessment wrote pass
      Given every "execution/plan.json" in the stream was written by "aof work assess"
      When I run "aof work controls check"
      Then it reports no finding whose code starts "plan-"
      And it exits 0

    Scenario: E9 · an unknown step is refused with the plan's path
      Given a hand-edited plan whose steps include "deploy"
      When I run "aof work controls check"
      Then it reports "plan-step-unknown" naming the plan's path and "deploy"
      And it exits 1

    Scenario Outline: each control rule is an error naming the plan and the step
      Given a hand-edited plan <defect>
      When I run "aof work controls check --json"
      Then the result holds an error "<code>" naming the plan's path and the step "<step>"
      And it exits 1

      Examples:
        | example | defect                                                            | code                         | step            |
        | E10     | holding "build" and none of "code-review", "security-review", "verify" | plan-producer-unverified | build           |
        |         | holding "refine" and no "verify"                                  | plan-producer-unverified     | refine          |
        | E11     | marking "build" irreversible with no "approve" before it          | plan-irreversible-unapproved | build           |
        | E12     | whose "verify" step has no "budget"                               | plan-step-unbudgeted         | verify          |
        | E13     | whose model-sourced "security-review" has no reason               | plan-step-unexplained        | security-review |
        |         | listing "verify" before "build"                                   | plan-step-out-of-order       | verify          |

    Scenario: an approve that names its irreversible step satisfies the rule
      Given a hand-edited plan marking "build" irreversible, with an "approve" whose "before" is "build"
      When I run "aof work controls check"
      Then it reports no "plan-irreversible-unapproved"

    Scenario: a plan file that is not JSON is reported, never skipped
      Given an "execution/plan.json" holding "not json"
      When I run "aof work controls check"
      Then it reports "plan-unreadable" naming the plan's path
      And it exits 1

    Scenario: the registry checks still run beside the plan checks
      Given a plan with one "plan-step-unbudgeted" error
      When I run "aof work controls check --json"
      Then the result holds the registry validation and the groundedness report as before
      And the plan findings under a key of their own
