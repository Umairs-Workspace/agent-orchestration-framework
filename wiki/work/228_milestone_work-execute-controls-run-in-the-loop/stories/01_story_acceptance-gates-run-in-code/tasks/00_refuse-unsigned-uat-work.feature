@cli @work @work-stream @executable
Feature: A story's acceptance refuses @uat work nobody signed
  In order that an agent which skips verify's human step cannot accept the work anyway (ADR-002 §1)
  the move of a story to done must read the sign-off the human recorded

  Background:
    Given milestone 228 holds story 228/01 at "in-review" with no code review owed
    And 228/01's task 02 holds one "@uat" scenario and its other tasks hold none

  Rule: R1 · A story with @uat work is accepted only when each @uat task carries a PASS sign-off
    Scenario: E1 · a PASS sign-off for the @uat task lets the story be accepted
      Given 228's VERIFICATION.md lists "**228/01 task 02 — the operator accepts the gate: PASS** (operator, 2026-12-14)" under "## User sign-off"
      When I run "aof work status 228/01 done"
      Then 228/01 is "done"

    Scenario: E2 · an unsigned @uat task refuses the move
      Given 228's VERIFICATION.md has no "## User sign-off" entry for 228/01 task 02
      When I run "aof work status 228/01 done"
      Then the move is refused with code "uat-unsigned"
      And the refusal names "228/01 task 02"
      And 228/01 is still "in-review"

    Scenario Outline: only a PASS verdict on the task's own bullet signs it
      Given the sign-off block holds the bullet "<bullet>"
      When I run "aof work status 228/01 done"
      Then the move <result>

      Examples:
        | example | bullet                                                       | result                                          |
        | E3      | **228/01 task 02 — the operator accepts the gate: FAIL**     | is refused with "uat-unsigned" naming task 02   |
        | E4      | **228/01 task 02 — the operator accepts the gate: APPROVED** | is refused with "uat-unsigned" naming task 02   |
        |         | **228/01 task 2 — the operator accepts the gate: PASS**      | is refused with "uat-unsigned" naming task 02   |
        |         | 228/01 task 02 — the operator accepts the gate: PASS         | is refused with "uat-unsigned" naming task 02   |
        |         | **228/01 task 02 — the operator accepts the gate**: PASS     | is refused with "uat-unsigned" naming task 02   |
        |         | - **228/01 task 02 — a second wording: PASS** (operator)     | succeeds                                        |

    Scenario: E14 · a later FAIL withdraws an earlier PASS
      Given the sign-off block lists a PASS bullet for 228/01 task 02 and, after it, a FAIL bullet for the same task
      When I run "aof work status 228/01 done"
      Then the move is refused with code "uat-unsigned" naming task 02

    Scenario: two unsigned @uat tasks are both named
      Given 228/01's tasks 02 and 03 each hold a "@uat" scenario and neither is signed
      When I run "aof work status 228/01 done --json"
      Then the refusal names "228/01 task 02" and "228/01 task 03"

  Rule: R2 · The sign-off is read from the record the story belongs to
    Scenario: E5 · a standalone story is signed in its own VERIFICATION.md
      Given standalone story 230 at "in-review" whose task 01 holds a "@uat" scenario
      And 230's own VERIFICATION.md lists "**230 task 01 — the operator reads the guide: PASS**" under "## User sign-off"
      When I run "aof work status 230 done"
      Then 230 is "done"

    Scenario: E6 · a sibling story's sign-off does not sign this one
      Given 228's VERIFICATION.md signs "228/02 task 02" with PASS and nothing for 228/01 task 02
      When I run "aof work status 228/01 done"
      Then the move is refused with code "uat-unsigned" naming "228/01 task 02"

    Scenario: E7 · a story with no @uat work is accepted without a sign-off
      Given 228/01's tasks hold only "@executable" and "@manual" scenarios
      And 228's VERIFICATION.md has no "## User sign-off" heading
      When I run "aof work status 228/01 done"
      Then 228/01 is "done"

    Scenario: a sign-off written only in a milestone-bound story's own folder does not count
      Given story 228/01's own folder holds a VERIFICATION.md signing task 02 with PASS
      And 228's VERIFICATION.md does not sign it
      When I run "aof work status 228/01 done"
      Then the move is refused with code "uat-unsigned" naming "228/01 task 02"
