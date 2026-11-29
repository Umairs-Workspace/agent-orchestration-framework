# 212 · `/aof:design-system mocks <milestone>` — build plan

## Mechanism

Three seams, built in this order, because each later one names the earlier one's output.

**The verb (task 00).** `mocks target` is a fourth mocks-family descriptor in the package's command
factory. It looks like `milestoneMocks` (the same row lookup, the same not-a-milestone refusal and
local-checkout guard), plus three checks: the ref is numeric, the status is `not-started`, and no row
has the milestone as its `parent`. The README is read with the existing `readImport`, extended to
return the gaps. Its answer is the session's only source for the SPEC path and the mocks directory.
Refusal codes are new `design-system-mocks-*` codes beside the existing ones. Bump the command
counts and the command inventory fixture in the same change.

**The gaps (task 01).** `importReadme` gains a `## Design-system gaps` section after `## Files`,
which keeps it in front of `## Frames`, so `withFrames` keeps it without changing (it rewrites only
from `## Frames` on). `sameImport` must compare the gaps too: the same approval with different gaps
is a changed import. A gap is one line of plain text, and it is refused if it is empty or spans
more than one line.

**The shared body (tasks 02–04).** Split `fragments/design-system/refine.md` into named sections:
- one section that both callers run: resolve, page, draw (with the `reference`-mode gaps passed as
  `--gap`), ask, and import and capture on Approve;
- refine's own text: the "replaces the elicitation" preamble, `DESIGN.md` naming on Approve and on
  the nothing-to-draw path, the gaps copied from README into `DESIGN.md`, and Later's "awaiting
  approval".

Refine's `decide.designer` slot is filled by its own section(s) and the shared one, in declared
order. The command gets a `<!-- slot:mocks.draw -->` inside a new `mocks` part of its `<process>`, and
a second Claude-scoped fragment member that names the shared section through the loader's `section`
field. Keep refine's existing step numbering readable once it is composed: the shared section holds
the numbered steps, and refine's own text refers to them by number.

The command's own text, which renders whatever the practice's state, does the following:
- parses `mocks <milestone>`;
- stops on `AOF_RUN_ID` and on a practice that is off;
- runs `mocks target`;
- shows the screen list read from the SPEC (or asks for one);
- then gives way to the slot, followed by the hand-back.

Update the objective's "never draws on it" line.

Then run `aof work update`, regenerate the two golden profiles, and update the shipped manifest
hash.

## Verification

1. Focused suites: the design-system package suite, the two practice arch tests, the
   imported-mock arch test, the application-assembly count, and the work-init golden lane. Run them
   through `aof test <suites> --reason`, with `AOF_GLOBAL_HOME` isolated.
2. `aof work doctor 212` reports no `example-*` error, and every `stated` example is carried.
3. Task 05 for real: promote a scratch UI milestone. Then run `/aof:design-system mocks <it>`,
   correct the screen list, approve, and check that `mocks/` holds the frames and a README listing
   the gaps, and that the milestone is still `not-started`. Then refine it and check that
   `DESIGN.md` names the frames and gaps with no approval asked. Archive the scratch milestone.

## Out of scope

- A driven loop's use of the subcommand: it stays interactive (STORY Notes).
- Codex and OpenCode: the command and its fragments are Claude's alone.
- Any change to `aof:verify`'s pull-back or to `canvas pages`.
