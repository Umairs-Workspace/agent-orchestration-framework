# 243 · A board that stores exact bytes gets its documents back byte for byte — Outcome

## Delivered

### An exact board round-trips its documents
A board definition may declare `markdown: exact`, and that board's text is then taken exactly as stored on every pull, push, merge and `pull --check`.

### Restyled boards are unchanged
A board that declares no `markdown` key is `restyled`: its Markdown style is undone and its reflow ignored on pull, as Linear's storage needs.

## Assumptions

- **The board declares it** — an exact board keeps its bytes only once its definition declares `markdown: exact`.

## Gaps

### Discovery of `markdown: exact`
- **Status:** open
- **Discharge condition:** doctor, the board preflight or the pull names a board that likely stores exact bytes and has not declared the key.
A board that stores exact bytes and does not declare the key still loses escapes on pull, and nothing tells its owner.
