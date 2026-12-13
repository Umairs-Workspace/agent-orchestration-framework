@cli @work @work-stream @executable
Feature: The assessment writes the default plan
  In order that every started item has its steps on record before it runs
  aof work assess writes an item's plan to its execution/plan.json from its type alone, calling no model (229/ADR-001, ADR-002 §1, §3)

  Rule: R1 · With no signal, an item's plan is its type's default plan, and the assessment calls no model

    Scenario: E1 · a plain chore resolves without a model and a dry run writes nothing
      Given a chore with no tagged scenario
      When I run "aof work assess <chore> --dry-run --json"
      Then the plan's steps are "build", "verify"
      And the answer says "judgement": "not-needed"
      And no "execution/plan.json" exists under the chore's folder
      And no model session was started

    Scenario: E2 · a milestone's default plan needs judgement
      Given a milestone with two stories, in a project with no "work.agents.codeReview"
      When I run "aof work assess <milestone> --dry-run --json"
      Then the plan's steps are "refine", "build", "verify"
      And the answer says "judgement": "needed"

    Scenario: E4 · without --dry-run the plan is written in the canonical form
      Given a story with no signal
      When I run "aof work assess <story>"
      Then "<story folder>/execution/plan.json" holds "schema": 1, the item, its type and "assessed.stage": "intake"
      And every step carries "source": "default", "required": true and "budget.attempts": 3

    Scenario Outline: each type's default plan
      When I run "aof work assess" with "--dry-run --json" on a <type> with no signal
      Then the plan's steps are <steps>
      And the answer says "judgement": "<judgement>"

      Examples:
        | example | type      | steps                         | judgement   |
        |         | story     | "refine", "build", "verify"   | needed      |
        |         | spike     | "build", "verify"             | not-needed  |
        | E3      | uat       | "verify"                      | not-needed  |

    Scenario Outline: a ref the assessment cannot plan is refused and writes nothing
      When I run "aof work assess <ref>"
      Then it refuses with "<code>"
      And it exits 1

      Examples:
        | ref                   | code               |
        | 999                   | item-not-found     |
        | backlog/chore_tidy-up | phase-backlog-ref  |

    Scenario: an unchanged item reassesses to a byte-identical plan
      Given a story whose plan was written by "aof work assess"
      When I run "aof work assess <story>" again with nothing changed
      Then "execution/plan.json" is byte-identical to before

    Scenario: the assessment is listed in aof work's help
      When I run "aof work no-such-verb"
      Then the usage it prints names "aof work assess <ref|range> [--dry-run] [--json]"
