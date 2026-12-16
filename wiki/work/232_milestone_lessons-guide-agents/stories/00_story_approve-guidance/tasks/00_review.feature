@cli @work @validate @executable
Feature: Review guidance alongside a project check
  Rule: R1 · Review guidance alongside a project check
    Scenario: E1 · Approve one exact guidance revision and keep unstructured concerns open
      Given a first archive lesson and a separate explanation of the mechanical and judgement parts
      When the operator reviews a rule, question or evidence requirement and approves the exact revision
      Then only the reviewed content becomes eligible and a bare guidance concern remains open

    Scenario: E2 · Keep a verified check when guidance is deferred, approved or withdrawn
      Given one lesson already has a verified project check
      When guidance is proposed twice, deferred and approved, then withdrawn with a reason
      Then there is one guidance proposal and the original control and history still protect the lesson

    Scenario: E3 · Reject an altered instruction, changed lesson, hidden action or driven decision
      Given a proposed or approved instruction
      When the proposal or lesson changes, a driven caller decides, or a draft carries a command
      Then no unreviewed instruction can become active and no project code runs
