@cli @work @work-stream @executable
Feature: aof work start runs an item
  In order that one command begins any work, and a plan exists before anything runs
  aof work start assesses an item only when it has no plan, then runs the plan on the loop; a dry run never calls a model (229/ADR-005 §1, §2)

  Rule: R1 · `aof work start` assesses an item only when it has no plan, runs the plan, and a dry run never calls a model

    Scenario: E1 · a chore's dry run answers the default plan without a model
      Given a chore with no "execution/plan.json"
      When I run "aof work start <chore> --dry-run"
      Then it prints "the default plan: build, verify"
      And no model session was started
      And no "execution/plan.json" was written

    Scenario: E2 · a milestone with no plan is assessed, judged, then run
      Given a milestone with stories and no "execution/plan.json"
      When I run "aof work start <milestone>" with a stand-in runtime
      Then "execution/plan.json" is written by the mechanical assessment
      And an assess session runs "/aof:assess <milestone>" before any refine, build or verify session
      And the loop then runs the milestone's plan

    @bug @finding-F-01
    Scenario: the judgement session is bounded like a drive, not by the one-minute default
      Given a milestone with no plan, whose judgement session takes longer than 60 seconds
      When I run "aof work start <milestone>"
      Then the judgement session runs to its end under the drive's own bound, and its additions are written to the plan

    Scenario: E3 · an item that has a plan runs it with no assessment
      Given a milestone that holds "execution/plan.json"
      When I run "aof work start <milestone>" with a stand-in runtime
      Then no assess session starts
      And the loop runs the steps the plan holds

    Scenario: E4 · a dry run on an item needing judgement reports it pending
      Given a milestone with stories and no "execution/plan.json"
      When I run "aof work start <milestone> --dry-run"
      Then it prints the mechanical plan and "judgement pending: /aof:assess would run"
      And no session was started, and nothing was written

    Scenario: E5 · --hand-off asks the supervisor to start it
      When I run "aof work start 229 --hand-off"
      Then a start request for 229 is written for the supervisor
      And no session starts in this process

    Scenario Outline: start passes the loop's run flags through unchanged
      When I run "aof work start 229 <flag> --dry-run"
      Then the probe shows <shown>

      Examples:
        | flag                     | shown                                      |
        | --model opus             | every phase on "opus"                      |
        | --autonomous             | decisions settled from evidence            |
        | --no-code-review         | code review off for this run               |
        | --level L2               | level L2                                   |

    Scenario Outline: start refuses what it cannot plan
      When I run "aof work start <ref>"
      Then it refuses with "<code>"

      Examples:
        | ref                   | code              |
        | 999                   | item-not-found    |
        | backlog/chore_tidy-up | phase-backlog-ref |

    Scenario: start is listed in aof work's help
      When I run "aof work no-such-verb"
      Then the usage it prints names "aof work start <ref|range> [--dry-run] [--hand-off]"
