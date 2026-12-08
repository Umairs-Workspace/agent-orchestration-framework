@cli @work @board @executable
Feature: The prune reaches every workspace-keyed table
  In order to remove a phantom workspace completely
  the prune must take its tables from the one register (224/ADR-001)

  Background:
    Given an isolated global home whose projection store holds rows under the phantom id "ph01"

  Scenario: A dry run lists every table that holds the id
    Given "ph01" has one row in each workspace-keyed table, the lazily created ones included
    When the operator runs the prune for workspace "ph01" without --apply
    Then the output lists every one of those tables with its row count
    And no row has been deleted

  Scenario: An apply leaves nothing under the id
    Given "ph01" has one row in each workspace-keyed table
    When the operator runs the prune for workspace "ph01" with --apply
    Then no registered table holds a row under "ph01"

  Scenario: A deleted assignment takes its directive with it
    Given "ph01" holds the settled assignment "as-7" and a directive keyed by "as-7"
    When the operator runs the prune for workspace "ph01" with --apply
    Then neither the assignment "as-7" nor its directive remains

  Scenario Outline: Tables the store has never created are skipped, not refused
    Given the projection store has no <table> table yet
    When the operator runs the prune for workspace "ph01" without --apply
    Then the prune finishes without an error and does not list <table>

    Examples:
      | table                   |
      | global_item_branches    |
      | global_recovery_pushes  |
      | global_resync_requests  |

  Scenario: Another workspace's rows are untouched
    Given the workspace "keep" holds 3 work item rows and 1 settled assignment
    When the operator runs the prune for workspace "ph01" with --apply
    Then "keep" still holds 3 work item rows and 1 settled assignment
