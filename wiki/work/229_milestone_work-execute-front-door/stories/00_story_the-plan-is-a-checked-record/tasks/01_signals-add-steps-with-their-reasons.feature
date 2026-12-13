@cli @work @work-stream @executable
Feature: Signals add steps with their reasons
  In order that a security pass or a benchmark is never left to memory
  each mechanical signal adds its step to the plan, recorded with a reason that names the signal (229/ADR-002 §2)

  Rule: R2 · A signal adds its step, with a reason that names the signal

    Scenario: E5 · configured code review is a plan step
      Given ".aof/aof.config.json" sets "work.agents.codeReview" to {}
      When I run "aof work assess <story> --dry-run --json"
      Then the plan's steps are "refine", "build", "code-review", "verify"
      And "code-review" carries "source": "signal" and the reason "work.agents.codeReview is set"

    Scenario: E6 · a milestone's SECURITY.md adds a security review to its stories
      Given the story's milestone holds "SECURITY.md"
      When I run "aof work assess <story> --dry-run --json"
      Then the plan holds "security-review" after "build" and before "verify"
      And its reason names "SECURITY.md"

    Scenario: E7 · tagged scenarios add one step per tag, whatever the count
      Given two task scenarios tagged "@security" and one tagged "@benchmark"
      When I run "aof work assess <story> --dry-run --json"
      Then the plan holds exactly one "security-review" and exactly one "benchmark"
      And each reason names a tagged scenario by its task file and title

    Scenario Outline: each signal and the step it adds
      Given <signal>
      When I run "aof work assess" on the <type> with "--dry-run --json"
      Then the plan holds "<step>" with "source": "signal"

      Examples:
        | signal                                 | type      | step            |
        | the milestone holds "SECURITY.md"      | milestone | security-review |
        | a task scenario is tagged "@security"  | story     | security-review |
        | a task scenario is tagged "@benchmark" | story     | benchmark       |
        | "work.agents.codeReview" is set        | milestone | code-review     |

    Scenario: code review is a story-level step, so configuring it adds nothing to a chore
      Given ".aof/aof.config.json" sets "work.agents.codeReview" to {}
      When I run "aof work assess <chore> --dry-run --json"
      Then the plan's steps are "build", "verify"

    Scenario: E8 · a signal already in the plan is not added twice
      Given a story whose written plan already holds "security-review" from "SECURITY.md"
      When I run "aof work assess <story>" again with nothing changed
      Then "execution/plan.json" is byte-identical to before

    Scenario: steps always appear in the canonical order
      Given a story with "work.agents.codeReview" set, "SECURITY.md" and a "@benchmark" scenario
      When I run "aof work assess <story> --dry-run --json"
      Then the plan's steps are "refine", "build", "code-review", "security-review", "benchmark", "verify"
