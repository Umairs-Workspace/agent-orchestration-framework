@cli @work @work-stream @executable
Feature: aof work stop drains, then cancels
  In order that started work has one way to stop
  aof work stop asks the running start to drain, and a second request cancels the session in flight (229/ADR-006 §1)

  Rule: R1 · `aof work stop` drains first, and cancels on a second request

    Scenario: E1 · a first stop drains
      Given a start running on 229 with a build session in flight
      When I run "aof work stop 229"
      Then the build session in flight runs to its end
      And the start then halts as stopped, and starts no further session

    Scenario: E2 · a second stop cancels the session in flight
      Given a start running on 229 that has been asked to drain
      When I run "aof work stop 229" again
      Then the session in flight is cancelled
      And its run is settled as the existing stop settles it

    Scenario: a stop on a range drains every lane
      Given a start running on 228-230 with two items building in parallel lanes
      When I run "aof work stop 228-230"
      Then both sessions in flight run to their ends, and no new item starts

    Scenario Outline: stopping with no ref
      Given <running> on this node
      When I run "aof work stop"
      Then <outcome>

      Examples:
        | example | running                         | outcome                                                       |
        |         | one start, on 229               | the start on 229 is asked to drain                             |
        | E3      | two starts, on 228 and on 229   | it refuses with "stop-ambiguous", naming 228 and 229           |
        | E4      | no start                        | it answers "nothing to stop" and exits 0                       |

    Scenario: stop is listed in aof work's help
      When I run "aof work no-such-verb"
      Then the usage it prints names "aof work stop [<ref>]"
