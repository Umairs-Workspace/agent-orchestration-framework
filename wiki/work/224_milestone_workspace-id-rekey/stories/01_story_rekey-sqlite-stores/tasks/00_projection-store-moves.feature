@cli @work @board @executable
Feature: The projection store moves a duplicate id's rows onto the canonical id
  In order that the fleet, the board and dispatch read one workspace with its whole history
  the projection participant moves every row and reports every row it cannot keep (224/ADR-003, ADR-004)

  Background:
    Given an isolated global home whose projection store was written through its real writers
    And the duplicate id is "a1" and the canonical id is "c9"

  Rule: R1 · Every row the duplicate id holds in the projection store moves to the canonical id

    Scenario: E1 · Every row moves and none is left behind
      Given "a1" holds 12 item rows, 3 doc rows and 2 finished assignments, and "c9" holds nothing
      When the projection store's rekey is previewed
      Then the preview lists 17 moves across those 3 tables
      When the projection store's rekey is applied
      Then "a1" holds no row in any registered table and "c9" holds all 17

    Scenario: E2 · A directive follows its assignment
      Given the finished assignment "as-7" is held under "a1" and has a directive
      When the projection store's rekey is applied
      Then "as-7" is held under "c9"
      And its directive is unchanged and the preview listed it as following "as-7"

    Scenario: E3 · A table the store never created is no obstacle
      Given the projection store has never created the branch table
      When the projection store's rekey is previewed and applied
      Then neither step reports an error and neither lists a branch row

    Scenario Outline: Each workspace-keyed table moves
      Given "a1" holds one row in <table> and "c9" holds none there
      When the projection store's rekey is applied
      Then that row is held under "c9" in <table>

      Examples:
        | table                   |
        | workspaces              |
        | projection_metadata     |
        | projection_errors       |
        | global_workspace_descriptors |
        | global_node_workspaces  |
        | work_item_runs          |
        | work_item_observations  |
        | global_item_branches    |
        | global_recovery_pushes  |
        | global_resync_requests  |

  Rule: R2 · A key held under both ids keeps one row, and the losing row is reported and kept

    Scenario: E4 · The newer canonical row stays
      Given item 42's row is held under "a1" written at 2026-08-01 and under "c9" written at 2026-09-01
      When the projection store's rekey is previewed
      Then the preview lists item 42 as a collision showing both rows
      When the projection store's rekey is applied
      Then item 42's row under "c9" is the one written at 2026-09-01

    Scenario: E5 · A newer branch held under the duplicate wins
      Given item 42's branch is "aof/mesh/42-abc" under "a1" written at 2026-09-01
      And item 42's branch is "aof/mesh/42" under "c9" written at 2026-07-01
      When the projection store's rekey is applied
      Then item 42's branch under "c9" is "aof/mesh/42-abc"
      And the losing record handed back is the branch "aof/mesh/42"

    Scenario: E6 · A tie goes to the canonical id
      Given item 42's row is held under "a1" and under "c9" with the same write time
      When the projection store's rekey is applied
      Then item 42's row under "c9" is the row that was already held under "c9"

    Scenario: E7 · Every losing row is handed back whole
      Given items 42 and 43 are each held under both ids, with "c9" newer for both
      When the projection store's rekey is applied
      Then the apply hands back both losing "a1" rows, every column included

  Rule: R3 · Live dispatch under the duplicate id blocks the apply

    Scenario: E8 · A running assignment is a blocker
      Given the assignment "as-9" for item 42 is running under "a1"
      When the projection store's rekey is previewed
      Then the preview lists "as-9" and item 42 as a blocker
      When the projection store's rekey is applied
      Then no row in the projection store has changed

    Scenario Outline: Pending dispatch requests are blockers and settled ones move
      Given a <kind> for "as-3" is <state> under "a1"
      When the projection store's rekey is previewed
      Then the preview lists it as <listed>

      Examples:
        | example | kind          | state      | listed     |
        | E9      | recovery push | requested  | a blocker  |
        |         | recovery push | dispatched | a blocker  |
        |         | resync request | requested | a blocker  |
        |         | recovery push | pushed     | a move     |
        |         | resync request | failed    | a move     |

    Scenario Outline: Finished assignments move
      Given the assignment "as-5" under "a1" is <state>
      When the projection store's rekey is applied
      Then "as-5" is held under "c9"

      Examples:
        | example | state     |
        | E10     | withdrawn |
        |         | done      |
        |         | failed    |
        |         | reclaimed |

  Scenario: Another workspace's rows and the store's global rows are untouched
    Given "b2" holds 3 item rows and the store holds its "_global" metadata rows
    When the projection store's rekey is applied
    Then "b2" still holds its 3 item rows and every "_global" row is unchanged

  Scenario: A second preview after an apply finds nothing
    When the projection store's rekey is applied
    And the projection store's rekey is previewed again
    Then the preview lists no move, collision or blocker
