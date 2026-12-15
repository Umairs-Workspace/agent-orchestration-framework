@cli @work @validate
Feature: Preserve the decision the reviewer actually saw

  Rule: R2 · Corrections preserve the earlier reasoning
    @executable
    Scenario: E4 · An operator correction supersedes an earlier choice
      Given D1 covers all matching loans
      When the operator clarifies that only the current page should be exported
      And the session records D2 superseding D1 with that answer as evidence
      Then I can inspect the original D1 and the attribution of D2
      And only D2 governs the current scope at close

    @executable
    Scenario: E5 · Revising an assumption reopens its review
      Given required decision review passed for a design choice assuming one visible page
      When that assumption changes to several pages with the same choice text
      Then the prior review no longer covers the current decision
      And acceptance waits for the required review

    @executable
    Scenario: E6 · Existing decisions keep their coverage
      Given a reviewed legacy register without assumption fields
      When I upgrade and resume without changing any decisions
      Then the existing review still covers the same revision

    @executable
    Scenario Outline: Attribution must survive validation
      Given a decision register with <problem>
      When I check the register
      Then the diagnostic identifies the affected decision and <missing>

      Examples:
        | problem                | missing                 |
        | an empty evidence list | missing evidence        |
        | no Taken field         | missing attribution     |
        | two D1 headings        | lack of a unique anchor |
