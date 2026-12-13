@cli @work @work-stream
Feature: Recover a missing code review from the acceptance message

  Rule: R2 · The printed review command must identify the current build before launch
    @executable @bug @finding-R1
    Scenario: E4 · The suggested command binds the review to B2 after restart
      Given acceptance of 7/2 reports code-review-missing for recorded build B2
      When I run the printed "aof work drive review 7/2" in a fresh process without a handoff
      Then a fresh reviewer gets 7/2, B2's run ID, its complete before..after change ID and the review run's own ID
      And the supplied diff or snapshot command reproduces B2's change
      And a matching clean report lets me retry acceptance without rebuilding or skipping review

    @executable
    Scenario: E5 · An old build without a baseline needs a new capture
      Given B4 is the latest build recorded with the historical phase "continue" and lacks its starting tree
      When I request direct review with a clean checkout
      Then AOF explains how to capture a new build and leaves B4 unchanged
      And it starts no review run or reviewer session

    @executable
    Scenario: E6 · A hand-built story can still use hand review
      Given I built 7/4 myself without a recorded build and settings require code review
      When a hand review records a clean verdict on its own run with "--reviewed clean"
      Then acceptance recognises that review without requiring a build ID

    @executable
    Scenario Outline: No paid review starts on an unprovable change
      Given a recorded build for 7/2 and <problem>
      When I request review of 7/2
      Then the refusal identifies <remedy>
      And no review run or model starts and no checkout diff substitutes for the capture

      Examples:
        | problem                                  | remedy                                     |
        | another clone lacks the ending tree      | use the owning checkout or capture again   |
        | the sealed implementation has changed    | capture a new build                        |
        | a newer unfinished build                 | complete the current build                 |
        | a --review handoff for an older build    | recover the current build                  |
        | a --review handoff for another node's run | recover the owning node's build            |
        | a --review handoff with a different base | recover the current change                 |

    @executable
    Scenario: A valid handoff and direct recovery identify the same change
      Given B2 is sealed and the loop supplied its matching review handoff
      When I compare a review using that handoff with direct recovery after restart
      Then both reviewers see the same build ID, tree pair, paths and prior Blockers
      And each receives its own review run ID

    @executable
    Scenario Outline: The same recovery works for each source of the obligation
      Given only <source> requires code review of the completed build
      When I run the suggested command with a fresh <runtime> reviewer returning a matching clean report
      Then the current build passes code review on the next acceptance attempt

      Examples:
        | source                         | runtime |
        | work.agents.codeReview         | Claude  |
        | work.agents.codeReview         | Codex   |
        | the originating loop run       | Claude  |
        | the originating loop run       | Codex   |
        | a required code-review step    | Claude  |
        | a required code-review step    | Codex   |

    @manual
    Scenario: The printed command works in live Claude and Codex sessions
      Given a disposable story on each runtime built with review deferred
      When I restart AOF and run the exact remedy printed at acceptance
      Then the observed launch and report agree on story, build, change and fresh review run
      And a clean pass survives a status-only change and permits acceptance
      But in a second trial editing a reviewed file before acceptance leaves review owed
