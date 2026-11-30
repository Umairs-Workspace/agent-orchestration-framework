@executable @cli @work @validate
Feature: The doctor judges the register, and no register is the normal state

  WHY. A register an operator audits must be trustworthy on its face: every entry complete, every id
  unique. A work doctor lane says so before anything is built on it (ADR-002 §5). Most items never
  have a register, and that is reported nothing.

  Rule: R3 · The doctor judges the register, and no register is the normal state

    Scenario: E5 · no register, no finding
      Given milestone 213 has no DECISIONS.md
      When `aof work doctor 213 --json` runs
      Then it reports no `decision-*` finding

    Scenario: E6 · an incomplete entry is an error
      Given milestone 213's DECISIONS.md holds a D3 with no Decision line
      When `aof work doctor 213 --json` runs
      Then it reports `decision-incomplete` at error, naming D3, "decision" and the file
      And the doctor is not healthy

    Scenario: a duplicated id is an error
      Given milestone 213's DECISIONS.md holds two headings "## D2 ·"
      When `aof work doctor 213 --json` runs
      Then it reports `decision-duplicate` at error, naming D2 once

    Scenario Outline: where the lane looks
      Given <item> with a DECISIONS.md holding an incomplete D1 in <folder>
      When `aof work doctor <ref> --json` runs
      Then it reports `decision-incomplete` <reported>

      Examples:
        | item                    | folder                     | ref   | reported            |
        | milestone 7             | the milestone's folder     | 7     | once, naming D1     |
        | story 7/2 under 7       | the milestone's folder     | 7/2   | once, naming D1     |
        | standalone story 9      | the story's own folder     | 9     | once, naming D1     |
        | story 7/2 under 7       | the story's own folder     | 7/2   | not at all          |

    Scenario: a complete register is silent
      Given milestone 213's DECISIONS.md holds D1 and D2, both complete
      When `aof work doctor 213 --json` runs
      Then it reports no `decision-*` finding

  Rule: R4 · A decision is never a person's answer

    Scenario: E7 · a decision does not answer a question
      Given story 7/2's map holds "- Q2 · business · open · May a member swap a book?"
      And milestone 7's register holds a complete D1 settling "7/2 Q2"
      When `aof work doctor 7/2 --json` runs
      Then Q2 is still reported open
      And no example of story 7/2 is read as `confirmed` or `stated`
