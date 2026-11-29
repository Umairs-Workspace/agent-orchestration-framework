# 212 · `/aof:design-system mocks <milestone>` draws an unrefined milestone's mocks — Outcome

## Delivered

### Whether a milestone can be drawn is the CLI's answer
`aof design-system mocks target --item <NN> --json` answers a numbered milestone that is `not-started` with no story under it, with its ref, its canvas page and the state of its `mocks/`, and refuses everything else by code (`design-system-mocks-refined`, `design-system-mocks-not-a-milestone`, and the backlog case pointing to `aof work promote`), reading status and title from the record doc.

### Mocks drawn ahead of refine
`/aof:design-system mocks <milestone>` (Claude only, interactive only) asks the verb first, settles the screens read from the SPEC with the operator, draws them on the milestone's page of the project canvas, asks "Approve these mocks?" (Approve, Revise or Later), and on Approve imports and captures them into `mocks/`; it never writes `DESIGN.md`, mints no run and moves no status, and with the practice off it names `/aof:design-system extract`.

- **The practice is on** — the drawing steps render into the command only while `work.ui.designSystem.enabled` is the boolean `true`.

### One drawing body for refine and the subcommand
The resolve, page, draw, ask, import and capture steps are one section of the design-system practice fragment, rendered byte for byte into both refine's designer step and the design-system command; what only refine does stays refine's own section.

### An import records its design-system gaps
`aof design-system mocks import --gap "<text>"` lists each gap the boards were drawn around under the mocks README's gaps section, in the order given; a re-import replaces them, capture keeps them, and an import with no gap writes no section.

### Refine starts from approved mocks
When refine finds an approved import it has nothing to draw over, it draws nothing and asks nothing, names each imported frame in `DESIGN.md` as its surface's conformance source, and copies the import's gaps under `## Design-system gaps`; after a Later it starts from the boards already on the page.

## Gaps

### Drawing while another runtime refines
**Status:** open
**Discharge condition:** a decision on whether the subcommand serves a milestone whose refine runs in a runtime with no Artifact tool, recorded and built (F-01).
The subcommand refuses a milestone a Codex refine is holding, which is the case its first real use asked for; it was drawn only by overriding the refusal.

### Refine's pick-up not yet run live
**Status:** open
**Discharge condition:** a Claude refine reaching the designer step over an unchanged import, recorded in a VERIFICATION.
Claude's designer step over an existing import is held by its rendered prose only; the live pick-up so far ran in Codex, told of the import by the operator.
