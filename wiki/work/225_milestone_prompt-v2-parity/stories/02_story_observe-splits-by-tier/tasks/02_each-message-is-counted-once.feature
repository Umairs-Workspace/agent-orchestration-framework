@cli @work
Feature: The report counts each message once
  In order that the agent and inline numbers are the tokens actually spent
  rows that repeat one message's usage are counted as that one message, by its message id

  Rule: R4 · Each message is counted once, however many transcript rows repeat it

    @executable
    Scenario: E8 · one message written as three rows is one turn and one count
      Given an agent transcript holding one message written as 3 rows, each carrying 507 output tokens under one message id
      When the transcript is analysed
      Then its output is 507 tokens and its turns are 1
      And the same message on the session's main thread counts 507 inline output tokens

    @executable
    Scenario Outline: Every usage count is taken once per message
      Given a transcript holding one message written as <rows> rows, each carrying <field> of 40
      When the transcript is analysed
      Then its <total> is 40

      Examples:
        | rows | field                       | total        |
        | 2    | output_tokens               | output       |
        | 5    | input_tokens                | input        |
        | 3    | cache_read_input_tokens     | cache read   |
        | 3    | cache_creation_input_tokens | cache create |

    @executable
    Scenario: Two messages are two counts, whatever their rows
      Given a transcript holding message A as 2 rows of 100 output tokens and message B as 3 rows of 50
      When the transcript is analysed
      Then its output is 150 tokens and its turns are 2

    @executable
    Scenario: A row with usage but no message id is its own message
      Given a transcript holding 2 rows with 30 output tokens each and no message id
      When the transcript is analysed
      Then its output is 60 tokens and its turns are 2

    @manual
    Scenario: E9 · story 00's session counts as the messages it holds
      Given this machine's transcript of session 8b19308b, story 225/00's build
      When `aof work observe 225/00 --json` is run
      Then the session's inline output is about 21,420 tokens, the 32 messages inside the run's start and end
      And not the 82,119 the session's 101 rows add up to

    @executable
    Scenario: E10 · the per-phase table still reads a run's recorded spend as it is
      Given a run on the item whose record carries spend of 80,019 output tokens
      When the item is observed
      Then the per-phase table shows 80,019 output tokens for that run's phase
      And no run record is rewritten
