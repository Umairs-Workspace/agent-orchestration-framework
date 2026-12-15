@cli @work @work-stream @bug @finding-F-48
Feature: The loop records its declaration when it starts, so every halt can be resumed
  In order that the resume line a halt prints always works
  the loop must record its declaration before its first act (D4)

  Rule: R3 · Any halt can be resumed with the start's own flags

    @executable
    Scenario: E9 · a halt at the decision gate before refine resumes with the original flags
      Given `aof work start 406 --autonomous --level L2` halted at the decision gate before any refine run
      When `aof work resume 406` runs
      Then it does not refuse `resume-not-started`
      And it continues the same loop run id, autonomous, at L2

    @executable
    Scenario: E10 · the resume line printed by a decision answer continues the loop
      Given `aof work start 406` halted at the decision gate with F1 parked before any refine run
      When the operator answers F1 and the answer prints `aof work resume 406`
      And that line runs
      Then the loop continues on 406 under its original loop run id

    @executable
    Scenario: E11 · a halt on a parked plan approval before the first phase run resumes
      Given `aof work start 406` halted on a parked plan approval before any phase run
      When `aof work resume 406` runs after the approval
      Then the loop continues on 406 under its original loop run id

    @executable
    Scenario: E12 · a halt recorded before this change still names the start line
      Given 406 has run records from a halt that carried no loop declaration
      When `aof work resume 406` runs
      Then it refuses `resume-not-started` and names `aof work start 406`

    @executable
    Scenario Outline: The start record carries every flag the start was given
      When `aof work start 406 <flags>` halts before its first phase run
      Then `aof work resume 406` continues with <restored>

      Examples:
        | flags                        | restored                              |
        | --autonomous                 | autonomous on                         |
        | --level L1                   | level L1                              |
        | --refine whole_item          | a whole-item refine drive             |
        | --supervised                 | a supervised declaration              |
        | --thinking refine=high       | refine sessions at high effort        |
        | (none)                       | the configured level and cap          |

    @executable
    Scenario: A resume records no second start
      Given `aof work start 406` recorded its start and halted
      When `aof work resume 406` runs and halts again
      Then 406 holds exactly one `loop-start` run for that loop run id
