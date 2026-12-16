@cli @work @validate @executable
Feature: Publish the applicable clauses after reconciliation
  Rule: R1 · Publish the applicable clauses after reconciliation
    Scenario: E1 · Reconcile every affected contract and check
      Given an operator retains the clause or requests a successor
      When the owner presents partial then complete reconciliation evidence
      Then only the complete current disposition releases reliance

    Scenario: E2 · Replace only the binding clause
      Given the connector is client neutral
      When the operator publishes server level binding
      Then fresh briefs and recall preserve neutrality, omit the old binding and leave source history unchanged

    Scenario: E3 · Guide roles at the point of reliance
      Given a new or inherited consequential choice
      When an agent refines, builds, reviews or verifies
      Then the workflow explains when to record, ask or challenge and how to resume
