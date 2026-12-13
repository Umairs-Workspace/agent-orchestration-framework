@cli @work @work-stream
Feature: Answer the current finding through the existing question channel

  Rule: R2 · The operator answers one finding at a time, even in autonomous mode
    @executable
    Scenario: E4 · The first answer unlocks the second question
      Given an autonomous review r7 of 7 at revision A has ended with F1 and F2
      When I run "aof work questions"
      Then the live owner offers only F1 with its decision, citation, impact, question and answer instructions
      When I use the displayed "aof work answer 7" command to keep F1 because the bridge expires in May
      Then the reason is recorded against F1 and only F2 is answerable
      And neither the reviewer nor the autonomous session answers for me

    @executable
    Scenario: E5 · An interruption before acknowledgement preserves the parked answer
      Given F1 is kept and F2 is parked on 7 after the loop stopped
      And my answer returning F2 has been delivered but acknowledgement was interrupted
      When a new process runs "aof work resume 7" and delivery repeats
      Then F2 has one recorded return and F1 retains its reason
      And the original report is intact and neither question opens again
      And no reviewer starts while the revision is unchanged

    @executable
    Scenario: E6 · A late answer cannot settle the next finding
      Given F1 is settled and F2 is now waiting on 7
      When an answer addressed to F1 arrives again
      Then F1 retains its first answer and F2 remains answerable
      And no revision or clearance is requested on the strength of the replay

    @executable
    Scenario Outline: An invalid delivery cannot decide for the operator
      Given F2 of r7 on revision A is waiting for an answer
      When the channel receives <delivery>
      Then no disposition is recorded for F2 and the current obligation remains visible
      And the operator can see why the answer did not apply

      Examples:
        | delivery                                  |
        | a keep with a whitespace-only reason      |
        | an ambiguous keep and return              |
        | an answer for another workspace           |
        | an answer for the same ID on another run  |
        | an answer after A has changed             |
        | a skip request in the answer text         |

    @executable
    Scenario Outline: Restart recovers the current position
      Given F1 is kept and delivery of F2 was interrupted <point>
      When I restart the coordinator and inspect "aof work questions"
      Then I see <position> and the original reason for F1 remains on the owner
      And no duplicate review, question or answer is created

      Examples:
        | point                                      | position                       |
        | before the question was published          | one open F2                    |
        | after parking but before any answer         | one answerable F2              |
        | after persisting the final answer           | no open question for this pass |
