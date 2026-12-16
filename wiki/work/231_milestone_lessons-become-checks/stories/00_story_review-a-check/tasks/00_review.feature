@cli @work @validate @executable
Feature: Review a retrospective concern
  Rule: R1 · Inspect a concern before adopting code
    Scenario: E1 · One correction produces a reviewable change
      Given a first lesson linked to an operator correction
      When I inspect project checks and propose the smallest reliable check twice
      Then I see one revision with its source, exact wording, cause and scope
      And I can review the check, registration, fitness reference and both examples

    Scenario: E2 · Repair a miss or leave judgement open
      Given an existing check missed the renamed library
      When I propose a repair
      Then the proposal identifies that check and explains the gap
      And a separate concern requiring judgement remains open with a reason

    Scenario: E3 · Declining preserves the project
      When I defer then decline the proposal with reasons
      Then both decisions remain available without changing code, registration or lesson
      And no proposed code has run
