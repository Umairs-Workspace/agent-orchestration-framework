@cli @assets @distribution
Feature: aof work update moves the registry to .aof/controls
  In order that every repository in the fleet adopts the rename through the one update it already runs
  the update installs ".aof/controls/", removes what aof installed under ".aof/loops/", and keeps and
  names what a person changed (228/ADR-006 §2, §4)

  Rule: R3 · `aof work update` moves the registry to `.aof/controls/` and keeps what a person changed

    @executable
    Scenario: E8 · unedited records move and the old folder goes
      Given a consumer repository holding the 17 unedited records aof installed under ".aof/loops/"
      When I run "aof work update"
      Then ".aof/controls/" holds 17 records
      And ".aof/loops/" no longer exists

    @executable
    Scenario: E9 · a record edited by hand stays and is named
      Given a consumer repository holding the 17 records aof installed under ".aof/loops/"
      And ".aof/loops/run-resilience.md" was edited by hand
      When I run "aof work update"
      Then ".aof/controls/" holds 17 records
      And ".aof/loops/run-resilience.md" is unchanged and named in the update's output
      And no other file remains under ".aof/loops/"

    @executable
    Scenario: E10 · a record aof never installed stays and is named
      Given a consumer repository whose ".aof/loops/team-review.md" was written by a person
      When I run "aof work update"
      Then ".aof/loops/team-review.md" is unchanged and named in the update's output

    @executable
    Scenario: E11 · a repository with no old registry is told nothing about it
      Given a consumer repository with no ".aof/loops/"
      When I run "aof work update"
      Then ".aof/controls/" holds 17 records
      And the update's output does not mention "loops"

    @executable
    Scenario: E12 · a generated loops.md is regenerated as controls.md
      Given a consumer repository whose work directory holds a "loops.md" carrying the generated marker
      When I run "aof work update"
      Then the work directory holds "controls.md" rendered from the registry
      And it holds no "loops.md"

    @executable
    Scenario: E13 · a loops.md a person wrote stays and is named
      Given a consumer repository whose work directory holds a "loops.md" with no generated marker
      When I run "aof work update"
      Then "loops.md" is unchanged and named in the update's output
      And the work directory holds no "controls.md"

    @executable
    Scenario: a repository that never generated the document gets none
      Given a consumer repository whose work directory holds no "loops.md"
      When I run "aof work update"
      Then the work directory holds neither "loops.md" nor "controls.md"

    @executable
    Scenario: a dry run reports the move and writes nothing
      Given a consumer repository holding the 17 unedited records aof installed under ".aof/loops/"
      When I run "aof work update --dry-run"
      Then the output names the 17 removals under ".aof/loops/" and the 17 creations under ".aof/controls/"
      And no file on disk changes

    @manual
    Scenario: the update moves the registry in a real consumer repository
      Given a scratch clone of a repository initialised by the previous aof, holding ".aof/loops/"
      When I run "aof work update" there with this build
      Then ".aof/controls/" holds the registry and ".aof/loops/" is gone
      And "aof work controls check" there exits 0
      And the story's VERIFICATION.md records the update's output
