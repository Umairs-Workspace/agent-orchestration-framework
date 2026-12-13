@docs @assets @work-stream
Feature: A single ready story can use helpers without another story dispatch

  Background:
    Given an installed version 2 build with orchestrated mode and a free helper slot

  Rule: R1 · One story keeps one build owner

    @executable
    Scenario: E1 · The milestone owner can delegate tests while the dependent story waits
      Given the wave contains only 230/05 and 230/06 depends on it
      When I follow the installed milestone instructions for a settled interface
      Then they keep 230/05 in this checkout with one story run
      And they permit a helper to write tests while the owner implements in separate files
      And they rule out dispatching 230/05 to another builder, creating a worktree or recording a dispatch
      And they leave 230/06 waiting for the next eligibility check

    @executable
    Scenario: E2 · A direct build can delegate a search without a milestone walk
      When I follow the direct build instructions for 230/05
      Then I can assign a broad read-only search within its declared context
      And the instructions require neither a sibling story nor a milestone dispatch

    @executable
    Scenario: E3 · A driven build can use a helper inside its assigned lane
      Given the loop supplied AOF_RUN_ID and a worktree for 230/05
      When I read the instructions for that session
      Then they allow independent work inside the assigned checkout
      And they reserve story scheduling, worktree allocation and run settlement for the loop

    @executable
    Scenario Outline: Installed instructions keep the wave boundary on <runtime>
      When I follow the <runtime> build entry and its referenced guides for <wave>
      Then the combined instructions consistently require <action>

      Examples:
        | runtime  | wave                     | action                                                   |
        | Codex    | one member               | one owner with optional help inside the story            |
        | Claude   | one member               | one owner with optional help inside the story            |
        | OpenCode | one member               | one owner with optional help inside the story            |
        | Codex    | empty with one held item | report the hold and start no work                        |
        | Claude   | two eligible members     | limit dispatch to the wave, bound and session cap        |
        | Codex    | one ready and one held   | allow help on the ready member and leave the other held  |
