@cli @work @validate
Feature: Explain a proposed regression plan before running it
  Rule: R1 · Plan from the full change and disclose uncertainty
    @executable
    Scenario: E1 · Account for the entire change
      Given a proposed path, a committed rename, a deletion and a local fixture edit
      When I request the item proposal against its base
      Then I see both consumers, required controls and the previous failure with reasons
      And I can inspect the base, candidate, unresolved paths and cost without running tests

    @executable
    Scenario: E2 · Broaden on missing information
      Given an unavailable base or an input with unknown consumers
      When I request the item proposal
      Then it explains why full coverage is required even with a clean working directory
