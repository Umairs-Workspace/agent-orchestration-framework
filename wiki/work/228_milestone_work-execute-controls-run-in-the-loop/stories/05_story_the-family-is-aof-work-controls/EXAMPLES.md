# 228/05 · The control family is aof work controls — example map

## R1 · The family answers as `aof work controls <verb>` and lists itself in help; its old spellings are unknown commands
- E1 · In this repository, `aof work controls show` lists the 17 records it read from `.aof/controls` and exits 0 [proposed]
- E2 · `aof work loops show` answers `Unknown work command "loops".` and exits 1 [proposed]
- E3 · `aof work loop-record 228` answers `Unknown work command "loop-record".` and exits 1 [proposed]
- E4 · `aof work controls --help` lists `show`, `map`, `check`, `document` and `record`, and exits 0 [proposed]
- E5 · The usage `aof work` prints for an unknown subcommand names `aof work controls` [proposed]

## R2 · `aof work controls check` validates the registry, then reports groundedness, and fails only on a validation error
- E6 · This repository's registry, with 0 errors, 33 warnings and 4 unanchored loops: `check` prints both reports and exits 0 [proposed]
- E7 · A registry holding one record with no frontmatter (`loop-record-unparseable`, an error) and nothing ungrounded: `check` exits 1 [proposed]

## R3 · `aof work update` moves the registry to `.aof/controls/` and keeps what a person changed
- E8 · A consumer repository holding the 17 unedited records aof installed under `.aof/loops/`: after `aof work update`, `.aof/controls/` holds 17 records and `.aof/loops/` no longer exists [proposed]
- E9 · The same repository with `.aof/loops/run-resilience.md` edited by hand: that file stays, the update names its path, the other 16 are removed, and `.aof/loops/` stays because it is not empty [proposed]
- E10 · A repository whose `.aof/loops/team-review.md` was written by a person and never installed by aof: it stays, and the update names its path [proposed]
- E11 · A repository with no `.aof/loops/` at all: the update installs `.aof/controls/` and reports nothing about `loops` [proposed]
- E12 · `wiki/work/loops.md` carries the generated marker: the update writes `wiki/work/controls.md` from the registry and removes `loops.md` [proposed]
- E13 · `wiki/work/loops.md` has no generated marker: it stays, and the update names its path [proposed]

## R4 · Record ids and delivered history keep their names; only the family's own names move
- E14 · `aof work controls show --id auditor:instrument-audit` lists `command:work:controls-check` among what it audits, where it cited `command:work:loops-validate` before [proposed]
- E15 · `aof work controls show --id loop:build-to-green` still finds the record under the id `loop:build-to-green` [proposed]
- E16 · Once the move is committed, `aof work doctor 61` reports no `control-unresolved` finding, although 61's register cites `.aof/loops/instrument-audit.md` [proposed]

## Questions
- Q1 · technical · defaulted ADR-006 · Does a bare `aof work controls`, with no verb, print the same five-verb usage as `--help`? Yes, and it exits 0, as a bare `aof mesh` prints its usage.
- Q2 · technical · defaulted ADR-006 · Is a hand-edited registry file judged by its `aof-generated` marker or by the lock's recorded hash? By the lock's hash, through the update's existing stale-file rule, because an edited file still carries its marker. That keeps ADR-006's stated consequence: only files someone edited by hand are kept and named. The marker rule judges `wiki/work/loops.md`, which no lock records.
- Q3 · technical · defaulted ADR-006 · Does the update write `wiki/work/controls.md` in a repository that never had a `loops.md`? No. It regenerates the document only where a generated `loops.md` stood. `aof work controls document --write` remains the way to create it.
- Q4 · technical · defaulted ADR-006 · Does `check --json` emit one envelope? Yes, with the validation and the groundedness report as two keys of one result.
- Q5 · technical · defaulted ADR-006 · Do the package's own module files and the generated document's heading follow the new verbs? Yes: `controls-show`, `controls-map`, `controls-check`, `controls-document` and `controls-record`, and the document's heading names the control map. The package name `@aof/work-graph` stays (ADR-006 §3).
