@cli @assets @round-trip @executable
Feature: Switch the installed Codex lifecycle in either direction
  # ADR-001 supersedes the Codex file-set limits delivered in 225/00.

  Rule: R1 · The selected version determines the installed Codex lifecycle
    Scenario: E1 · Updating to version 2 installs four native workflows
      Given a clean Codex-only v1 installation with optional practices off
      When I set "version" to "2" and run "aof work update"
      Then the existing managed Codex files whose bytes change are exactly SKILL.md and procedure.md under .agents/skills/aof-{continue,refine,verify,review}/
      And each entry and its attachment carry "<!-- aof-prompt-version: 2 -->"
      And each entry resolves its own procedure and the installed v2 shared contract
      And the added files are the 14 v2 guides, the v2 shared contract and the light and standard helper TOMLs
      And the eight existing role TOMLs and the legacy shared contract retain their v1 contents

    Scenario: E2 · Switching back restores the saved v1 installation
      Given the saved managed path and byte inventory of an unversioned Codex install
      And I have updated that clean checkout to numeric version 2
      When I set the version to 1 and update it again
      Then the generated skill, procedure, reference, guide and agent inventory equals the saved inventory byte for byte
      And an operator-owned file beside the managed assets retains its contents

    Scenario Outline: A fresh project selects the same lifecycle as an updated project
      When I initialise Codex assets with the version selector <selector>
      Then the managed lifecycle matches the saved <generation> installation

      Examples:
        | selector        | generation |
        | omitted         | v1         |
        | number 1        | v1         |
        | string "1"      | v1         |
        | number 2        | v2         |
        | string "2"      | v2         |
