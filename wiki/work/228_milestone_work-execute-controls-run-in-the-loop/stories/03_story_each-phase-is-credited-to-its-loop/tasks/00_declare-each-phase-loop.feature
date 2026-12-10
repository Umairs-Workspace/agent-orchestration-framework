@cli @work @work-stream @executable
Feature: Each run the loop shell mints declares the loop its phase runs
  In order that the execution record can credit the loop that actually ran
  the shell must stamp each phase's own loop id, and its own as the parent (ADR-004 §1–§2)

  Rule: R1 · Each phase the loop shell runs declares the loop it runs, with the shell as its parent

    Background:
      Given a workspace whose registry declares the four loops of ADR-004's table
      And the loop is driven over a milestone with one refinable story

    Scenario: E1 · a continue run declares the build loop under the shell
      When the loop mints the story's continue run
      Then "aof work run-status" shows its brief.loop id as "loop:build-to-green"
      And its brief.loop parent as "loop:autonomous-cascade"

    Scenario: E2 · a refine run declares the shell's own loop with no parent
      When the loop mints the milestone's refine run
      Then its brief.loop id is "loop:autonomous-cascade"
      And its brief.loop parent is null

    Scenario: E3 · a verify run declares the verify loop under the shell
      When the loop mints the story's verify run
      Then its brief.loop id is "loop:verify-triage-accept"
      And its brief.loop parent is "loop:autonomous-cascade"

    Scenario: E4 · parent is appended after every key the declaration already carried
      When the loop mints the story's continue run
      Then its brief.loop keys are the keys a continue run carried before this change, in the same order
      And "parent" is the last key

    Scenario Outline: the remaining phases map to their loops
      When the loop mints a <phase> run
      Then its brief.loop id is "<id>" and its parent is <parent>

      Examples:
        | phase  | id                       | parent                    |
        | review | loop:review-fix-rereview | "loop:autonomous-cascade" |
        | repair | loop:autonomous-cascade  | null                      |
