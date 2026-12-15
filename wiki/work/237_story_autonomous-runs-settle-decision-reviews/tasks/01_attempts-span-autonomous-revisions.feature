@cli @work @work-stream @finding-F-49
Feature: An autonomous run spends one attempt budget across the revisions it returns
  In order to stop an autonomous run that keeps drawing findings
  the loop must count every review in a chain of autonomous returns against one budget (D2, D3)

  Background:
    Given milestone 406 has decision review on and `aof work start 406 --autonomous` is running

  Rule: R1 · An autonomous loop returns each decision finding to refine and re-reviews within its attempts

    @executable
    Scenario: E2 · a clean third review admits build and no fourth review starts
      Given the decision-review step's budget is 3 attempts
      When r1 on revision A and r2 on revision B report findings and r3 on revision C is clean
      Then the loop drives build on 406
      And exactly three decision reviews are recorded on 406

    @executable
    Scenario: E3 · the review that spends the last attempt parks its finding for the operator
      Given the decision-review step's budget is 2 attempts
      When r1 on revision A reports F1 and r2 on revision B reports F4 on D4
      Then F4 is parked for the operator and no `return` answer is recorded for F4
      And the loop halts `decision-review-missing` saying 2 of 2 attempts are spent
      And the halt names `aof work questions`, both answer commands for F4 and `aof work drive decision-review 406 --skip-decision-review "<reason>"`

    @executable
    Scenario: E6 · a revision the operator returned starts its own count
      Given the run halted as in E3 with F4 parked
      When the operator answers `return` on F4 and refine supersedes D4 as revision C
      And `aof work resume 406` runs
      Then revision C is reviewed and that review counts 1 of 2 attempts

    @executable
    Scenario Outline: The budget is the step's own, else the configured ceiling
      Given <budget source> sets <attempts> attempts
      When every review in the chain reports a finding
      Then the loop launches <attempts> reviews and then halts with the last finding parked

      Examples:
        | budget source                        | attempts |
        | the decision-review step's budget    | 2        |
        | the configured ceiling with no step  | 3        |
