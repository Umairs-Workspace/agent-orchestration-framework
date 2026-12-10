@cli @work @work-stream
Feature: The run-start sweep reaches accepted items that hold a running run
  In order that a run on an accepted item is closed by the ordinary reclaim
  a run-start on any item also sweeps every done item holding a running run (ADR-003 §2, §3)

  Background:
    Given this node is "node-6eb3" and the heartbeat threshold is 30 minutes

  Rule: R2 · The run-start sweep reaches every accepted item that holds a running run

    @executable
    Scenario: E4 · a run-start on another item reclaims a foreign run on an accepted item
      Given item 222 is done and holds node-7297's running run, last beat 3 days ago, parked on an unanswered ask
      And node-7297 has no presence record on this node
      When I run "aof work run-start 228"
      Then 228's new run is running
      And 222's run is failed with failure reason "runtime_offline" and a reclaimedAt
      And 222's status is still done

    @executable
    Scenario: E5 · a foreign run on an accepted item whose node is alive is left alone
      Given a done item holds a running run from "node-a1b2", last beat 3 days ago
      And node-a1b2's presence record beat 1 minute ago
      When I run "aof work run-start" on another item
      Then that run is still running

    @executable
    Scenario: E6 · a foreign run on an item still in play stays hands-off
      Given an in-progress item holds node-7297's running run, last beat 3 days ago
      And node-7297 has no presence record on this node
      When I run "aof work run-start" on another item
      Then that run is still running

    @executable
    Scenario Outline: the sweep reaches accepted items on every install
      Given an install <mesh>
      And a done item holds a running run minted by <owner>, last beat 3 days ago
      When I run "aof work run-start" on another item
      Then that run is <result>

      Examples:
        | mesh                   | owner                          | result    |
        | with node id node-6eb3 | node-6eb3                      | reclaimed |
        | with node id node-6eb3 | node-a1b2, presence 3 days old | reclaimed |
        | with no mesh node id   | no node                        | reclaimed |

    @manual
    Scenario: 222's own parked run is reclaimed by the next run-start in this repository
      Given the change is installed and "aof work run-status 222" shows run "20261207T135637180Z-0005" running
      When the next "aof work run-start" runs in this repository
      Then "aof work run-status 222" shows that run failed with "runtime_offline" and a reclaimedAt
      And 222's status is still done
      And the story's VERIFICATION.md records the before and after
