@cli @work
Feature: A gate the runner refuses to start records no verdict
  In order that a stopped gate stays resumable and a green preflight is kept
  the regression gate must record nothing for a run that ran nothing, and a gate record that names no
  failing case must never stand in front of a named green run

  Rule: R1 · A runner's refusal to start writes no row and no test record

    @executable
    Scenario: E1 · a resume refused on load records nothing, and resumes once the load drops
      Given the newest row of 190's REGRESSION.md is `not-finished`, with 18 of 230 units unfinished
      When `aof work regression-gate 190 --resume` runs a program that prints `# refused - <load reason>` and runs no unit
      Then the gate is refused `regression-gate-runner-refused`, naming the reason and the run that can still be resumed
      And no row is appended and no test record is written
      And a later `--resume` re-runs exactly the 18 unfinished units and appends one green row

    @executable
    Scenario Outline: A refused line is not honoured when something ran
      When the gate's program prints `# refused - busy` beside <evidence>
      Then the run is recorded as a red row

      Examples:
        | evidence                                       |
        | a passing case                                 |
        | another failing case                           |
        | a failing case besides the refusal's own point |
        | a runner report in the gate's scratch folder   |

  Rule: R2 · A gate record that names no failing case never supersedes a named green run

    @executable
    Scenario Outline: The named green run is kept behind a gate record that names no failing case
      Given a named run that passed test/a.test.mjs on content K
      And a newer <gate> gate record on K
      Then reconciliation keeps the named run and nothing is due

      Examples:
        | gate                         |
        | not-finished                 |
        | red, naming no failing case  |

    @executable
    Scenario: A gate record that names a failing case still supersedes
      Given a named run that passed test/a.test.mjs on content K
      And a newer red gate record on K naming a failing case in test/a.test.mjs
      Then test/a.test.mjs is due
