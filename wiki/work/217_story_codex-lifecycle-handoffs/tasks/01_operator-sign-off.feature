@executable @cli @assets @work-stream
Feature: The installed Codex skills help the operator make informed acceptance decisions

  Background:
    Given a project has installed the AOF Codex skills

  Scenario: A human check identifies what its reviewer must judge
    When the operator reads the add-task instructions for a human acceptance scenario
    Then the skill requires the author to name the judgment and its reviewer

  Scenario: A founder with new domain expertise still owns product calls
    When the operator reads how verify handles a domain marked "new" in the resolved operator profile
    Then the skill calls for a product recommendation grounded in cited research and observed behavior

  Scenario: An independently required attestation keeps its assigned owner
    When the operator reads how verify handles a separately required specialist attestation
    Then the procedure leaves that sign-off pending for the person who owns it
