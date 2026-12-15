---
type: chore
number: 238
slug: force-overwrites-managed-files
title: "--force overwrites every AOF-managed file and removes the retired loops folder"
status: done
owner: developer
created: 2026-12-15
updated: 2026-12-15
depends: []
schema: 1
aofVersion: 0.1.0
---
# 238 · --force overwrites every AOF-managed file and removes the retired loops folder

## Intent

AOF's managed files come from source control, so `aof work update --force` and `aof work init --force`
must overwrite them whatever state they are in, and leave no retired AOF files behind. On
property-intelligence-platform (2026-12-15), three Codex skills refused even under `--force`, and
`.aof/loops/` survived an `init --force` that had dropped its lock entries.

## Definition of Done

- [x] With `--force`, a Codex-owned file that differs from the recorded render is overwritten.
- [x] With `--force`, an unowned file in a managed target's place is overwritten.
- [x] With `--force`, a retired generated file whose contents changed is deleted.
- [x] `update --force` and `init --force` remove the retired `.aof/loops/` folder outright.
- [x] Without `--force`, the refusals and drift warnings are unchanged.
- [x] The 154/04 ownership cases that expected a refusal under `--force` now expect the overwrite.
- [x] `aof work update --force` on property-intelligence-platform leaves no `.aof/loops/` and no conflict.
- [x] `aof work validate 238` is green (no regression); the stream-wide run's 18 findings are archived stories reading deleted files, none from this chore

## Notes

- Operator direction, 2026-12-15: "If someone has manually edited them then that's their problem and
  --force flag should overwrite."
- The refusal for a Codex target was 154/04's choice; this chore reverses it under `--force` only.
- `init --force` compares only against the old lock's Codex entries (`codexOwnershipBaseline`), so
  non-Codex files the old lock recorded were orphaned rather than removed.
