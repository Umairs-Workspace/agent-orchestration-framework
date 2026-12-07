@cli @assets @distribution
Feature: Deliver the phase through normal work update

  Rule: R4 · Deliver the phase through normal work update

    @executable
    Scenario: E11 · Update an existing project
      Given a fixture has the previous installed Claude and Codex workflow with operator-owned configuration
      When the operator runs aof work update twice
      Then the first update installs the review handoff and the second is idempotent with existing model choices preserved

    @manual
    Scenario: E12 · Witness Claude review after upgrade
      Given a disposable upgraded project selects a Claude review model and its build contains a reproducible seeded Blocker
      When the loop builds, reviews, fixes and reviews again
      Then the evidence shows distinct maker and reviewer sessions, the selected Claude review model, one admitted fix and in-review only after the clean delta pass

    @manual
    Scenario: E13 · Witness Codex review after upgrade
      Given a disposable upgraded project selects a Codex review model and its build contains a reproducible seeded Blocker
      When the loop builds, reviews, fixes and reviews again
      Then the evidence shows distinct maker and reviewer sessions, the selected Codex review model, one admitted fix and in-review only after the clean delta pass
