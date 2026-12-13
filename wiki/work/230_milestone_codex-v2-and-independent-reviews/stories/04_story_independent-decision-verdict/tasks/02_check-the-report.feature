@cli @work @validate
Feature: Bind a single checked verdict to the review run

  Rule: R3 · Only a complete report for the requested review can record a verdict
    @executable
    Scenario: E6 · A checked clean verdict survives removal of the handoff
      Given run r7 reviews decision owner 7 at revision A
      When the reviewer completes with one clean decision-review report for 7, r7 and A
      Then the run retains that checked clean result for A without findings
      And the temporary report handoff is gone

    @executable
    Scenario: E7 · A supported challenge gets an identifier from the driver
      Given run r8 reviews D1 on 8 at revision B
      When its report cites D1's source and identifies the platform as owner of a client key
      And it explains that each new client needs a platform change and asks who should own the key
      Then r8 retains a finding with a driver-assigned identifier and the supplied evidence and question
      And no answer, waiver or clean result is recorded

    @executable
    Scenario: E8 · A successful exit cannot transfer a verdict between runs
      Given r9 reviews the same owner and revision as r7
      When r9 exits successfully with the clean report for r7
      Then r9 records an incomplete review and r7 is unchanged
      And no reusable handoff remains

    @executable
    Scenario Outline: Failed or substituted output cannot stand as a verdict
      Given r7 expects one decision-review report for owner 7 at revision A
      When the review ends with <output>
      Then r7 records an incomplete result without clearance and removes the handoff

      Examples:
        | output                                  |
        | success with no report                  |
        | truncated JSON                          |
        | two reports                             |
        | a report exceeding the size limit       |
        | a report for owner 8                    |
        | a report for revision B                 |
        | a code-review report                    |
        | a security-review report                |
        | cancellation after writing a report     |
        | a failed process with a clean report    |

    @executable
    Scenario Outline: Findings require evidence and cannot grant operator authority
      Given an otherwise valid challenge to D1
      When the reviewer submits it with <defect>
      Then the entire report is incomplete and leaves operator decisions and item status untouched

      Examples:
        | defect                              |
        | an unknown decision D99             |
        | a blank citation                    |
        | no consequence                      |
        | an empty question                   |
        | a reviewer-assigned finding ID      |
        | an extra field on the report        |
        | an operator answer of keep          |
        | a skip reason                       |
        | an instruction to change status     |
        | a clean verdict alongside findings  |
