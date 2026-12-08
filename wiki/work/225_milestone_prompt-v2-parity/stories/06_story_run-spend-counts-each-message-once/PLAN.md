# 06 · A run's recorded spend counts each message once — build plan

## Mechanism

The whole change is `parseTranscriptText` in `spend.mjs`, the pure core of the settle-time ingest.

1. Keep a `Set` of message ids seen. For an `assistant` row whose `message.usage` is present: when
   `message.id` is a non-empty string already in the set, skip its usage and its turn. Otherwise
   add the id, add the usage to `vendorTokens` and count one turn. A row with no id stands alone.
2. Leave the `tool_use` count as it is. Each content block is written on its own row once, so
   counting blocks on every row is already counting each call once (E5).
3. Leave models and efforts as they are: the distinct values on any row.

`readTranscriptTree` already joins the whole tree (parent plus subagents, sliced at a resume
snapshot) into one body before `parseTranscriptText` runs, so one set over that body gives "once
across the tree" (R3) for free. The writer (`settleRunFromVendor`, `runs.mjs`) is untouched: it
still maps the buckets and prices them, so the cost falls with the tokens.

Stamped records (R4, `225/06 Q1`) need no new code. `settleSpendFromTranscript` already returns
`already-settled` for a run with spend, and no read recomputes. Task 01 pins that down with
pre-fix numbers so a later "recount" cannot slip in unnoticed.

## Verification step

Task 00's `@manual` (E2). Copy `~/.claude/projects/-Users-umairbutt-Source-umair-agent-orchestration-framework/8b19308b-3c93-4df3-b9e6-4f606a0ddffd.jsonl`
into a scratch projects dir, start a run in a scratch repo with that session id, and settle it
through the ingest. Expect about 23,960 output tokens, 37 turns and about $2.06. About 82,000
output means the id rule was skipped. Record the numbers in the milestone's `VERIFICATION.md`.

## Out of scope

- Rewriting or marking any stamped run record, and the run record format.
- `aof work observe` (225/02 counts its own transcripts) and Codex's spend, which is read elsewhere.

## Known traps

- Existing fixtures in `run-spend-ingest.test.mjs`, `cache-stable-launch` and the work-loop `phases`
  suite write rows with no message id. They must stay green unchanged; if one goes red, it found a
  row the id rule merged, which is worth reading before changing the fixture.
- The doc comment above `parseTranscriptText` says `turns` counts assistant messages that carry
  usage. After this change that is finally true. Say so in the comment, and do not rename the key.
