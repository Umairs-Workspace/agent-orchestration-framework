@executable @cli @assets
Feature: Codex can consult a configured advisor during autonomous refinement

  Scenario: Consult on a material uncertainty
    Given a Codex session with a configured advisor model
    When the parent submits a question with competing readings and supporting evidence
    Then it receives a recommendation supported by evidence, a fact to check, or an operator question
    And the result identifies the requested model and elapsed time

  Scenario: An advisor is unavailable
    When an advisor times out, fails, or returns an unreadable answer
    Then the parent receives that outcome and continues ordinary refinement

  Scenario: Keep consultation scoped to Codex autonomous refinement
    When a project installs the runtime procedures
    Then only Codex autonomous refinement directs the parent to consult once per material decision
    And the parent checks the evidence and preserves human sign-off

  Scenario: Omit consultation
    Given the advisor is unconfigured or the caller is Claude
    When advisor availability is checked
    Then no advisor process starts
