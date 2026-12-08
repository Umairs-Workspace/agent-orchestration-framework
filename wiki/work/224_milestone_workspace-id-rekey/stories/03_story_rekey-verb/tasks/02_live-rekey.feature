@cli @work @board @manual
Feature: A real duplicate is rekeyed on this node's live stores
  In order to know the move works where a duplicate actually lives
  the operator merges a real duplicate in this node's live mesh stores

  Rule: R4 · A real duplicate is merged on a live node

    Scenario: E10 · One workspace with its whole history
      Given this node's live stores hold one project under its path-derived id and under the canonical id it now pins
      And the fleet at `http://127.0.0.1:4181/?mode=fleet` lists that project twice
      When the operator stops the desktop app with `aof mesh desktop stop`, previews, applies with `--apply`, and relaunches with `aof mesh desktop run`
      Then `aof mesh rekey --from <duplicate> --to <canonical>` answers that nothing names the duplicate
      And the fleet lists the workspace once, under the canonical id, with its items and their recorded status
      And the restarted daemons do not re-create the duplicate
