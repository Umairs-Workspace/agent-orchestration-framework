@executable @cli @work @work-stream
Feature: Refuse a native advisor the selected parent cannot use

  Rule: R2 · Refuse a native advisor the selected parent cannot use

    Scenario: E3 · Refuse the lower version before launch
      Given the effective parent is Sonnet 5.5 and the configured advisor is Opus 4.8
      When the loop preflights the pair
      Then it identifies both models and the eligibility problem before spawning a session

    Scenario: E4 · Compare the effective phase selection
      Given a phase override selects Sonnet 5.5 over the project parent Opus 4.8 and the advisor is Opus 4.8
      When continue starts
      Then preflight refuses the pair using the override

    Scenario: E5 · Explain an unresolved alias
      Given a runtime default or alias cannot be resolved to an eligible model pair
      When the loop prepares a native attachment
      Then it requests identifiable supported models before launching

    Scenario Outline: Evaluate model eligibility before launch
      Given the effective advisor is <choice>
      When the loop evaluates the pair
      Then the operator sees <result>

      Examples:
        | choice | result |
        | a model outside the supported advisor set | unsupported advisor with model name |
        | a supported alias resolving to the same eligible model | session starts with configured advisor |
