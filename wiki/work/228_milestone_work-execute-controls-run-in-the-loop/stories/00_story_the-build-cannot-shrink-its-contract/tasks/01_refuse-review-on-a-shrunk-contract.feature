@cli @work @work-stream @executable
Feature: The move to review refuses a build that shrank its own contract
  In order that green means the agreed contract passed (228/ADR-001 §3)
  the status verb must run the ratchet on a story's move from in-progress to in-review

  Background:
    Given story 9/01 is in-progress with a snapshot whose "tasks/01_x.feature" holds 5 executable scenarios

  Rule: R3 · A story cannot move to in-review while its contract shrank and nothing discharges the shrink
    Scenario: E8 · A deleted executable scenario refuses the move
      Given the build deleted one executable scenario from "tasks/01_x.feature"
      When I run "aof work status 9/01 in-review"
      Then the move is refused with code "ratchet-contract-shrank"
      And the refusal names "tasks/01_x.feature"
      And the story is still in-progress

    Scenario: E11 · A grown contract moves to review
      Given the build added one executable scenario and removed none
      When I run "aof work status 9/01 in-review"
      Then the story is in-review

    Scenario: E12 · A shrink the base already authorised is discharged
      Given "tasks/01_x.feature" cited "9/ADR-001" in the snapshot
      And ADR-001 stood in the milestone's ARCHITECTURE.md in the snapshot
      And the build deleted one executable scenario from "tasks/01_x.feature"
      When I run "aof work status 9/01 in-review"
      Then the story is in-review

    Scenario Outline: Each kind of weakening is refused with the ratchet's own code
      Given the build <change>
      When I run "aof work status 9/01 in-review"
      Then the answer is <answer>

      Examples:
        | example | change                                                        | answer                                          |
        | E9      | deleted one Examples row of three and kept every scenario     | refused "ratchet-contract-shrank"               |
        | E10     | added ".skip" to an existing test in "test/work/x.test.mjs"   | refused "ratchet-marker-added", naming the test |
        |         | replaced an exact-list assertion with an "includes" assertion | refused "ratchet-closed-set-opened"             |
        | E13     | deleted a manual scenario only                                | moved to in-review                              |

    Scenario: E14 · No resolvable base refuses, and the refusal names --base
      Given story 9/02 has no snapshot and no commit at which its record reads "in-progress"
      When I run "aof work status 9/02 in-review"
      Then the move is refused with code "ratchet-base-unresolved"
      And the message names "--base <commit>"

    Scenario: E15 · A supplied base admits a clean contract
      Given story 9/02 and a commit C whose task features match its working tree
      When I run "aof work status 9/02 in-review --base C --json"
      Then the story is in-review
      And the result reports the ratchet's base as C with source "supplied"

    Scenario: E16 · A supplied base replaces a pinned snapshot only with a recorded reason
      Given story 9/01's build deleted one executable scenario
      And a commit D that already holds the deletion
      When I run "aof work status 9/01 in-review --base D --base-reason \"contract amended by refine\""
      Then the story is in-review
      And the story's record holds the supplied base D and the reason "contract amended by refine"

    Scenario: E20 · A supplied base with no reason does not replace a pinned snapshot
      Given story 9/01's build deleted one executable scenario
      And a commit D that already holds the deletion
      When I run "aof work status 9/01 in-review --base D"
      Then the move is refused and the message names "--base-reason"
      And the story is still in-progress
