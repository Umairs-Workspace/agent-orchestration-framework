# 225/06 · A run's recorded spend counts each message once — example map
<!--
Drafted at refine's discovery beat, 2026-12-08. Claude Code writes one transcript row per content
block (thinking, text, tool_use) and repeats the message's whole `usage` on every row. Measured on
a recent session of this repo: 145 rows, 59 messages, 235,738 output tokens by row against 60,169
by message, and 62 tool_use blocks, each written once. Cost is priced from the four buckets at
settle (68/ADR-004), so it falls with them.
-->

## R1 · A message's usage is counted once in every token bucket, however many rows repeat it, and the cost with them
- E1 · One message written as 3 rows (thinking, text, tool_use), each carrying 260 output tokens: the run records 260 output tokens and 1 turn, not 780 and 3 [proposed]
- E2 · Story 00's session (8b19308b), 101 rows holding 37 messages: 23,960 output tokens, priced at about $2.06, not 82,119 and about $5.78 [proposed]
- E3 · A row that carries usage but no message id is counted on its own [proposed]
- E4 · 3 rows of one message, each carrying input 2, cache read 40,000, cache create 1,000 and output 260: the buckets are input 2, cache read 40,000, cache create 1,000 and output 260, and the cost is priced from those [proposed]

## R2 · Tool calls are still counted per tool_use block
- E5 · One message whose 3 rows each hold one tool_use block: 3 tool calls and 1 turn [proposed]

## R3 · Across a session's whole transcript tree, each message id counts once
- E6 · A parent transcript and one subagent transcript, 4 messages each: 8 turns, each message's usage added once [proposed]
- E7 · A resumed run read from its snapshot offset: only the messages whose rows fall after the offset are counted, each once [proposed]

## R4 · A run record stamped before this fix keeps its numbers
- E8 · A run settled before the fix, recording 80,019 output tokens and $5.66: settling or reading it again leaves 80,019 and $5.66 unchanged [stated Q1]

## Questions
- Q1 · business · answered · What happens to run records already stamped with the row-counted spend? Answered 2026-12-08: leave them. Only runs that settle after the fix count each message once, and a stamped record is never rewritten (68/ADR-004).
- Q2 · technical · defaulted 225/ADR-003 · What makes rows one message? Their `message.id`, the rule story 225/02 uses for the observe report. Over 60 recent transcripts, rows sharing an id always carry identical usage, and every row with usage has an id.
- Q3 · technical · defaulted 68/ADR-001 · A transcript in which every row lacks an id is still measured, one message per row, never left null: absence of an id is not absence of usage.
- Q4 · technical · defaulted 68/ADR-003 · Model and effort are still the distinct values seen on any row, so a session that changed model still records both.
