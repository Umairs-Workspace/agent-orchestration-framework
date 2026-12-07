@cli @work @work-stream
Feature: Review has its own effective runtime, model and effort

  Rule: R1 · Review has its own effective runtime, model and effort

    @executable
    Scenario: E1 · Choose a stronger review model
      Given continue uses gpt-6.2-sol at medium effort and review selects gpt-6.2-astra at high effort
      When the operator inspects the loop plan
      Then continue shows Sol at medium and review shows Astra at high

    @executable
    Scenario: E2 · Inherit each omitted part
      Given continue uses gpt-6.2-sol at medium effort and only review effort is high
      When the operator inspects the loop plan
      Then review shows the same Codex model at high effort and continue still shows medium

    @executable
    Scenario: E3 · Route a cross-runtime review
      Given continue selects a Codex model and the review model is a supported Claude model with no explicit review runtime
      When the loop resolves the declaration
      Then the review choice identifies Claude and the effective Claude model

    @executable
    Scenario Outline: Apply existing phase precedence
      Given the project has <setting>
      When the operator resolves the plan with <override>
      Then review selects <review>

      Examples:
        | setting | override | review |
        | only continue model and effort | no phase flags | the entire effective continue choice |
        | review model and effort | a code-review-qualified model flag | the flag model and configured review effort |
        | only continue effort | a code-review-qualified thinking flag | the inherited model and flag effort |
        | an unsupported review effort | no phase flags | a validation error before a session starts |
