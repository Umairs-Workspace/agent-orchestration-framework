@cli @work @work-stream
Feature: Recover a review without starting the rest of the plan

  Rule: R1 · Recovery runs only the outstanding review within the owner's budget
    @executable
    Scenario: E1 · The printed remedy clears the pause and hands back the unfinished work
      Given interactive refine of 7 closed its run at revision A before writing contracts
      And the handoff lists 7/02 and 7/03 as unfinished
      When a new process runs "aof work drive decision-review 7" and receives a checked clean report for A
      Then the owner records one review of A with the selected reviewer
      And I see how to continue refinement of the remaining scope
      And no contract, build or verification starts
      And repeating the command reports clearance without spending another attempt

    @executable
    Scenario: E2 · A fresh process spends only the remaining attempt
      Given standalone 8 has a two-attempt plan and a malformed first report for D1
      When I restart and run "aof work drive decision-review 8"
      Then the same selection starts one fresh reviewer on attempt 2
      And its checked clean result clears D1 while the incomplete attempt remains visible

    @executable
    Scenario: E3 · An exhausted review stops with a usable remedy
      Given both attempts for 7 at revision A ended incomplete
      When I run "aof work resume 7" after a restart
      Then I see the outstanding reason, 2 of 2 attempts spent and an operator recovery command
      And repeating resume or direct recovery starts no reviewer or build
      And the original attempts remain recorded

    @executable
    Scenario Outline: Recovery respects existing work on the owner
      Given the checkpoint on 7 has <state>
      When another process runs "aof work drive decision-review 7"
      Then I see <next>
      And the command spends no additional attempt and starts no build

      Examples:
        | state                              | next                                        |
        | a concurrent reviewer on A         | the active operation on 7                   |
        | a waiting finding                 | the question and how to answer it on 7      |
        | a parked finding                  | the question and how to answer it on 7      |
        | a paused loop with answers ready  | how to resume its original scope            |
        | an unreadable decision register   | which register needs repair                 |
