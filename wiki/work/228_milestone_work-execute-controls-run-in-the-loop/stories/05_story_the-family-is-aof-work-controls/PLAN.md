# 05 · The control family is aof work controls — build plan

## Mechanism

The verbs are registry commands. Each descriptor carries its own `route:` and `id`, and
`createWorkGraphContribution` freezes the ordered id list. Rename the descriptors and the frozen
list together. `check` is a new descriptor that composes the existing validate and groundedness
builders: validate first, then groundedness. Its exit is validate's exit rule. The contribution
drops from six commands to five, and the core binding that assembles it changes with it. The old
routes vanish with their descriptors. The CLI's existing unknown-command answer then covers every
old spelling, so nothing is written for them.

Help has two halves, and both live in the core CLI shim beside the `aof mesh` usage. The family
gets a usage block that a bare `aof work controls` and `aof work controls --help` both print, with
exit 0. `aof work`'s examples list gains the family's lines.

The registry folder is a bundle member set (53/ADR-012). Move the asset source, then let the
bundle manifest and the lock follow. `aof work update` already deletes a previously generated file
that is no longer desired, and keeps and names one whose hash drifted. That rule is the migration
for every locked record. The update adds two things:
- an empty `.aof/loops/` is removed after the stale deletes;
- any file still under `.aof/loops/` that no lock records is named.

`wiki/work/loops.md` is in no lock, so the update judges it by its generated marker. It renders
`controls.md` through the document verb's own renderer and removes the old file.

Endpoint citations in the records (`command:work:loops-validate`) and the folder name that
`loadLoops` resolves are each a one-line change. Record ids are untouched.

## Verification step

On a scratch clone of a consumer repository that the previous aof initialised, run
`aof work update --dry-run` with this build:
- it must show 17 removals under `.aof/loops/` and 17 creations under `.aof/controls/`;
- after the real update, `.aof/loops/` must be gone;
- `aof work controls check` must exit 0.

Then `aof work loops show` must answer unknown. If the dry run shows creations but no removals, the
lock did not record the old members. If `.aof/loops/` survives empty, the folder prune did not run.

In this repository, once the move is committed, `aof work doctor 61` must still report no
`control-unresolved`. If it does, git did not record the move as a rename.

## Out of scope

- Renaming `@aof/work-graph` or the `loop:`/`watcher:`/`auditor:` kinds: ADR-006 §3 keeps them.
- Editing delivered history, run records, archived docs or `TECH_DEBT.md` entries: ADR-007 keeps
  old spellings as history.
- Moving `ratchet`, `audit`, `tune` or `acceptor` under the family: the SPEC's table names five
  verbs.
- Making `aof work --help` stop being an error: only the family's listing is in scope.

## Known traps

- 228/04 lands first and may delete tune and the acceptor. Rename whatever remains. Their tests
  are declared here only because they cite `.aof/loops`.
- `git mv` the asset and record folders, and do not delete and re-add them. The cited-path
  resolver reads git's rename records, and a lost rename turns 61's citation into
  `control-unresolved`.
- 16 golden baseline trees carry `.aof/loops/`, and the golden suite has no refresh switch. Move
  them with `git mv` as well, then let a golden run name every remaining difference. Run the arch,
  loop and golden lanes together before review (126/R2).
- `.claude/settings.json` holds frozen-set permission rules for `.aof/loops/**`. They follow the
  frozen set, so change the source, not only the rendered copy.
