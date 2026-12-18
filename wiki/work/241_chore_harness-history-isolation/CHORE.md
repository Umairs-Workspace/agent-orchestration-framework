---
type: chore
number: 241
slug: harness-history-isolation
title: "Keep harness history scoped to the selected project and earlier sessions"
status: done
owner: developer
created: 2026-12-18
updated: 2026-12-18
depends: []
schema: 1
aofVersion: 0.1.0
---
# 241 · Keep harness history scoped to the selected project and earlier sessions

## Intent

Find Claude Code transcripts when the Windows drive letter differs in case. Keep other projects and the active session out of review and evidence.

## Definition of Done

- [x] A Windows fixture finds the Claude store and its turns with a lowercase drive letter.
- [x] Review and evidence keep distinct project names separate, including K and the Kelvin sign.
- [x] Tests cover active Claude session exclusion, the legacy fallback and precedence when both variables are set.
- [x] `aof work validate` passes for this chore.
