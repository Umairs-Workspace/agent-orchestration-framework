@cli @work @work-stream @executable
Feature: aof work resume picks up whatever was started
  In order that started work has one way to resume, whether it was an item or a range
  aof work resume clears the stop, settles stranded runs and resumes the last declaration of that start (229/ADR-006 §2)

  Rule: R2 · `aof work resume` picks up whatever was started, a range or an item

    Scenario: E5 · a range resumes without re-running a finished member
      Given a start over 228-230 that halted after 228 was done and while 229 was building
      When I run "aof work resume 228-230"
      Then the range's declaration is resumed
      And 229 resumes its loop, and 228 is not driven again

    Scenario: E6 · a stopped item resumes
      Given a start on 229/03 that was stopped
      When I run "aof work resume 229/03"
      Then the stop request is cleared
      And 229/03's loop resumes from its last declaration

    Scenario: E7 · --reclaim settles a dead start's runs at once
      Given a start on 229 whose loop process is gone, leaving two runs running on this node
      When I run "aof work resume 229 --reclaim"
      Then both runs are settled at once, without waiting out the heartbeat window
      And the start resumes

    Scenario: E8 · --hand-off asks the supervisor and starts nothing here
      Given a supervised start on 229 that halted
      When I run "aof work resume 229 --hand-off"
      Then a resume request for 229 is written for the supervisor
      And no session starts in this process

    Scenario Outline: resuming with no ref
      Given <resumable> on this node
      When I run "aof work resume"
      Then <outcome>

      Examples:
        | example | resumable                          | outcome                                                    |
        | E9      | one stopped start, on 229          | the start on 229 resumes                                   |
        |         | two stopped starts, on 228 and 229 | it refuses with "resume-ambiguous", naming 228 and 229     |
        |         | no stopped start                   | it answers "nothing to resume" and exits 0                 |

    Scenario: a start that is still running is not resumed
      Given a start on 229 that is still running
      When I run "aof work resume 229"
      Then it refuses with "resume-running"

    Scenario: resume on an item with no start points at run-retry
      Given no start on 19, and a retryable failed run on 19
      When I run "aof work resume 19"
      Then it refuses with "resume-not-started", naming "aof work run-retry 19"
