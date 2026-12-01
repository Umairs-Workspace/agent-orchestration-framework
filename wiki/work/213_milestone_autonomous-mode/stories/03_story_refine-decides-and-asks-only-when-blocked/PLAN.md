# 213/03 · Refine decides, and asks only when blocked — build plan

## Mechanism

Prose, in four homes, each saying only its own part:

- **The core command** (`refine.md` and its Codex `procedure-refine` variant) gains the flag in
  `<config>` (parsed beside `--all`, `--solo`, `--orchestrated`; never a stop on its own) and one
  `--autonomous` block after the `--all` block: the three sources, the `DECISIONS.md` entry and its
  five fields (copy the template, never a grammar from memory), the closed set of blocks, and that
  a block stops only its story. Its `<output>` gains the decisions list. The argument hint and
  description name the flag.
- **The practice's fragments** (`discovery` and `operator-aware`, each with its Codex body) add,
  in `contract.discovery`, what changes under the flag: no `AskUserQuestion` for a business,
  `policy` or expert-level `domain` question; settle it, write the entry, label it `decided D<n>`
  and its examples `[decided D<n>]`; research still runs first where the level says so, and a
  finding still closes a fact before any decision is written. `all.milestone` and `output.all`
  say the end review is not held.
- **The design-system fragment** adds the approval to `refine.records` (ADR-007), leaving
  `mocks.draw` alone.
- **The Hyperagent refine skill** gets the same rule in its own voice: it has no `aof` binary, so it
  writes the entry into the plan branch's `DECISIONS.md` and lists it in the pull request.

Both `EXAMPLES.md` templates' comments teach the new label in one line each.

## Verification step

`aof work update` on a scratch project with examples on (and again with operator-aware on), then
read the rendered `.claude/commands/aof/refine.md` and `.agents/skills/aof-refine/procedure.md`:
each holds the `--autonomous` block once, the map's decided branch once, and no slot marker. Then
run one real `/aof:refine <scratch story> --autonomous` on a map with one policy question that the
SPEC answers: no question is asked, `DECISIONS.md` holds a complete D1, and the doctor is clean.

A wrong build shows as a question asked anyway, an entry missing a field, or the doctor reporting
`example-decision-unanchored` on the refine's own output.

## Out of scope

- Continue, verify and `/aof:autonomous` — 05.
- `/aof:design-system mocks` under the flag — not in the SPEC.
- The loop's instruction text — 04.

## Known traps

- FF-19204 renders with and without the operator-aware practice and refuses any sentence only an
  operator-aware fragment holds from leaking into an off render; keep the decided branch inside
  each fragment, never in core.
- Every golden that renders refine, and the lock files that hash them, move together; regenerate
  them with the harness, never by hand.
