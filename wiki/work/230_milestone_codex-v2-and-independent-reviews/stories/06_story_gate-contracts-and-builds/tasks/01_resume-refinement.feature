@cli @work @work-stream
Feature: Continue a checkpoint without replaying the cascade

  Rule: R2 · Resume continues only unfinished work covered by current evidence
    @executable
    Scenario: E4 · A restart continues with the next unfinished story
      Given the review of A cleared for 7 and autonomous refine with --all finished 7/01
      When I restart and run "aof work resume 7" with only 7/02 remaining
      Then refinement continues once at 7/02 in the recorded mode
      And Decide is not repeated and the delivered files of 7/01 remain byte-identical
      And reassessment at refine close and the later build reuse the same owner evidence

    @executable
    Scenario: E5 · A new choice during formulation pauses its dependents
      Given the review cleared D1 on 7 and the contract for 7/01 is delivered
      When formulation records D2 before the next dependent contract is written
      Then the writer waits for review of the set containing D1 and D2
      And the old verdict remains attached to D1's original revision
      When that set clears
      Then only the remaining work continues and the delivered contract is intact

    @executable
    Scenario: E6 · Concurrent children share one parent review
      Given 7/01 and 7/02 reach the same outstanding revision of 7 concurrently
      When the loop schedules their review
      Then only 7 spends one attempt and both children wait on that operation
      And a checked clean report lets both continue without independent child reviews

    @executable
    Scenario Outline: Re-entry follows the recorded position
      Given refine of 7 stopped before its next contract with <evidence>
      When I resume the original scope from a new process
      Then <effect>
      And the checkpoint retains the prior attempt history

      Examples:
        | evidence                             | effect                                                     |
        | all choices kept with reasons        | the remaining writer starts once without another review     |
        | a reasoned skip of this revision     | the remaining writer starts once and the skip stays visible |
        | one returned choice and one open ask | the open question precedes any revision or contract         |
        | all replies and a returned decision  | refine supersedes only that choice before a fresh review    |
        | an incomplete report with budget     | a fresh review precedes any writer                          |
        | a clean report for a prior revision  | current review is still required before writing             |
        | a reviewer still running             | work waits for that review without a duplicate launch       |
