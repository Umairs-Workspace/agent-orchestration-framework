@executable @cli @distribution @design
Feature: Refine and "/aof:design-system mocks" render one and the same drawing steps, so the two cannot drift apart

  WHY. The steps that resolve the system, find the milestone's page, draw, ask Approve / Revise /
  Later, and import and capture an approval are needed by two callers: refine's designer step and
  the new subcommand. They are written once, as one section of the practice's fragment file, and
  two fragment members name that section (the loader's "section" field): one fills refine's
  "decide.designer" slot, the other a new "mocks.draw" slot in the design-system command. What
  only refine does stays in refine's own section of the same slot (STORY.md, Refine decisions).

  Because the shared steps are practice prose, they reach the command only while the practice is
  on. The command itself stays installed whatever the practice's state (198/01 task 01), so its
  "mocks" subcommand must say what to do when its steps are absent.

  "On" is "work.ui.designSystem" = {"enabled": true, "name": "AOF", "mode": "reference"}. "The
  shared body" is that one section's text as the package ships it.

  Rule: R4 · `mocks` runs only where it can draw and be answered

    Scenario: the shared body is rendered into both callers, byte for byte the same
      Given the practice is on
      When the bundle is rendered for "claude"
      Then ".claude/commands/aof/refine.md" holds the shared body
      And ".claude/commands/aof/design-system.md" holds the shared body
      And the shared body is written once in the package's fragment files

    Scenario: refine's designer step still says everything it said before the split
      Given the practice is on
      When the bundle is rendered for "claude"
      Then ".claude/commands/aof/refine.md" still holds every phrase 198/02 task 00 requires of the canvas step

    Scenario: E11 · with the practice off the command holds no drawing steps, and says to extract first
      Given a project with no "work.ui" block
      When the bundle is rendered for "claude"
      Then ".claude/commands/aof/design-system.md" holds none of the shared body
      And it says that "mocks" needs "work.ui.designSystem" on, and that with no block, or a block whose "enabled" is not true, it stops before drawing and names "/aof:design-system extract"
      And no rendered file holds "slot:"

    Scenario: the command takes "mocks <milestone>" beside "extract"
      When the bundle is rendered for "claude", with the practice on and with it off
      Then ".claude/commands/aof/design-system.md" names "extract" and "mocks <milestone>" as its subcommands
      And an unknown subcommand is a stop that names both
      And its objective no longer says the command never draws on the canvas: it draws only through "mocks", on the milestone's own page

    Scenario: turning the practice on changes Claude's design-system command as well, and still nothing outside Claude
      When the bundle is rendered for "claude", "codex" and "opencode", with the practice on and with it off
      Then the files that differ are Claude's refine, verify, aof-designer and design-system command, and the milestone DESIGN.md template
      And the Codex and OpenCode renders are otherwise unchanged

    Scenario: the shipped bundle declares the second member, scoped to Claude
      When the design-system bundle is read
      Then it declares a fragment for "command:design-system" slot "mocks.draw", for "claude" alone, naming the same file and section as refine's shared member
      And the design-system command carries the slot "mocks.draw" once

    Scenario: this repository's render and the golden baselines are current
      When "aof work update" has rendered this repository
      Then ".claude/commands/aof/design-system.md" and ".claude/commands/aof/refine.md" equal a fresh render with this project's config
      And the work-init golden lane's "default" and "all-practices" baselines hold the new command text, and "all-practices" records the design-system command among the practice-gated renders
