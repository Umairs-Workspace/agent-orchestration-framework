@cli @work @validate
Feature: Explain what changed since the decision review

  Rule: R3 · Review follows decision content and cannot disappear with damaged records
    @executable
    Scenario: E7 · Recording an answer and reordering entries preserve the revision
      Given a review covers D1 and D2
      When I swap their positions, convert LF to CRLF and record a reason for keeping D1
      Then the revision and both member hashes are unchanged
      And the evidence still covers both decisions

    @executable
    Scenario: E8 · A new rationale invalidates a review even when IDs match
      Given a review covers ADR-001, D1 and D2
      When I change only D1's Why from "lower latency" to "lower cost"
      Then the revision changes and the comparison identifies only D1 as edited
      And the old review no longer covers this revision

    @executable
    Scenario: E9 · A missing register cannot grant an exemption
      Given D1 in DECISIONS.md was the only reviewed decision
      When I delete the register and compare against the last reviewed membership
      Then the result identifies D1 as missing and the old review cannot clear the owner
      And a repeated check still reports the loss

    @executable
    Scenario Outline: Compare meaningful content independently of record maintenance
      Given a reviewed revision containing ADR-001, ADR-002 and D1
      When I change only <part>
      Then the comparison reports <difference>

      Examples:
        | part                                     | difference                 |
        | the decision text in ADR-001             | ADR-001 edited             |
        | the alternatives in ADR-002              | ADR-002 edited             |
        | the question in D1's heading             | D1 edited                  |
        | the Settles target in D1                 | D1 edited                  |
        | the chosen option in D1                  | D1 edited                  |
        | an Evidence pointer in D1                | D1 edited                  |
        | the ID of D1 to D5                       | D1 removed and D5 added    |
        | the register by removing ADR-002         | ADR-002 removed            |
        | the position of ADR-002                  | no difference              |
        | item status or a run timestamp           | no difference              |
        | the diagram under ADR-001                | no difference              |
        | the fitness table outside the ADRs       | no difference              |
        | the recorded review disposition          | no difference              |

    @executable
    Scenario Outline: Ambiguous or unreadable input cannot clear review
      Given <input> in the owner's decision documents
      When I determine review eligibility
      Then the result identifies <problem> and grants neither coverage nor a first-empty exemption

      Examples:
        | input                                       | problem                    |
        | two ADR-001 headings                        | duplicate ADR-001          |
        | two D1 headings                             | duplicate D1               |
        | D1 without an Evidence pointer              | incomplete D1              |
        | a malformed decision heading as sole entry  | malformed register         |
        | unreadable ARCHITECTURE.md                  | unreadable architecture    |
        | unreadable DECISIONS.md                     | unreadable register        |
        | loss of the only previously reviewed ADR    | missing ADR                |
