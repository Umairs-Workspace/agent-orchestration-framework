@cli @work @validate
Feature: Doctor names a running run left on an accepted item
  In order that a run on an accepted item is visible before the next mint, or on a node that never mints again
  the doctor reports each such run as a warning (ADR-003 Consequences)

  Rule: R3 · Doctor names an accepted item that still holds a running run

    @executable
    Scenario: E7 · a running run on an accepted item is reported
      Given item 222 is done and holds running run "20261207T135637180Z-0005"
      When I run "aof work doctor 222 --json"
      Then it reports a warning "run-open-on-done-item" whose message names run "20261207T135637180Z-0005"
      And doctor stays healthy

    @executable
    Scenario: E8 · a reclaimed run is no longer reported
      Given item 222 is done and its run "20261207T135637180Z-0005" was reclaimed
      When I run "aof work doctor 222 --json"
      Then it reports no "run-open-on-done-item" finding

    @executable
    Scenario Outline: only a running run on a done item is reported
      Given an item whose status is <status> holding a run in state <state>
      When I run "aof work doctor" on that item
      Then the "run-open-on-done-item" findings number <count>

      Examples:
        | status      | state   | count |
        | done        | done    | 0     |
        | in-progress | running | 0     |
        | in-review   | running | 0     |
