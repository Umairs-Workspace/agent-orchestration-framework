@manual @cli @design
Feature: A real milestone's mocks are drawn ahead of refine, approved and committed, and refine then starts from them

  WHY. The Artifact calls are the session's (198/ADR-003), so only a real run proves the subcommand
  draws on the canvas and that refine picks up what it left. Run it in this repository, with
  "work.ui.designSystem" naming the "AOF" system, on a scratch UI milestone promoted for the run
  (numbered, "not-started", no story) and archived after it. Record each scenario's evidence in this
  story's VERIFICATION.md.

  Rule: R2 · The operator settles what is drawn, and their approval decides what lands

    Scenario: the screens are settled, drawn on the milestone's page, and approved
      When the operator runs "/aof:design-system mocks <the milestone>" in an interactive session
      Then the session runs "aof design-system mocks target" first, and shows the screens it read from the SPEC before drawing
      And after the operator's correction it draws only the corrected list, on the milestone's page of the project canvas
      And it asks "Approve these mocks?" with the page's link, offering Approve, Revise and Later
      And on Approve the milestone's mocks/ holds the boards, a frame per board and a README naming the approval and any gap
      And the milestone's DESIGN.md is not written, its status is still "not-started", and no run was minted on it

    Scenario: a refined milestone is refused for real
      When the operator runs "/aof:design-system mocks 198"
      Then it stops before any Artifact call, naming the status "done", and nothing is drawn or written

  Rule: R3 · Refine starts from what `mocks` left

    Scenario: refine finds the approved import and draws nothing
      Given the page has not changed since the approval
      When "/aof:refine <the milestone>" reaches the designer step
      Then it draws nothing and asks no approval
      And DESIGN.md names each imported frame as its surface's conformance source of truth, and lists the import's gaps under "## Design-system gaps"
