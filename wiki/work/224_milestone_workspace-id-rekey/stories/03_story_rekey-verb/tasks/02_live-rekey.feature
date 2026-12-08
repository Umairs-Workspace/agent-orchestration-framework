@cli @work @board @manual
Feature: A real duplicate is rekeyed on the control node and on a worker
  In order to know the move works where duplicates actually exist
  the operator merges a real duplicate on the Windows control node and on a worker

  Rule: R4 · A real duplicate is merged on the control node and on a worker

    Scenario: E10 · One workspace with its whole history, on both nodes
      Given a worker node and the Windows control node both hold rows under a real duplicate id
      When on the worker the operator quits the desktop app, previews, applies with `--apply`, and relaunches with `aof mesh desktop run`
      And then does the same on the Windows control node
      Then on each node `aof mesh rekey --from <duplicate> --to <canonical>` answers that nothing names the duplicate
      And the fleet at `http://127.0.0.1:4181/?mode=fleet` lists the workspace once
      And the board shows that workspace's items with their earlier assignments and runs
      And a new dispatch of one of its items reaches the worker and builds on the item's recorded branch
