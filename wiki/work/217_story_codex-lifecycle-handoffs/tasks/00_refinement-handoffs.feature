@executable @cli @assets @work-stream
Feature: The installed Codex refinement skill tells the agent when to keep working

  Background:
    Given a project has installed the AOF Codex skills

  Scenario: A documented technical choice can be settled during refinement
    When the operator reads the Decide stage of the refine procedure
    Then it assigns engineering decisions supported by the project record to the architect

  Scenario: One open product question affects only its dependent contracts
    When the operator reads the instructions for refining a milestone with --all
    Then the skill directs Codex to write every unblocked story contract

  Scenario: Waiting for an answer preserves the local run
    When the operator reads the run completion instructions
    Then they explicitly prohibit using the failed outcome to park a question
