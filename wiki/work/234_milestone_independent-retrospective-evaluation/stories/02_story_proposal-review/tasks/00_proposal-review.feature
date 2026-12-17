@cli @work @validate @executable
Feature: Review proposals without losing dissent
  Rule: R1 · Review proposals without losing dissent
    Scenario: E1 · Combine duplicate changes and retain dissent
      Given several evaluations of the same correction including different interpretations
      When I inspect the proposals in a later session
      Then equivalent changes appear once with attribution and dissent intact
      And a different remedy remains distinguishable

    Scenario: E2 · Propose a repair or a new check through ordinary review
      Given a selected recommendation and a concrete project change
      When I propose it for a local lesson
      Then the ordinary proposal shows the exact change, original evidence and evaluation link
      And nothing is installed or executed

    Scenario: E3 · Require scoped guidance and preserve operator authority
      Given a judgement call or a transferable lesson
      When I prepare guidance for review
      Then project scope and limits remain visible and a separate AOF suggestion stays local
      And a model cannot overwrite a correction, replace a human draft or reopen a declined decision

    Scenario: E4 · Find the optional step at retrospective time
      Given a fresh Claude or Codex session
      When I follow the project retrospective procedure
      Then I can preview, opt in and review proposals or proceed with human feedback alone
