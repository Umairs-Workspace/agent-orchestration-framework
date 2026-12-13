@cli @work @work-stream @executable
Feature: Old run records read as build
  In order that history recorded under the old word still resumes and reports correctly
  run records keep phase "continue" as written, and every reader translates it through one table (229/ADR-007 §3, §5)

  Rule: R3 · A run recorded before the rename is read as `build`

    Scenario: E9 · a loop declared before the rename resumes at its build step
      Given a halted loop on 229/03 whose declaration and runs were written with phase "continue"
      When I run "aof work resume 229/03"
      Then the loop resumes at the build step
      And the new runs it mints carry phase "build"

    Scenario: E10 · the execution record credits old runs to build-to-green
      Given milestone 228's runs, recorded with phase "continue"
      When I run "aof work controls record 228 --json"
      Then those runs are credited to "loop:build-to-green"

    Scenario: E11 · observe reports old runs under build
      Given milestone 228's runs, recorded with phase "continue"
      When I run "aof work observe 228 --json"
      Then those runs are reported under the phase "build"

    Scenario: E12 · reading never rewrites a run record
      Given milestone 228's run record files
      When I run "aof work run-status 228", "aof work controls record 228" and "aof work observe 228"
      Then every run record file is byte-identical to before, still saying "continue"

    Scenario Outline: the other readers translate an old phase
      Given a run on 228/00 recorded with phase "continue"
      When <reader> reads it
      Then it reads the phase as "build"

      Examples:
        | reader                                            |
        | "aof work run-status 228/00"                      |
        | the acceptance gate's code-review owed check      |
        | the mesh presence line for 228/00                 |
        | the episodic memory index                         |
