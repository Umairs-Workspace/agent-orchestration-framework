@executable @cli @work @validate
Feature: A recorded decision closes a question the operator owns

  WHY. An autonomous refine settles a policy question without asking (SPEC), so the map needs a
  closer that is neither a person's answer nor a default: a recorded decision, cited by its id
  (ADR-003 §1, §2). A default still closes nothing gated.

  Rule: R1 · A decision closes a question the operator owns

    Scenario: E1 · a decision closes a policy question
      Given a map holding "- Q1 · policy · decided D2 · How many days of arrears before we chase?"
      When the map is asked which questions are still open
      Then it does not answer Q1

    Scenario: E2 · a decision closes a fact too
      Given a map holding "- Q1 · domain · decided D2 · What notice must a landlord give?"
      When the map is asked which questions are still open
      Then it does not answer Q1

    Scenario: E3 · a default still closes nothing the operator owns
      Given a map holding "- Q1 · policy · defaulted ADR-004 · How many days of arrears before we chase?"
      When the map is asked which questions are still open
      Then it answers Q1

    Scenario Outline: what closes a question depends on who owns it
      Given a map holding one question of class "<class>" in state "<state>"
      When the map is asked which questions are still open
      Then the question is <listed>

      Examples:
        | class     | state             | listed     |
        | policy    | decided D2        | not listed |
        | business  | decided D2        | not listed |
        | domain    | decided D2        | not listed |
        | technical | decided D2        | not listed |
        | policy    | answered          | not listed |
        | policy    | researched F2     | listed     |
        | business  | defaulted ADR-004 | listed     |
        | domain    | researched F2     | not listed |
        | domain    | defaulted ADR-004 | listed     |

    Scenario Outline: the state names exactly one decision
      Given a map whose Questions section holds "- Q1 · policy · <written> · x"
      When the map is parsed
      Then question Q1 has state "<state>" and pointer <pointer>
      And its malformed reason is <reason>

      Examples:
        | written       | state   | pointer | reason      |
        | decided D2    | decided | "D2"    | none        |
        | decided D12   | decided | "D12"   | none        |
        | decided       | open    | null    | "bad-state" |
        | decided D0    | open    | null    | "bad-state" |
        | decided D02   | open    | null    | "bad-state" |
        | decided F2    | open    | null    | "bad-state" |
        | decided D2 D3 | open    | null    | "bad-state" |
        | Decided D2    | open    | null    | "bad-state" |

    Scenario: the map stays pure and imports nothing
      When `map.mjs` is read
      Then it holds no import statement
      And parsing the same text twice gives the same value
