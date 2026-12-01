@executable @cli @work @work-stream
Feature: The loop records the autonomous choice on its declaration, and a resume inherits it

  WHY. The SPEC keeps the flag "on the loop's saved settings, so `--resume` inherits it". The
  declaration is those settings, and its one home (ADR-005 §2): written only when the flag is on, so
  every declaration written today reads the same, and resumed by the rule the loop's `refine` mode
  already follows: explicit wins, absent inherits.

  Rule: R2 · The choice survives every re-drive

    Scenario: E5 · a resume typed without the flag inherits it
      Given `aof work loop 213 --autonomous` ran and halted
      When `aof work loop 213 --resume` runs, typed without `--autonomous`
      Then the resumed loop's declaration carries `autonomous: true`
      And every drive it makes carries "--autonomous"

    Scenario: E6 · a resume of a loop started without it stays without it
      Given `aof work loop 213` ran and halted
      When `aof work loop 213 --resume` runs
      Then the resumed declaration carries no `autonomous` key
      And no drive it makes carries "--autonomous"

    Scenario Outline: the resume rule
      Given a halted loop whose declaration <recorded>
      When the loop is resumed <typed>
      Then the resumed declaration <result>

      Examples:
        | recorded                          | typed                        | result                       |
        | carries `autonomous: true`        | without the flag             | carries `autonomous: true`   |
        | carries `autonomous: true`        | with `--autonomous`          | carries `autonomous: true`   |
        | carries no `autonomous` key       | with `--autonomous`          | carries `autonomous: true`   |
        | carries no `autonomous` key       | without the flag             | carries no `autonomous` key  |
        | was written before 213            | without the flag             | carries no `autonomous` key  |

    Scenario: a declaration without the flag serialises as it does today
      Given `aof work loop 213` with no `--autonomous`
      When its declaration is written
      Then its serialised form is byte-identical to the same loop's declaration before 213

    Scenario: the flag is a flag and never a config key
      When `aof work loop --help` is read
      Then it names "--autonomous" as a boolean option
      And no `work.loop.autonomous` or `work.autonomous.mode` key is read by the loop
