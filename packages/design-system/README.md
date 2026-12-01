# @aof/design-system

A project's one Design System, named in `.aof/aof.config.json` → `work.ui.designSystem`
(milestone 198).

- **The practice** `design-system`, on when `work.ui.designSystem.enabled` is `true`. Claude and Codex refine share the drawing steps. Claude also receives the verify and designer instructions. Its milestone `DESIGN.md` variant reaches
  every runtime (198/03).
- **The command** `/aof:design-system` is installed for Claude Code. `extract` builds a
  Design System artifact from the code's tokens and the exported mocks, then names it in config.
  `mocks <milestone>` draws an unrefined milestone's mocks on that system ahead of refine (212),
  with the same drawing steps refine's designer step renders: one section of
  `assets/fragments/design-system/refine.md`, named by two fragment members.
- **In Codex**, use `$aof-design-system extract` to set up the design system, or `$aof-design-system mocks 12` to draw an eligible milestone. Both launch the installed Claude Code command in an interactive terminal and relay its questions through Codex. Install both runtime assets. Extraction accepts optional export directories. Drawing requires the practice to be enabled. Interactive `$aof-refine 12` sends the active milestone brief and drawing steps to Claude directly. Refine records the resulting frames and gaps in `DESIGN.md`.
- **The verbs** (198/ADR-003), the deterministic half the command calls:
  - `aof design-system tokens <css-file>… [--mocks <dir>]… [--json]` prints the token lists a Design
    System reads, every value it could not place, and the colours only a mock paints;
  - `aof design-system check --tokens <tokens.json> [--source <css-file>]… [--json]` compares a
    system's tokens with the code and exits 1 on drift;
  - `aof design-system use --name <title> | --artifact <link> --mode owned|reference [--source <css-file>]… [--canvas <link>]`
    writes the block, naming the system by exactly one of its title and its link;
    `use --canvas <link>` alone names the project's one Design canvas and leaves the system as it is.
  - `aof design-system mocks import <pulled-dir> --item <milestone> … --canvas-version <approved-version> --pulled-canvas-version <read-back-version> [--page <id>] [--gap <text>]…`
    checks the approved version against the pull receipt before writing to the milestone's `mocks/`; with `--page`, only that page's
    boards, and each `--gap` is listed under `## Design-system gaps` in its README;
  - `aof design-system mocks capture --item <milestone>` frames each imported board at its own size;
  - `aof design-system mocks target --item <milestone>` answers whether a milestone can be drawn
    ahead of refine (numbered, `not-started`, no story under it), its SPEC and its `mocks/` import;
  - `aof design-system canvas pages <canvas.json> --out <file> [--item <milestone>]` decides the
    canvas's milestone pages.

The system and the canvas are two artifacts, because an artifact has one type: the Design System
holds the tokens and components, and the project's one Design canvas holds every milestone's mocks,
each milestone on a page of its own (ADR-005 and ADR-006, amended 2026-11-27).

The block's validator (`src/config.mjs`) is shared by `use` and `aof project validate`. No module
under `src/` reaches the network (FF-19804), and the CLI never resolves a system's title: that is
the session's one `list` call.
