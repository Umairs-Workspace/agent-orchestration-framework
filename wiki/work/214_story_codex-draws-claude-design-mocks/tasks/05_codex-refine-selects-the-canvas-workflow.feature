@bug @finding-F-01 @executable @cli @assets @design
Feature: Enabling the design system installs its drawing workflow into Codex refine

  Rule: R2 · Both entry points draw on the configured milestone page

    Scenario: the installed refine procedure uses the canvas after the milestone has entered refinement
      Given a numbered UI milestone is in progress and its project has the design-system practice enabled
      When Codex refine reaches the designer step
      Then it uses the project's design system and resolves the milestone page for drawing or reusing the approved frames
      And the pre-refine eligibility check does not refuse the already-started milestone
      And turning the practice off restores the ordinary Codex refine procedure
