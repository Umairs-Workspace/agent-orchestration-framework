# 213/05 · Continue and verify decide, and stop only the blocked item — build plan

## Mechanism

Prose, following the shape 03 gives refine. Copy 03's `--autonomous` block structure, not its
words: each command states the rule once, in its own terms, and points at the template for the
entry's form.

- **Continue** parses the flag in `<config>` and gains one block: its roles' judgement calls are
  settled and recorded in the item's `DECISIONS.md`; every halt that today stops the whole walk on
  one member (an unrefined member, a member waiting outside a span, the build terminator's bound,
  the review-round bound, a `test-fix-stopped`) sets that member aside and the walk goes on; the
  hand-back names each with its reason. A span is never widened. The non-autonomous halts are
  untouched: the block reads as an exception list, never a rewrite of each halt.
- **Verify** parses the flag and gains one block: the automated and agent-run lanes run as today;
  the `@uat` step is not brokered: the owning story stays `in-review`, so its milestone is not
  accepted, and every other story is accepted; findings are triaged and routed with each decision
  recorded. The design-system verify fragment says an awaiting canvas is judged against the binding
  checklist and named, not put to the operator (ADR-007 §4).
- **`/aof:autonomous`** adds `--autonomous` to the one loop command it runs, after `--cap`.

Both Codex variants (`procedure-continue`, `procedure-verify`, `autonomous`) get the same.

## Verification step

`aof work update` on a scratch project, then read the rendered continue, verify and autonomous
commands for Claude and Codex: each holds its block once. Then one real
`/aof:verify <scratch milestone> --autonomous` on a milestone with one plain story and one story
holding a `@uat` scenario: the plain story ends `done`, the `@uat` story `in-review`, the
milestone `in-progress`, and the session asks nothing.

A wrong build shows as the `@uat` question asked anyway, the plain story left unaccepted, or the
milestone accepted.

## Out of scope

- The loop's park of a `@uat` item across a range — 06.
- Refine — 03.
- Retrospective questions verify hands to `aof:retrospective` — that command is unchanged.

## Known traps

- `autonomous-shell-out-prompt.test.mjs` pins the `/aof:autonomous` process text: update it to
  the new command line, keep its other assertions.
