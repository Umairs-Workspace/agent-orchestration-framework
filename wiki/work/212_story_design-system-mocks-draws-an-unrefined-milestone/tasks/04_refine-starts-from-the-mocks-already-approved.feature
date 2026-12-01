@executable @cli @planning @design
Feature: Refine starts from the mocks "/aof:design-system mocks" left, and still names their frames and gaps in DESIGN.md

  WHY. A milestone whose mocks were approved before refine reaches refine with an import already in
  its mocks/. When the page has not changed since and the scope still matches, refine has nothing
  to draw and nothing to ask (198/02's step 3). Until now it named the frames in DESIGN.md only on
  its own Approve path, so a milestone drawn ahead of refine would reach the build with no surface
  naming its source of truth. The gaps the operator chose to keep with the import (212 Q1) reach
  DESIGN.md the same way. These are refine's own steps: they sit beside the shared body in refine's
  slot, never in it.

  These scenarios read Claude's rendered refine with the practice on, "work.ui.designSystem" =
  {"enabled": true, "name": "AOF", "mode": "reference"}.

  Rule: R3 · Refine starts from what `mocks` left

    Scenario: E9 · with an unchanged import and nothing to draw, refine still names each frame
      When ".claude/commands/aof/refine.md" is rendered
      Then its designer step says that when the import in mocks/ is current and there is nothing to draw, each frame the import's README lists is named in DESIGN.md as its surface's conformance source of truth
      And that no approval is asked

    Scenario: E14 · the import's gaps are copied into DESIGN.md
      When ".claude/commands/aof/refine.md" is rendered
      Then its designer step says every gap under "## Design-system gaps" in mocks/README.md is copied under "## Design-system gaps" in DESIGN.md, on the nothing-to-draw path and when the page is redrawn alike
      And that refine's hand-back lists them

    Scenario: E10 · after a Later, refine starts from the boards already on the page
      When ".claude/commands/aof/refine.md" is rendered
      Then its designer step still says boards already on the milestone's page are the starting point, never redrawn from scratch, and that refine asks its own approval

    Scenario: refine's own Approve and Later still write DESIGN.md as before
      When ".claude/commands/aof/refine.md" is rendered
      Then its designer step says that on Approve each captured frame is named in DESIGN.md, and that on Later the page's link is named in DESIGN.md as awaiting approval

    Scenario: the refine-only steps are not in the design-system command
      When ".claude/commands/aof/design-system.md" is rendered with the practice on
      Then it holds none of refine's own designer-step text, and no instruction to write DESIGN.md
