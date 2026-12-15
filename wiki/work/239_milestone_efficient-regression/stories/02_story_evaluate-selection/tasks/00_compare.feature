@cli @work @validate
Feature: Check selection against independent observations
  Rule: R1 · Compare recommendations with withheld failures
    @executable
    Scenario: E1 · Replay prior changes without giving the planner the answers
      Given recorded changes including the 236 CLI, board and golden failures, a deletion and a local fix
      When I compare recommendations to the withheld results
      Then I see selected failures, misses, extra work, fallback rate and estimated savings
      And each known 236 failure is selected or covered by broader checks

    @executable
    Scenario: E2 · Stop trusting a rule after a miss
      Given a later independent run that catches an omitted failure and one unavailable comparison
      When I reconcile the new observations
      Then the affected rule requires broader coverage and unknown results stay inconclusive
