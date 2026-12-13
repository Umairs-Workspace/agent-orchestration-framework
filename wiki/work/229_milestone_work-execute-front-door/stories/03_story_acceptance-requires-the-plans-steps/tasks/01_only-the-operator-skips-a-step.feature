@cli @work @work-stream @executable
Feature: Only the operator skips a step, with a reason
  In order that a required step is waived only on purpose, and visibly
  the status verb accepts an item past a missing step only with --skip-step and a reason it records, and never past an approval (229/ADR-004 §4)

  Background:
    Given story 229/03, in review, whose plan requires "security-review", with no security-review run

  Rule: R4 · Only the operator skips a step, always with a reason, and an approval is never skipped

    Scenario: E10 · a reasoned skip accepts the story and records why
      When I run "aof work status 229/03 done --skip-step security-review --skip-reason "pen-tested by the vendor on 2026-12-01""
      Then the story's status is "done"
      And its record holds "## Plan steps skipped" with today's date, "security-review" and that reason

    Scenario Outline: a skip that is not a reasoned waiver of the item's own step is refused and accepts nothing
      Given <item>
      When I run "aof work status <ref> done <flags>"
      Then it refuses with "<code>"
      And the item's status is unchanged

      Examples:
        | example | item                                                      | ref     | flags                                                   | code                       |
        | E11     | the story above                                           | 229/03  | --skip-step security-review                             | step-skip-reason-required  |
        | E13     | the story above                                           | 229/03  | --skip-step benchmark --skip-reason "slow"              | step-skip-misplaced        |
        | E12     | milestone 229 whose plan requires "approve", unanswered   | 229     | --skip-step approve --skip-reason "I approve"           | step-not-skippable         |
        |         | the story above                                           | 229/03  | --skip-step deploy --skip-reason "n/a"                  | plan-step-unknown          |
        |         | the story above                                           | 229/03  | --skip-reason "why"                                     | step-skip-reason-without-step |

    Scenario: the approval refusal names the way to answer it
      Given milestone 229 whose plan requires "approve", with the approval unanswered
      When I run "aof work status 229 done --skip-step approve --skip-reason "I approve""
      Then the message names "aof work answer"

    Scenario: one reason may waive two steps
      Given the story's plan also requires "code-review", with no clean pass
      When I run "aof work status 229/03 done --skip-step security-review --skip-step code-review --skip-reason "hotfix, reviewed in pairing""
      Then the story's status is "done"
      And "## Plan steps skipped" names both steps with that reason
