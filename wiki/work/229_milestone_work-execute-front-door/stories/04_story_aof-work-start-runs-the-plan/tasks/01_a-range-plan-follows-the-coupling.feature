@cli @work @work-stream @executable
Feature: A range plan follows the coupling
  In order that items build in parallel only when the work really splits
  a range's plan draws its edges from depends and from graph impact over the members' declared files, and draws unknown coupling sequential (229/ADR-005 §3, §4)

  Rule: R2 · A range's edges come from `depends` and graph impact, and unknown coupling is sequential

    Scenario: E6 · a depends chain is sequential
      Given range 228-230, where 230 depends on 229 and 229 depends on 228
      When I run "aof work assess 228-230 --dry-run --json"
      Then the range plan is item 228, then 229 after 228, then 230 after 229

    Scenario: E7 · independent, uncoupled members are parallel branches with a join
      Given two milestones that depends leaves independent, whose stories' declared files graph impact finds uncoupled
      When I run "aof work assess <range> --dry-run --json"
      Then both item nodes have no edge between them
      And a join node waits for both

    Scenario: E8 · coupled members are sequential, and the reason names the files
      Given the same two milestones, where one's declared files import a module the other's declared files write
      When I run "aof work assess <range> --dry-run --json"
      Then the second item runs after the first
      And the edge's reason names both files

    Scenario: E9 · unknown coupling is sequential, never parallel
      Given two independent milestones, one with no stories yet
      When I run "aof work assess <range> --dry-run --json"
      Then they are sequential, with the reason "coupling unknown: <ref> has no declared files"

    Scenario: E10 · a shared upstream feeds its dependents in parallel
      Given milestone A, and milestones B and C that each depend on A and are uncoupled
      When I run "aof work assess <range> --dry-run --json"
      Then A comes first, and B and C each run after A, with no edge between B and C

    Scenario: a written range plan lives in the range's own folder
      Given range 228-230
      When I run "aof work assess 228-230"
      Then "wiki/work/execution/228-230/plan.json" holds the range plan
      And each member's own "execution/plan.json" names that range plan

    Scenario: parallel members never exceed the dispatch bound
      Given a range of four independent, uncoupled milestones and a dispatch bound of 2
      When I run "aof work start <range>" with a stand-in runtime
      Then no more than 2 item loops run at once, each in its own worktree lane

    Scenario: a graph that cannot be built makes every edge sequential
      Given two independent milestones, and a project where graph impact is unavailable
      When I run "aof work assess <range> --dry-run --json"
      Then they are sequential, with a reason naming the unavailable graph
