@cli @work @memory
Feature: Resume incomplete guardrails
  Rule: R1 · Resume incomplete guardrails
    @executable
    Scenario: E1 · Resume from project evidence
      Given a proposed, approved, implemented, verified or ineffective guardrail
      When I inspect it and review the inventory
      Then I can distinguish these stages and find unfinished work without reading session history

    @executable
    Scenario: E2 · Detect stale project instructions
      Given an installed project with changed or missing harness instructions
      When I request inventory
      Then I see which outputs need attention without any installation or writes

    @manual
    Scenario: E3 · Trial adoption in an existing project
      Given a recurring defect and a legitimate alternative
      When the operator approves the specific check
      Then only its named suite runs and the two examples are distinguished
      And the remaining lessons are assessed without automatic promotion
