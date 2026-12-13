@cli @work @work-stream @executable
Feature: An approval waits for a person
  In order that an irreversible step never runs on a model's say-so
  the loop puts an approve step to the operator through its ask, parks until the answer, and never settles it itself (229/ADR-003 §2)

  Background:
    Given milestone 229 whose plan holds "approve" before "verify", with the reason "the migration drops a table"
    And every story of 229 is reviewed

  Rule: R3 · An approval is a human gate that parks the run until a person answers

    Scenario: E6 · the loop asks, with the plan's reason, and parks
      When the loop reaches the approve step
      Then it posts the ask "Approve verify for 229?" with the reason "the migration drops a table" and the options Approve and Reject
      And the run parks, and no verify session starts

    Scenario: E7 · Approve resumes the run and is recorded
      Given the loop is parked on that approval
      When the operator answers Approve with "aof work answer"
      Then the approve run is recorded as answered Approve, with who answered and when
      And the loop runs verify on 229

    Scenario: E8 · Reject halts the item
      Given the loop is parked on that approval
      When the operator answers Reject
      Then the loop halts as "approval-refused", naming 229 and the step
      And verify does not run

    Scenario: E9 · --autonomous does not settle an approval
      Given the loop was started with "--autonomous"
      When the loop reaches the approve step
      Then it posts the same ask to the operator and parks
      And no session decides it

    Scenario: an approval placed before build waits before any build
      Given a story whose plan holds "approve" before "build", with "build" marked irreversible
      When the loop has finished refine
      Then it asks "Approve build for <story>?" and starts no build session until it is answered

    Scenario: the approval is shown where open asks are listed
      Given the loop is parked on that approval
      When I run "aof work questions"
      Then it lists the approval for 229, its reason, and the "aof work answer" line that replies to it
