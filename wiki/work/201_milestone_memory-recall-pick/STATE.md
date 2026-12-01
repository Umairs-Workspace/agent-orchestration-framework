---
doc: state
---
# 201 · Recall hands an agent what applies — State

## Progress

- 2026-10-28 — Framed by aof:shatter from wiki/planning/PRD-memory-engine.md (addendum for spike 177).
- 2026-11-17 — Promoted to 201 and refined with `--all`, solo: ADR-001 to ADR-008, FF-20101 to FF-20106, four stories, 17 task features.
- 2026-11-17 to 2026-11-18 — All four stories built and reviewed, each in one attempt, solo (runs in `runs/` and each story's `runs/`). Committed as `28d07e22`; verify's F-02 fix followed in `1bb4f84d`.
- 2026-11-18 — Verify recorded the `@manual` evidence and a red whole-tree gate, every red but F-02 attributed to the parent commit. The milestone then waited at the accept door.
- 2026-12-01 — Accepted. The four stories are done. Live use since the ship was read first (VERIFICATION `### Live data since the ship`), and its three findings (F-04 to F-06) are routed to chore `recall-pick-follow-ups`. ADR-004 §2 was amended to the launch as built. Gate 2 at `196ac09d` was red only on story 215's work, fixed at `004d3416`. Gate 3 at `e2f58eaa` did not finish under host load, with no failing case, and the files it left passed in a clean worktree. **Accepted** on a recorded gate override (VERIFICATION `## Accept decision`).

## Decisions

### Corrections to the SPEC, found at refine

- The SPEC says the retire-promoted filter "keeps working". No recall path filtered on a lesson's
  promotion: 153 indexes the field, and 177 measured the filter in throwaway code. Story 00 built
  it (ADR-005). The SPEC carries a dated note.
- 157/ADR-004 said the retrospective's evidence recall is not a ledger edge, and 124/FF-12405
  held the prompt to that. The SPEC reverses it, so ADR-006 §3 supersedes that one sentence and
  story 02 replaced the control's case.

### Default decisions taken (technical; each is in an ADR and a story's map)

- The pick is a separate model call made by the recall command, not the recalling agent choosing
  from 20 cards (ADR-001). This was the decision the SPEC left to refine.
- The model is `claude` at `haiku`, one lean call per recall, with a 20 s limit (ADR-004). Measured
  2026-11-17: 8 s of wall time, 856 input tokens, no transcript left behind.
- **A Codex or opencode session's recall still asks `claude`** when it resolves. That is a second
  provider for such a session. `memory.recall.pick.enabled: false` turns it off, and `aof project
  show` names what is sent (ADR-004 §7). Inside Codex's sandbox it cannot run at all (F-04).
- The pick is on when no key is set, so an existing project has nothing to adopt. It sees a new
  `recall:` line in `aof memory status`, and a stderr line at each recall on a node where `claude`
  cannot answer (ADR-004 §6).
- The ledger row keeps 153's shape (F-06 routes adding the pick's outcome). No field says whether a block was picked or degraded (ADR-006
  §1, alternatives).
- A lesson promoted to a control, a rule or a prompt is dropped, not only one promoted to a
  control, which is the SPEC's literal word (ADR-005, from 177's candidate 4).
- `--limit` on a block sets the cap; the shortlist is 20, or the cap when larger. `--all` is never
  picked (ADR-002 §5).
- The retrospective's edges are `retrospective-domain` and `retrospective-evidence`, actor
  `product-owner` (ADR-006 §3).
- No ADR is diagrammed. The one flow with moving parts (ADR-002) is a five-step list.
- No security or compliance specialist ran. The pick has no tools, and its answer is card numbers
  checked against the shortlist (ADR-004, consequences).

### Business questions asked, and their answers

- **201/03 Q1** — how a replayed block is graded. Asked 2026-11-17. **Answer: a model judge, over
  a seeded sample** (default 40 recalls). An opus judge grades each record either block showed,
  0/1/2, as 177 did. The direction holds when the shipped block shows less noise per recall and no
  fewer decision-changing records. Written into story 03's map, and its contract was authored in
  the same stop.

No other business question was raised. Every other question in the four maps is technical and
takes the default its ADR records.
