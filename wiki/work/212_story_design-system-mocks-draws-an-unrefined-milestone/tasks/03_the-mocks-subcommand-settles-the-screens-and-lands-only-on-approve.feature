@executable @cli @work @design
Feature: "/aof:design-system mocks <milestone>" settles the screens with the operator, draws them, and changes the repository only on Approve

  WHY. The subcommand lets the operator see and settle what a milestone looks like before deciding
  to refine it. It reads the screens, states and breakpoints from the milestone's SPEC and holds
  them for the session alone: DESIGN.md is the refining agent's, so the subcommand never writes it.
  The operator chose to see that list and correct it before anything is drawn (212 Q2), and to be
  asked which screens to draw when the SPEC names none (212 Q3). The drawing, the approval and the
  import are the shared steps of task 02. The subcommand mints no run on the milestone: a run's
  start moves "not-started" to "in-progress", which would make drawing the mocks refine the
  milestone (212 Q5).

  These scenarios read the rendered command with the practice on, "work.ui.designSystem" =
  {"enabled": true, "name": "AOF", "mode": "reference"}. Task 05 runs it for real.

  Rule: R1 · `mocks` draws only a numbered milestone that has not been refined

    Scenario: the subcommand asks the verb first, and a refusal is a stop
      When ".claude/commands/aof/design-system.md" is rendered
      Then its "mocks" steps run "aof design-system mocks target --item <milestone> --json" before any Artifact call
      And they say a refusal from it is a stop: report it, and draw nothing

  Rule: R2 · The operator settles what is drawn, and their approval decides what lands

    Scenario: E15 · the screens read from the SPEC are shown and corrected before anything is drawn
      When ".claude/commands/aof/design-system.md" is rendered
      Then its "mocks" steps read the screens, states and breakpoints from the SPEC path the verb answered
      And they show that list to the operator in one question, to correct or accept, before the first board is drawn
      And they draw only the list as the operator left it

    Scenario: E16 · a SPEC that names no screen is answered by asking which to draw
      When ".claude/commands/aof/design-system.md" is rendered
      Then its "mocks" steps say that when the SPEC names no screen, the operator is told so and asked which screens to draw

    Scenario: E17 · naming no screen is a stop
      When ".claude/commands/aof/design-system.md" is rendered
      Then its "mocks" steps say that when the operator names no screen, the subcommand stops and nothing is drawn

    Scenario: E6 · on Approve the page is imported and framed, and DESIGN.md is not written
      When ".claude/commands/aof/design-system.md" is rendered
      Then its "mocks" steps say that on Approve the shared steps import and capture the page, passing each gap as "--gap"
      And that the subcommand never writes the milestone's DESIGN.md

    Scenario: E7 · on Later nothing in the repository changes
      When ".claude/commands/aof/design-system.md" is rendered
      Then its "mocks" steps say that on Later nothing is written, the page stays on the canvas, and refine will start from its boards

    Scenario: E8 · on Revise the same page is revised and asked about again
      When ".claude/commands/aof/design-system.md" is rendered
      Then the shared steps it holds say a Revise revises the same page and asks again with the canvas's new version

    Scenario: the subcommand mints no run and moves no status
      When ".claude/commands/aof/design-system.md" is rendered
      Then its "mocks" steps run no "aof work run-start" and no "aof work status"
      And they give the approval reference as "session <sessionId> <ISO instant>"

    Scenario: the hand-back names what landed and what is left to refine
      When ".claude/commands/aof/design-system.md" is rendered
      Then its output says the page's link, the operator's answer, the files the import wrote or that nothing was written, every gap, and that "/aof:refine <milestone>" starts from this page

  Rule: R4 · `mocks` runs only where it can draw and be answered

    Scenario: E12 · a session the loop drives stops before drawing
      When ".claude/commands/aof/design-system.md" is rendered
      Then its "mocks" steps say that a session carrying "AOF_RUN_ID" stops before the verb runs, saying the subcommand is interactive and a driven refine draws the mocks
