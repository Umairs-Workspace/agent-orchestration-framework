# 201/00 · Recall hands over a picked block — Outcome

## Delivered

### A picked recall block
`aof memory recall … --block` ranks a shortlist of 20 (or the `--limit` when larger) with the lexical ranker, hands it to an injected picker, and prints at most the cap, or nothing when the picker picks nothing; `--all` and `--json` recalls are never picked.

### Promoted lessons leave the shortlist
A lesson whose `**Promoted to:**` names a control, a rule or a prompt is dropped before the shortlist is drawn, on every block recall.

### A pick that cannot answer fails soft
When the picker is unwired, off, unavailable, timed out, failed or unreadable, the block is the shortlist's first `cap` records with promoted lessons dropped, and every miss except `off` and `unwired` prints one `[memory] pick unavailable (<code>)` line on stderr.

## Assumptions

- **The shortlist is lexical** — the pick reads `rankRecords`' output, which is the same under the local and graphify backends.
