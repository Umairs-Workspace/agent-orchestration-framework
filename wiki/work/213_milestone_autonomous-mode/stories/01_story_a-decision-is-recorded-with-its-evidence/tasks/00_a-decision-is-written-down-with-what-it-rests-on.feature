@executable @cli @work @validate
Feature: A decision is written down with what it rests on

  WHY. The operator must be able to audit afterwards what an autonomous run decided for them, and
  why (SPEC Objective). Each decision is a `## D<n> ·` entry in the item's `DECISIONS.md` with five
  fields, read by one pure reader in contracts that every consumer imports (ADR-002 §2, §3). A
  decision with nothing to point at is not a decision: that question blocks its story instead
  (operator, 213/01 Q1).

  Rule: R1 · A decision taken for the operator is written down with what it rests on

    Scenario: E1 · a complete entry
      Given a register holding:
        """
        ## D1 · May a member swap a book in the same desk visit?
        - **Settles:** 7/2 Q2
        - **Decision:** yes, a swap at the desk is one visit
        - **Evidence:** SPEC.md#scope; session 4f2a9c1e 2026-11-29T10:00:00Z
        - **Why:** the SPEC counts loans per visit, and the operator said a swap is not a new loan
        - **Taken:** run 20261129T100000000Z-0000
        """
      When the register is read
      Then D1 is complete, settles "7/2 Q2", and has the evidence pointers "SPEC.md#scope" and "session 4f2a9c1e 2026-11-29T10:00:00Z"

    Scenario: E2 · no evidence, incomplete
      Given the same entry with no Evidence line
      When the register is read
      Then D1 is incomplete, missing "evidence"

    Scenario: E3 · no taken, incomplete
      Given the same entry with no Taken line
      When the register is read
      Then D1 is incomplete, missing "taken"

    Scenario: E8 · "nothing bore on it" is not evidence
      Given the same entry whose Evidence is "none — nothing in the record bore on it"
      When the register is read
      Then D1 is incomplete, missing "evidence"

    Scenario Outline: each field is required
      Given the same entry with its <field> line <written>
      When the register is read
      Then D1 is <state>

      Examples:
        | field    | written                   | state                           |
        | Settles  | removed                   | incomplete, missing "settles"   |
        | Decision | removed                   | incomplete, missing "decision"  |
        | Decision | left with nothing after it | incomplete, missing "decision" |
        | Why      | removed                   | incomplete, missing "why"       |
        | Evidence | "none"                    | incomplete, missing "evidence"  |
        | Evidence | "SPEC.md#scope;"          | complete, one pointer           |
        | Evidence | " ; "                     | incomplete, missing "evidence"  |

  Rule: R2 · One id names one decision

    Scenario: E4 · a duplicated id resolves to neither
      Given a register with two headings "## D2 ·", each complete
      When the register is read
      Then D2 resolves to no entry
      And the reader reports D2 as duplicated

    Scenario Outline: the id grammar
      Given a register whose heading is "## <id> · a question"
      When the register is read
      Then the heading <reads>

      Examples:
        | id    | reads                     |
        | D1    | as entry D1               |
        | D12   | as entry D12              |
        | D0    | as no entry               |
        | D01   | as no entry               |
        | d1    | as no entry               |
        | F1    | as no entry               |

    Scenario: the reader is pure and total
      When the reader reads the empty text, a text with CRLF line ends, an unclosed comment and a text with no heading
      Then each read returns a value and throws nothing
      And the CRLF text reads to the same value as its LF form
      And `decision-record.mjs` imports nothing outside contracts and reads no disk
