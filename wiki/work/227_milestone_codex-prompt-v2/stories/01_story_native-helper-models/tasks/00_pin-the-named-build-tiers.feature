@cli @adapter @distribution @executable
Feature: A native tier pin reaches the installed Codex helper

  Rule: R1 · The Codex tier pin controls the named build helper
    Scenario: E1 · The native light pin wins for Codex
      Given version 2 and a native catalogue advertising "gpt-6.2-sol"
      And work.agents.runtimes.codex.models.aof-helper-light is "gpt-6.2-sol"
      And work.agents.models.aof-helper-light is "sonnet"
      When I validate the project and install its Codex and Claude assets
      Then validation accepts the Codex tier key and its native value
      And the light helper TOML contains model "gpt-6.2-sol"
      And the Claude light helper uses its legacy "sonnet" pin

    Scenario: E2 · An unpinned standard helper inherits its Codex session
      Given version 2 with only work.agents.models.aof-helper-standard set to "sonnet"
      When I install the Codex build helpers
      Then the standard TOML contains no model assignment
      And project validation reports no incompatible explicit Codex pin for the standard tier

    Scenario Outline: Each tier can be configured independently
      Given a clean v2 checkout and a catalogue advertising both fixture model IDs
      When the Codex light and standard pins are <light> and <standard> and I update the install
      Then their respective TOML model fields are <lightField> and <standardField>

      Examples:
        | light        | standard     | lightField   | standardField |
        | absent       | absent       | omitted      | omitted       |
        | absent       | gpt-6.2-sol  | omitted      | gpt-6.2-sol   |
        | gpt-6-luna   | gpt-6.2-sol  | gpt-6-luna   | gpt-6.2-sol   |
