@cli @assets @planning @executable
Feature: Enabled practice guidance reaches a version 2 Codex session
  # Extends the Codex runtime row of 225/01 in this accepting story.

  Rule: R6 · Enabled practices reach the step where the session uses them
    Scenario: E11 · Operator-aware discovery replaces only the instructions it owns
      Given version 2 with work.examples.enabled and work.examples.operatorAware both true
      When I read the installed Codex refine procedure at discovery and formulation
      Then discovery has the operator-aware framing, question classification and research guidance
      And formulation retains the discovery QA guidance
      And the discovery PO and architect guidance replaced by operator-aware is absent

    Scenario: E12 · Disabled practices leave the base procedures usable
      Given a Codex checkout with examples and design-system disabled
      When I update at version 2 and follow the refine and verify entries
      Then both resolve their native procedures and the shared v2 contract
      And the disabled practices contribute no example-map or design-system drawing instructions

    Scenario Outline: A practice enabled alone reaches its Codex workflow step
      Given a version 2 Codex project with only <practice> enabled among the optional practices
      When I open the installed <command> procedure
      Then <guidance> is available at the step that uses it

      Examples:
        | practice                     | command | guidance                                      |
        | work.examples.enabled        | refine  | discovery PO and architect guidance           |
        | work.examples.enabled        | refine  | discovery QA guidance at formulation          |
        | work.ui.designSystem.enabled | refine  | the native designer guidance at Decide        |
