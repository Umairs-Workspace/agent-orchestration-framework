@executable @cli @work @work-stream
Feature: Resolve the configured advisor consistently

  Rule: R1 · Resolve the configured advisor consistently

    Scenario: E1 · Infer a known model family
      Given a project sets only the model gpt-6.2-astra
      When a Codex parent checks availability
      Then discovery reports a Codex one-shot with effort high and reads no brief

    Scenario: E2 · Select a runtime explicitly
      Given a project selects runtime claude, model sonnet and effort low
      When a Codex parent checks availability
      Then discovery reports that Claude model and effort without starting a process

    Scenario: E3 · Preserve an existing opaque Codex ID
      Given an existing advisor block names a private ID with no runtime and no catalogue evidence
      When a Codex parent checks availability
      Then the existing Codex one-shot remains selectable

    Scenario Outline: Classify model settings
      Given the advisor setting is <setting>
      When the parent validates the setting
      Then the result is <result>

      Examples:
        | setting | result |
        | only model claude-opus-4-8 | inferred Claude |
        | conflicting catalogue ownership without runtime | ambiguous model error |
        | runtime opencode | invalid runtime |
        | empty model | invalid model |
        | effort unknown | invalid effort |
