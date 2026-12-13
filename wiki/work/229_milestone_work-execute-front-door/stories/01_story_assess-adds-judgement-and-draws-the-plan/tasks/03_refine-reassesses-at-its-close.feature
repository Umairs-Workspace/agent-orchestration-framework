@cli @work @work-stream @executable
Feature: Refine re-assesses at its close
  In order that a step that only refine's decisions reveal still reaches the plan before the build
  refine re-runs the assessment at its close, and a re-assessment adds what new signals name and never drops a step (229/ADR-002 §6)

  Rule: R4 · Refine re-assesses at its close, and re-assessment never drops a step

    Scenario: E12 · a SECURITY.md that refine wrote adds a security review
      Given a story assessed at intake as "refine", "build", "verify"
      And its milestone's refine has since written "SECURITY.md"
      When I run "aof work assess <story>"
      Then the plan's steps are "refine", "build", "security-review", "verify"
      And "assessed.stage" is "refined"

    Scenario: E13 · a step the model added survives a re-assessment no signal backs
      Given a story whose plan holds "benchmark" with "source": "model"
      When I run "aof work assess <story>"
      Then the plan still holds "benchmark" with "source": "model" and its reason

    Scenario Outline: re-assessment asks for judgement only when refine produced new decisions
      Given a milestone last assessed with ADR-001 to ADR-003 and no "SECURITY.md"
      And since then <change>
      When I run "aof work assess <milestone> --dry-run --json"
      Then the answer says "judgement": "<judgement>"

      Examples:
        | example | change                                      | judgement  |
        | E14     | nothing in ARCHITECTURE.md changed          | not-needed |
        | E15     | ADR-004 was added                           | needed     |
        |         | "SECURITY.md" was written                   | needed     |
        |         | ADR-002's text was amended, with no new id  | not-needed |

    Scenario Outline: refine's prompt re-assesses before it hands back
      When I read the rendered refine command for <runtime> under prompt version <version>
      Then its close runs "aof work assess <ref>" after the contracts are written and before the run is completed

      Examples:
        | runtime | version |
        | claude  | 1       |
        | claude  | 2       |
        | codex   | 1       |
        | codex   | 2       |
