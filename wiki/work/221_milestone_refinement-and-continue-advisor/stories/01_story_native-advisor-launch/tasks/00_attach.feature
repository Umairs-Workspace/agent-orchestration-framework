@executable @cli @work @work-stream
Feature: Attach an eligible native advisor to the intended loop session

  Rule: R1 · Attach an eligible native advisor to the intended loop session

    Scenario: E1 · Attach for autonomous refinement
      Given the effective Claude parent is Opus 4.8 and its advisor is Sonnet 5.5
      When the loop launches autonomous refine
      Then the Claude process receives exactly one --advisor argument naming the selected advisor

    Scenario: E2 · Permit the same eligible model
      Given both effective selections resolve to the eligible Opus 4.8 model
      When the loop launches autonomous continue
      Then it attaches the advisor to that launch

    Scenario Outline: Limit attachment to the intended sessions
      Given the original launch is <phase> with <pair>
      When the session driver prepares its arguments
      Then the advisor flag occurs <count> times

      Examples:
        | phase | pair | count |
        | autonomous continue | Claude and Codex | zero |
        | autonomous refine | Codex and Claude | zero |
        | autonomous verify | Claude and Claude | zero |
        | autonomous repair | Claude and Claude | zero |
        | autonomous review | Claude and Claude | zero |
        | interactive refine | Claude and Claude | zero |
        | autonomous continue | Claude without configuration | zero |
