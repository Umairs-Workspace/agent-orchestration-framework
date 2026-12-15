---
doc: design
---
# 236 · Reading delivery on the board

## Intent

An operator scanning the board can tell which milestone runs directly and which
will break down into stories. The method is a stable property, independent of
status. Keep the existing status colour and card action. Never suggest a method
can be changed by pressing its label.

## Render breakpoints

Check 390, 768 and 1280 CSS pixels. Use the configured AOF reference system.
The binding checklists below govern conformance until an approved local capture exists.

## Mock review

[Page m236](https://claude.ai/artifact/Gne8tU94eVLKSZiLXKWRfm#page-m236)
is awaiting approval at published version `1797287442-e937`. The new project
canvas holds eight new boards for this milestone. No existing boards moved.
The hosted version was read back before review. No version has been imported.

The drawings propose one, two and three columns at 390, 768 and 1280px, with
full-width detail at 390px. The shipped board uses three overview columns and
a 382px detail pane. The responsive change remains a proposal pending review.

## Design-system gaps

- The configured reference opens a migrated Design canvas with no installable tokens. The drawings use fixed values from the app theme in `apps/ui/src/index.css`.
- The delivery method has no label style. The drawings use muted secondary text at 12px.
- The decision and assumption summary has no component. The drawings use a 12px line with a primary-colour link.
- Milestones without stories have no progress pattern. The drawings reuse the progress track and show the phase in place of the story count.

## Screens / surfaces

### Milestone overview

Route `/board`, milestone overview. Compare a spec export and an acceptance-criteria
access policy side by side, including a long title and an archived milestone.

#### Binding checklist

1. Retain the status ring, monospace ref, type, stale badge, archive marker and
   status chip in their existing order. Preserve the whole card's focus and open action.
2. Below the bold title, show “Spec” or “Acceptance criteria” as plain secondary
   text. Use the same wording in milestone backlog rows. Wrap below the title at
   small widths without clipping the method or displacing the status chip.
3. Keep story counts, progress and dots for scenario delivery. For spec, use the
   milestone phase and its existing review or acceptance indication. No empty
   story fraction or misleading “not started” for an active spec.
4. Retain the existing footer action. Keep `bg-card`, `border-border`, `p-4`,
   `gap-2`, `mt-2`, the existing title ramp and `text-xs text-muted-foreground`
   for metadata. Use `bg-muted/40` for archived cards. No new colour meaning.
5. Preserve the existing loading, error and empty list surfaces. A stale row
   retains its freshness indicator. Never guess a method from missing data.

### Milestone detail

Route `/board`, open the milestone detail. Inspect both methods and a milestone that
has escalated while the operator is watching.

#### Binding checklist

1. Keep the reference, status cluster and heading in reading order. Use the
   same delivery label and type ramp as the overview below the heading.
2. Place the decision count and outstanding assumption count together, with a
   keyboard-accessible route to the existing DECISIONS view when present.
   Use existing tabs, focus ring and `text-primary` link treatment. No second editor.
3. Keep SPEC and its evidence readable in the document pane. Long references wrap
   within the pane at 390. At 768 and 1280 retain the existing column and spacing.
4. Omit an absent register action. Distinguish unavailable data from zero
   decisions. Preserve document loading, retry and empty states. Changing the
   method refreshes the same open ref without resetting focus.
