@cli @adapter @design
Feature: An authenticated Claude session can return a versioned Design board to Codex

  Rule: R1 · A hosted draft is identified by a readable page and revision

    @uat
    Scenario: E1 · one board is drawn, revised in place and freshly read back
      Given the operator chooses a live project's existing Design System, canvas and draft page
      When local Codex launches Claude Code to draw one new board on that page and records its board identity and first published version
      And the operator asks from Codex for one visible text change to the same board
      Then both receipts identify the same canvas, page and board and distinct canvas versions
      And Codex inspects a fresh pull into an empty directory and finds the canvas index, the identified board with the revised text, the runtime and the installed system tokens
      And VERIFICATION.md records the CLI version, invocation, page link, both canvas versions, system version and the inspected files

    @manual
    Scenario: a transport that cannot complete the round trip stays unverified
      Given the candidate returns an unavailable tool, a local file or a link without a readable board revision
      When the probe is evaluated
      Then its evidence names the first failed operation
      And the live check stays open until a candidate passes E1
