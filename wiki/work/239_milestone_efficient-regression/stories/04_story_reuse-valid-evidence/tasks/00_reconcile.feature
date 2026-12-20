@cli @work @validate
Feature: Reconcile prior local and CI passes
  Rule: R1 · Require complete evidence while retaining valid passes
    @executable
    Scenario: E1 · A tracked change affects one reader
      Given two independently mapped readers with passing records
      When I change one reader and request verification
      Then I see the provenance of the retained result and only the affected check is due
      And acceptance waits for that check and all separate approvals

    @executable
    Scenario: E2 · Reject invalid evidence
      Given a changed shared input, runner or policy, a later failure or an incomplete result
      When I reconcile the current inventory
      Then no invalidated pass can settle the obligation
      And only independently trusted CI evidence matching inputs, environment and inventory can count

    @executable
    Scenario: E3 · Count passes beside a deliberate skip
      Given a suite whose run passed with one deliberately skipped case
      When I reconcile the current inventory
      Then its passed cases count as evidence and the skipped cases are named beside them
      And a run of nothing but skips, or a failure beside a skip, counts nothing
