@cli @adapter @work-stream @executable @bug @finding-F-20
Feature: Review a milestone's whole decision set

  Refine supersedes ADR-006's "keep the existing one-turn size bound" before this task is built.

  Scenario: A decision set larger than one phase brief is reviewed
    Given an owner whose ADRs and refinement decisions exceed 8,000 characters
    When I run the decision review
    Then the reviewer starts with every current member available to it
    And the checked report can cite any member

  Scenario: History excerpts keep the cited decision
    Given an earlier decision longer than 1,200 characters supplied as history
    When I run the decision review
    Then the reviewer can read that decision whole
