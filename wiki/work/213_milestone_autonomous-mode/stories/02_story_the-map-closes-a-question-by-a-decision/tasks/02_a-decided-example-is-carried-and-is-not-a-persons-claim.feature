@executable @cli @work @validate
Feature: A decided example is carried into the contract, and is not a person's claim

  WHY. A decided example is agreed behaviour, so the contract must carry it exactly as a confirmed,
  stated or researched one; but nobody answered it, so the doctor must never ask a person to stand
  behind it (ADR-003 §3, ADR-002 §6).

  Rule: R3 · A decided example is carried into the contract, and is not a person's claim

    Scenario: E7 · a decided example the contract leaves out
      Given story 7/2's map holds "- E3 · 5 loans out, 1 returned and 1 borrowed in one visit: issued [decided D2]"
      And no Scenario of story 7/2 is titled with E3 and no Examples row is headed E3
      When `aof work doctor 7/2 --json` runs
      Then it reports `example-untraced`, naming E3

    Scenario: a decided example the contract carries
      Given story 7/2's map holds "- E3 · … [decided D2]" with a complete D2 settling "7/2 E3"
      And a Scenario of story 7/2 is titled "E3 · a swap in one visit is issued"
      When `aof work doctor 7/2 --json` runs
      Then it reports neither `example-untraced` nor `example-decision-unanchored` for E3

    Scenario: E8 · a decision is not a claim a person must stand behind
      Given a map whose only non-proposed example is labelled "[decided D2]"
      When the map is asked for the claims a person must stand behind for story "7/2"
      Then it answers none

    Scenario: the map lists every line that cites a decision, in line order
      Given a map with example E2 labelled "[decided D1]", question Q1 in state "decided D1" and question Q2 in state "decided D3"
      When the map is asked for its decision claims
      Then it answers E2 citing "D1", Q1 citing "D1" and Q2 citing "D3", each with its line number, in line order

    Scenario Outline: an example's label names exactly one decision, at the end of the line
      Given a rule holding "- E1 · some outcome <label>"
      When the map is parsed
      Then the line's malformed reason is <reason>

      Examples:
        | label                   | reason           |
        | [decided D2]            | none             |
        | [decided D0]            | "bad-provenance" |
        | [decided F2]            | "bad-provenance" |
        | [Decided D2]            | "bad-provenance" |
        | [decided D2] [proposed] | "bad-provenance" |
        | [decided]               | "bad-provenance" |

    Scenario: a decision id is never an answer token
      When the token reader reads "7/2 D1 · Is this decision right?"
      Then it answers no token
