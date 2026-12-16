@cli @work @validate @executable
Feature: Review a contradiction and ask the operator
  Rule: R1 · Review a contradiction and ask the operator
    Scenario: E1 · Reopen an unchanged clause after clean review
      Given a clean connector review
      When a peer listing and failed call contradict manifest binding
      Then one independent review sees the evidence and asks the operator about the affected work

    Scenario: E2 · Require a current and reasoned operator answer
      Given a disputed clause
      When a caller skips, automates or submits an incomplete or stale answer
      Then the hold survives until a valid keep with evidence or return and reconciliation

    Scenario: E3 · Respect the attempt budget on resume
      Given a review has already spent an attempt
      When the owner resumes or repeats the report
      Then no duplicate question or replenished budget appears
