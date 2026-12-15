@cli @work @validate
Feature: Recover evidence after a runner interruption
  Rule: R1 · Resume from durable completions
    @executable
    Scenario: E1 · A packed group stops after a verified completion
      Given the runner has saved its inventory and a completed unit
      When a worker stops in a packed group and I resume on the same content
      Then the remaining safe units run with ordered fixtures intact
      And the final accounting covers each required case once and retains the earlier attempt

    @executable
    Scenario: E2 · A forced stop precedes the final report
      Given a runner interrupted while writing its report
      When I inspect results and attempt recovery
      Then completed, failed, interrupted and unstarted work is distinguishable from a pass
      And missing, stale or corrupt evidence cannot complete the gate
