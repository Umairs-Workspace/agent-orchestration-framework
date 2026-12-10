@cli @work @work-stream @executable
Feature: Runs minted before the phase table keep the credit they were given
  In order that delivered execution records do not change under their sign-offs
  a run with no parent key stays credited to the id it recorded (ADR-004 §3)

  Rule: R3 · Runs minted before this change stay credited as they were

    Scenario: E8 · an earlier item's record is unchanged
      Given item 198 holds three continue runs carrying "loop:autonomous-cascade" and no parent
      When I run "aof work loop-record 198"
      Then "What ran" lists one "loop:autonomous-cascade" engagement with phases "continue" and 3 attempts
      And "Declared, never ran" still names "loop:build-to-green"
      And the printed record is byte-identical to the one printed before this change

    Scenario: E9 · a loop run resumed across the change credits each run to what it declared
      Given one loop run holds an earlier continue run carrying "loop:autonomous-cascade" and no parent
      And a later continue run carrying "loop:build-to-green" with parent "loop:autonomous-cascade"
      When I run "aof work loop-record" on the item
      Then the "loop:autonomous-cascade" engagement counts 2 attempts
      And the "loop:build-to-green" engagement counts 1 attempt
