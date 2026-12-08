@cli @work @board @executable
Feature: The descriptor files and the loop records move
  In order that no file under the mesh root keeps naming the duplicate id
  the runtime-file participants move each record onto the canonical id (224/ADR-002, ADR-003)

  Background:
    Given an isolated global home on a node whose daemons are stopped
    And the duplicate id is "a1" and the canonical id is "c9"

  Rule: R1 · A workspace descriptor moves to the canonical id's file name

    Scenario: E1 · A lone descriptor is renamed and rewritten
      Given only the descriptor "workspaces/a1.json" exists, for the project root "/repo"
      When the rekey is applied
      Then "workspaces/c9.json" names workspace "c9" and project root "/repo"
      And "workspaces/a1.json" no longer exists

    Scenario: E2 · A descriptor held under both ids keeps the canonical one
      Given "workspaces/a1.json" was published at 2026-08-01 and "workspaces/c9.json" at 2026-09-01
      When the rekey is applied
      Then "workspaces/c9.json" is unchanged
      And "workspaces/a1.json" no longer exists
      And the losing record handed back holds the full content of the "a1" descriptor

  Rule: R2 · A loop record that names the duplicate id is rewritten in place

    Scenario: E3 · An ask keeps everything but its workspace
      Given the ask for run "r-1" names workspace "a1" and is waiting
      When the rekey is applied
      Then the ask for run "r-1" names workspace "c9"
      And its question, state and answer are unchanged
      And `aof work questions` in a workspace that resolves "c9" lists it

    Scenario: E4 · A start request is renamed as well as rewritten
      Given the start request "loop-starts/a1--224.json" exists
      When the rekey is applied
      Then "loop-starts/c9--224.json" exists and names workspace "c9"
      And "loop-starts/a1--224.json" no longer exists

    Scenario: E5 · A start request held under both ids keeps the canonical one
      Given "loop-starts/a1--224.json" was requested at 2026-08-01 and "loop-starts/c9--224.json" at 2026-09-01
      When the rekey is applied
      Then only "loop-starts/c9--224.json" remains, unchanged
      And the losing record handed back is the "a1" request

    Scenario: E6 · Another workspace's records are untouched
      Given the ask for run "r-2" names workspace "b2"
      When the rekey is applied
      Then the ask for run "r-2" is byte-for-byte unchanged

    Scenario Outline: Each loop record kind moves
      Given a <kind> record for loop "lp-1" names workspace "a1"
      When the rekey is applied
      Then the <kind> record for loop "lp-1" names workspace "c9"

      Examples:
        | kind   |
        | stop   |
        | resume |

  Scenario: The preview writes nothing
    Given the descriptor, an ask and a start request all name "a1"
    When the rekey is previewed
    Then the preview lists each of the three as a move from "a1" to "c9"
    And every file under the mesh root is byte-for-byte unchanged
