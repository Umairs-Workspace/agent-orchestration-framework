@cli @work @planning
Feature: A spec milestone is accepted on runs recorded by hand
  In order that accepting a spec milestone never requires a loop
  its build, approval and verify runs must count whichever door recorded them

  Rule: R1 · The door that recorded a run does not matter

    @executable
    Scenario: E1 · a spec milestone is built, approved, verified and signed with no loop
      Given a spec milestone whose plan was assessed and whose results include a human check
      When the operator records its build, verify and approval with `aof work run-start` and `aof work approve`
      Then `aof work status <ref> done` accepts it, and no run on it declares a loop

    @executable
    Scenario: E2 · a run recorded by hand is tied to the assessed revision
      Given a spec milestone whose plan was assessed
      When the operator starts a build or verify run on it by hand
      Then the run carries the revision its plan was assessed at
