@cli @work @board @executable
Feature: The pin, the repo marker and the managed checkout move
  In order that the restarted daemons resolve the canonical id and never re-create the duplicate
  the identity participant re-pins every workspace that resolves to it (224/ADR-006)

  Background:
    Given an isolated global home on a node whose daemons are stopped
    And the duplicate id is "a1" and the canonical id is "c9"

  Rule: R3 · Every workspace that resolves to the duplicate id is pinned to the canonical one

    Scenario: E7 · A pinned project is re-pinned
      Given the project "/repo" pins workspace id "a1" and its descriptor is "workspaces/a1.json"
      When the rekey is applied
      Then the project "/repo" resolves workspace id "c9"
      And every other key in its config is unchanged

    Scenario: E8 · A path-derived project gains its first pin
      Given the project "/repo" has no pinned id, its path derives "a1", and its descriptor is "workspaces/a1.json"
      When the rekey is applied
      Then the project's config pins workspace id "c9"
      And the project "/repo" resolves workspace id "c9"

    Scenario: E9 · The published marker names the canonical id
      Given the project "/repo" carries a published repo marker for "a1"
      When the rekey is applied
      Then the marker names "c9" and is still published

  Rule: R4 · A managed checkout is moved and never deleted

    Scenario: E10 · A lone checkout is renamed and re-pinned
      Given the managed checkout "checkouts/a1" exists and pins "a1"
      When the rekey is applied
      Then "checkouts/c9" exists, holds the same commits, and resolves workspace id "c9"
      And "checkouts/a1" no longer exists

    Scenario: E11 · A checkout under both ids blocks the apply
      Given the managed checkouts "checkouts/a1" and "checkouts/c9" both exist
      When the rekey is previewed
      Then the preview lists a blocker naming both directories
      When the rekey is applied
      Then nothing under the mesh root and no project config has changed
      And both checkouts still exist

  Scenario: The identity is written after every other file
    Given the descriptor, an ask and the project "/repo" all name "a1"
    When the rekey is applied and the descriptor rewrite fails
    Then the project "/repo" still resolves workspace id "a1"
    When the rekey is applied again
    Then the project "/repo" resolves workspace id "c9" and no file names "a1"
