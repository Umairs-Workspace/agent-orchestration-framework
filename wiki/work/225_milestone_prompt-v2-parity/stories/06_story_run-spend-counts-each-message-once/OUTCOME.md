# 225/06 · A run's recorded spend counts each message once — Outcome

## Delivered

### Spend stamped per message
A run that settles counts each message of its session's transcript tree once, by `message.id`, in all four token buckets and in `turns`, and prices its cost from those counts; a row with usage and no id is its own message, and tool calls are still counted per `tool_use` block.

- **Across the tree** — a message id seen in a parent and a subagent transcript is counted once, and a resumed run counts only the messages after its snapshot.

### Stamped records unchanged
A run record stamped before the fix keeps its numbers; nothing rewrites a stamped spend.

## Gaps

### One rule in two homes
- **Status:** open
- **Discharge condition:** the per-message rule lives in one helper that `packages/work/src/observe.mjs` and `packages/execution/src/spend.mjs` both call.
"Count a message once by its `message.id`" is implemented twice, in `observe.mjs` (`messageKey`) and in `spend.mjs`.
