---
type: chore
number: 256
slug: archive-goes-by-what-a-folder-holds
title: "Archive goes by what a folder holds, not its name"
status: done
owner: developer
created: 2026-12-28
updated: 2026-12-28
depends: []
schema: 1
aofVersion: 0.1.0
---
# 256 · Archive goes by what a folder holds, not its name

## Intent

`aof work archive` could only find folders named `NN_type_slug`. A project that adopted aof part-way has
older folders with other names, some holding an imported `AOF.md` digest, and archive answered "No work
item matches" for all of them. Archive now looks inside the folder: `SPEC.md` means aof work and `AOF.md`
means aof imported it, so either one can be archived. A folder with neither is refused.

## Definition of Done

- [x] `aof work archive <folder>` moves a folder at the work root whose name is not `NN_type_slug` when it
      holds `SPEC.md` or `AOF.md`. The name is kept, and links across the move still resolve.
- [x] A folder holding neither is refused, the message says why, and nothing is written.
- [x] `--done` lists and moves such a folder when its `AOF.md` or `SPEC.md` says `status: done`.
- [x] `aof work doctor` does not report such a folder as an orphan once it is archived.
- [x] An imported digest is still indexed by memory after its folder is archived.
- [x] Items named `NN_type_slug` archive exactly as before, including the refusal when not done.
- [x] The archive command's instructions describe the rule, and the affected suites pass.
- [x] `aof work validate` is green (no regression)

## Notes

Checked on 28 December 2026 by archiving a real imported folder of 2,785 files in another project. Every
file moved, no other file changed, and doctor stopped reporting it as an orphan.

The status a folder states does not block archiving it by name: naming it is the decision. `--done` still
reads the status, because nobody named those folders.

The archive and enumerator suites pass. Every architecture control was also run with and without this
change, on `a5af8d19`: no control fails only with it. The ones that fail either way are tracked by the
backlog chore `architecture-controls-pass-again`.
