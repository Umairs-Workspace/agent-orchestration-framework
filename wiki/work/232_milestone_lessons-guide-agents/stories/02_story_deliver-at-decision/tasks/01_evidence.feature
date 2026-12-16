@cli @work @validate @executable
Feature: Keep independent evidence visible
  Rule: R1 · Carry the lesson and evidence to the next decision
    Scenario: E3 · The reviewer sees missing or supplied peer evidence on resume and direct entry
      Given a decision requires independent evidence
      When work is entered directly or resumed before and after recording the claim and peer source
      Then missing evidence stays visible until supplied and support remains a reviewer judgement

    Scenario: E4 · A copied manifest and stale evidence cannot meet the current obligation
      Given an obligation tied to a specific revision and claim
      When a local fixture is offered or an old observation is reused against a changed obligation
      Then the obligation remains outstanding and a peer implementation or observed interaction can be cited
