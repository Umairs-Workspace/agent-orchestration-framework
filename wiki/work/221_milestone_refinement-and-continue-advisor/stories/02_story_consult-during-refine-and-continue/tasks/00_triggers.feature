@executable @cli @assets @work-stream
Feature: Consult once for a material autonomous decision

  Rule: R1 · Consult once for a material autonomous decision

    Scenario: E1 · Resolve a refinement boundary
      Given two readings of a source change which story owns a requirement
      When the parent reaches that boundary during autonomous refine
      Then it consults once with the question, competing readings and evidence and checks the cited source

    Scenario: E2 · Consult on the same red after retry
      Given a continue run sees the same failing check after one attempted correction
      When the parent must choose how to proceed
      Then it consults once on this failure and records what it verified

    Scenario: E3 · Reuse a recorded decision on resume
      Given a decision already records the consultation and checked evidence
      When a resumed run encounters the same decision without new evidence
      Then it uses the record without a second consultation

    Scenario Outline: Trigger only at a named point
      Given the parent is in <phase> and encounters <decision>
      When it follows the installed procedure
      Then it makes <calls> advisor calls for that decision

      Examples:
        | phase | decision | calls |
        | refine | competing acceptance criteria | one |
        | refine | whether to park a story | one |
        | continue | code cannot satisfy the written contract | one |
        | continue | ADRs leave a design choice open | one |
        | continue | first red with an obvious fix | zero |
        | refine | wording with identical acceptance | zero |
