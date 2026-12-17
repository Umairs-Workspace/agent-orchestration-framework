@cli @work @validate
Feature: Find a lapse in protection
  Rule: R1 · Find a lapse in protection
    @executable
    Scenario: E1 · Separate missing targets and bypassed registration
      Given a verified check
      When I remove its check, change registration or remove the fitness row
      Then diagnosis identifies the broken part and proposes a repair before a new rule

    @executable
    Scenario: E2 · Detect drift in either runtime
      Given a reviewed rule delivered to Claude and Codex
      When I remove one output or edit a managed section
      Then the affected runtime is named and the lesson returns to the block candidates until repaired

    @executable
    Scenario: E3 · Recheck protection before ranking
      Given promoted lessons and a limited recall block
      When a target disappears between calls
      Then eligibility changes before truncation for the picker and its fallback while status and unrestricted queries keep their meaning

    @executable
    Scenario: E4 · Separate recurrence evidence from inference
      Given a repeated incident
      When I supply evidence of bypass, an override or a missed decision
      Then diagnosis distinguishes skipped, overridden and ineffective from absent or unknown protection without rewriting a lesson
