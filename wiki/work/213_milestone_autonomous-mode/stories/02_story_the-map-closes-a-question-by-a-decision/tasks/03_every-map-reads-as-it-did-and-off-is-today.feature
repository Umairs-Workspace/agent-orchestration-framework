@executable @cli @work @validate
Feature: Every map already written reads as it did, and off is still today

  WHY. Store compatibility: a map that never says `decided` must parse, judge and gate exactly as
  it did, and a project with the practice off reads no register at all (ADR-003 §5, §6; 134/FF-13403).

  Rule: R4 · Every map already written reads as it did

    Scenario: E9 · a delivered map parses to the same value
      When the map of story 193/00 is parsed before and after this change
      Then the two values are equal, each example gaining a null `decision`

    Scenario: the doctor's findings on a delivered stream do not move
      When `aof work doctor 193 --json` runs before and after this change
      Then the `example-*` findings are the same

    Scenario Outline: off reads no register
      Given `work.examples` is <setting>
      And story 7/2's map cites "decided D9", which no register holds
      When `aof work doctor 7/2 --json` runs and `aof work continue 7/2` is asked to build
      Then the doctor reports no `example-decision-unanchored`
      And the door does not refuse on the map
      And the story probe read no `DECISIONS.md`

      Examples:
        | setting             |
        | absent              |
        | `enabled: false`    |
        | `enabled: "true"`   |

    Scenario: no delivered map holds the new word in an earlier bracket
      When every `EXAMPLES.md` under the work tree is scanned for a bracketed "decided" before a line's final label
      Then none is found
