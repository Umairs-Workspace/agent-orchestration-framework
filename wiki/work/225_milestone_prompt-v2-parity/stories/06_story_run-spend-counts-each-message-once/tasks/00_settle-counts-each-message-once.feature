@cli @work @work-stream
Feature: A run's spend is stamped from each message once
  In order that a run's recorded tokens and cost are what the run spent, and not a multiple of it,
  the settle-time ingest counts the rows that repeat one message's usage as that one message,
  by its message id, across the session's whole transcript tree

  Rule: R1 · A message's usage is counted once in every token bucket, however many rows repeat it, and the cost with them

    @executable
    Scenario: E1 · one message written as three rows is one turn and one count
      Given a running run whose session transcript holds one message written as 3 rows (thinking, text, tool_use) under one message id, each row carrying 260 output tokens
      When the run settles
      Then its spend records 260 output tokens and 1 turn

    @executable
    Scenario: E4 · every bucket is taken once per message, and the cost is priced from those
      Given a running run whose session transcript holds one message written as 3 rows, each carrying input 2, cache read 40,000, cache create 1,000 and output 260
      When the run settles
      Then its spend records input 2, cache read 40,000, cache create 1,000 and output 260
      And its cost is the price of those four buckets at the current price table

    @executable
    Scenario Outline: Each bucket is counted once however many rows repeat it
      Given a running run whose session transcript holds one message written as <rows> rows, each carrying <field> of 40
      When the run settles
      Then its spend records <bucket> of 40

      Examples:
        | rows | field                       | bucket      |
        | 2    | output_tokens               | output      |
        | 5    | input_tokens                | input       |
        | 3    | cache_read_input_tokens     | cacheRead   |
        | 3    | cache_creation_input_tokens | cacheCreate |

    @executable
    Scenario: Two messages are two counts, whatever their rows
      Given a running run whose session transcript holds message A as 2 rows of 100 output tokens and message B as 3 rows of 50
      When the run settles
      Then its spend records 150 output tokens and 2 turns

    @executable
    Scenario: E3 · a row with usage but no message id is its own message
      Given a running run whose session transcript holds 2 rows of 30 output tokens each and no message id
      When the run settles
      Then its spend records 60 output tokens and 2 turns

    @manual
    Scenario: E2 · story 00's session prices at what its messages spent
      Given a scratch run on this MacBook whose session is a copy of transcript 8b19308b, story 225/00's build
      When the run settles
      Then its spend records about 23,960 output tokens and 37 turns, priced at about $2.06
      And not the 82,119 output tokens and about $5.78 its 101 rows add up to

  Rule: R2 · Tool calls are still counted per tool_use block

    @executable
    Scenario: E5 · three tool calls in one message are three tool calls and one turn
      Given a running run whose session transcript holds one message written as 3 rows, each holding one tool_use block, under one message id
      When the run settles
      Then its spend records 3 tool calls and 1 turn

  Rule: R3 · Across a session's whole transcript tree, each message id counts once

    @executable
    Scenario: E6 · a parent and a subagent transcript are counted message by message
      Given a running run whose session has a parent transcript of 4 messages and one subagent transcript of 4 messages, each message written as 2 rows of 10 output tokens
      When the run settles
      Then its spend records 80 output tokens and 8 turns

    @executable
    Scenario: A message id seen in two files of the tree is counted once
      Given a running run whose session's parent transcript and a subagent transcript both hold rows of one message id carrying 70 output tokens
      When the run settles
      Then its spend records 70 output tokens and 1 turn

    @executable
    Scenario: E7 · a resumed run counts only the messages after its snapshot, each once
      Given a session transcript holding message A as 3 rows of 100 output tokens
      And a snapshot of the transcript tree taken before a resumed run
      And message B appended after the snapshot as 3 rows of 40 output tokens
      When the resumed run settles from that snapshot
      Then its spend records 40 output tokens and 1 turn
