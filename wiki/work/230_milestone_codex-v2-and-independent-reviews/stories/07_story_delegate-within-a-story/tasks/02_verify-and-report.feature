@docs @assets @work-stream
Feature: The operator can distinguish delegated work from verification and review

  Rule: R3 · The build owner verifies results and accounts for helper use

    @executable
    Scenario: E7 · A helper's green report cannot close a failing task
      Given a standard helper reports 12 passing tests and the owner's rerun fails one
      When I follow the version 2 build instructions
      Then the owner must integrate and verify the change before ticking the task
      And the failed check leaves the task unchecked and prevents advancement to review
      And only the owner may update the story's records and status

    @executable
    Scenario: E8 · A search earns credit for the search alone
      Given a named light helper found three callers during a Codex build
      When I consult the installed version 2 reporting and review instructions
      Then they require the report to identify the actual tier, assignment and reason
      And they label interactive judgements as inline self-review
      And they reserve independent loop review for a fresh session on the captured change

    @manual
    Scenario Outline: The Codex build report agrees with observed launches in <mode> mode
      Given a disposable v2 milestone with one ready story and a dependent sibling
      And a launcher with named profiles and one free helper slot
      When I build the ready story through the milestone in <mode> mode
      And I request a light helper to search declared files for callers while the owner implements
      Then the launch history shows <launches> and the report explains the choice
      And the owner runs the checks and retains every required review lens
      And before the next wave there is one story build and no story dispatch

      Examples:
        | mode         | launches                         |
        | orchestrated | aof-helper-light for the search  |
        | solo         | no helper                        |
