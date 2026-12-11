---
doc: verification
---
# 228/05 · The control family is aof work controls — Verification

## @manual: the update moves the registry in a real consumer repository (task 02)

Run 2026-12-11 by the developer, in this repository itself: initialised by the previous aof and holding
the 17 records it installed under `.aof/loops/` (one of them, `speed-thoroughness-autonomy.md`, rewritten
by 228/04's own `aof work update`, so recorded in the lock). The build was this story's working tree.
The same run was taken first in a scratch clone of this tree, with the same counts.

**`aof work update --dry-run`** named 17 `Would create .aof/controls/<record>.md`, 17
`Would remove .aof/loops/<record>.md` and the line
`controls: would remove the empty .aof/loops/ — the registry now lives in .aof/controls/`.

**`aof work update`** printed 17 `✓ Created .aof/controls/…`, 17 `✓ Removed .aof/loops/…`, then:

```
controls: removed the empty .aof/loops/ — the registry now lives in .aof/controls/
Updated .claude/settings.json (merged aof's managed entries; every other key preserved)
Updated ACD: 17 created, 4 updated, 242 up-to-date, 17 deleted, 0 drift-warning.
```

Afterwards `.aof/loops/` does not exist and `.aof/controls/` holds 17 records. `aof work controls check`
exits 0: `Control registry findings: 0 error(s), 33 warning(s).` and
`Groundedness: 17 component(s), 4 unanchored loop(s).`

`wiki/work/loops.md` had already been moved to `controls.md` by the build, so this run did not exercise
the document step. That step's generated and hand-written cases are E12 and E13, run against
`aof work init` consumers in `test/loop/controls-family.test.mjs`.

**Found by this run and fixed in the story:** the settings merge is additive, so the first update left
`Edit(.aof/loops/**)` and `Write(.aof/loops/**)` in `.claude/settings.json` beside the new
`.aof/controls/**` pair. The frozen-set `anchors` member now lists the old pair under `rule.retired`, which
the merge retracts. A second `aof work update` removed it, and only the `.aof/controls/**` pair remains.
