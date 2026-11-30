@executable @cli @work @validate
Feature: A decision counts only when it resolves to a complete entry for that very question

  WHY. A label is only as good as what it points at. The examples lane reads the item's
  `DECISIONS.md` through the story probe and resolves every `decided D<n>` against it; one that does
  not exist, is incomplete in 213/01's terms, or settles another token is
  `example-decision-unanchored`, and the build door refuses on it (ADR-003 §4).

  Background:
    Given `work.examples.enabled` is true
    And story 7/2 sits under milestone 7, whose folder holds the register

  Rule: R2 · A decision counts only when it resolves to a complete entry for that very question

    Scenario: E4 · a decision the register does not hold
      Given story 7/2's map holds "- Q1 · policy · decided D9 · How many days of arrears?"
      And milestone 7's register holds no D9
      When `aof work doctor 7/2 --json` runs
      Then it reports `example-decision-unanchored` at error, naming Q1 and D9
      And `aof work continue 7/2` refuses the build, naming the same code

    Scenario: E5 · a decision that settles another question
      Given story 7/2's map holds "- Q1 · policy · decided D2 · How many days of arrears?"
      And milestone 7's register holds a complete D2 whose Settles is "7/2 Q3"
      When `aof work doctor 7/2 --json` runs
      Then it reports `example-decision-unanchored`, naming Q1, D2 and the token "7/2 Q1"

    Scenario: E6 · a decision with nothing it rests on
      Given story 7/2's map holds "- Q1 · policy · decided D2 · How many days of arrears?"
      And milestone 7's register holds a D2 settling "7/2 Q1" with no Evidence line
      When `aof work doctor 7/2 --json` runs
      Then it reports `example-decision-unanchored`, naming Q1, D2 and "evidence"

    Scenario: a complete decision for the very question anchors
      Given story 7/2's map holds "- Q1 · policy · decided D2 · How many days of arrears?"
      And milestone 7's register holds a complete D2 settling "7/2 Q1"
      When `aof work doctor 7/2 --json` runs
      Then it reports no `example-decision-unanchored`
      And `aof work continue 7/2` succeeds in the scratch project

    Scenario Outline: where the register is read from
      Given <story> whose map cites "decided D1"
      And a complete D1 for it in <where>
      When `aof work doctor <ref> --json` runs
      Then the lane reports <finding>

      Examples:
        | story                     | ref | where                         | finding                           |
        | story 7/2 under milestone | 7/2 | milestone 7's DECISIONS.md    | no `example-decision-unanchored`  |
        | story 7/2 under milestone | 7/2 | the story's own folder only   | `example-decision-unanchored`     |
        | standalone story 9        | 9   | story 9's own DECISIONS.md    | no `example-decision-unanchored`  |

    Scenario: two entries with one id anchor neither
      Given story 7/2's map holds "- Q1 · policy · decided D2 · x"
      And milestone 7's register holds two headings "## D2 ·", each complete and settling "7/2 Q1"
      When `aof work doctor 7/2 --json` runs
      Then it reports `example-decision-unanchored`, naming Q1 and D2

    Scenario: FF-21302 — the map and the register accept the same decision ids
      Given the table of spellings "D1", "D12", "D0", "D01", "d1", "F1" and "D1 D2"
      When each is read as the register's id and as the map's `decided` pointer
      Then both accept exactly "D1" and "D12", and both refuse every other spelling

    Scenario: FF-21302 fails red when one side drifts
      Given a copy of `map.mjs` whose decision pattern also admits "D0"
      When the FF-21302 control compares it with the register's reader
      Then the control fails, naming "D0" and the side that admits it
