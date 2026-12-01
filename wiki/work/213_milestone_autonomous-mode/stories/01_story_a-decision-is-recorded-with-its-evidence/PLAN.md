# 213/01 · A decision is recorded with its evidence — build plan

## Mechanism

Three small pieces, each shaped like one that exists:

- **The reader** is `readFindings` (in the practice's `map.mjs`) moved to a new kind of record:
  walk the text once, skip comment blocks, normalise CRLF, collect `## D<n> ·` headings and their
  bullet fields by name. Each entry answers its fields, its evidence pointers (split on `;`,
  trimmed, empties dropped, and a lone `none` or a "nothing bore on it" phrase is not a pointer)
  and the list of missing fields. Duplicates resolve to nothing and are listed. It lives in a new
  contracts leaf exported as `./decision-record`, next to `operator-profile.mjs`, and imports
  nothing.
- **The lane** looks like the other files under `packages/work/src/doctor/`: one function over the
  snapshot, registered in the index, answering findings with code, severity, item and message. It
  reads the milestone's (or standalone story's) `DECISIONS.md` through the snapshot's file state,
  never a direct read.
- **The template** sits beside `RESEARCH.md` under the acd templates, with its entry in the
  manifest and the artifact list. Regenerate goldens with the harness.

## Verification step

Write a scratch milestone with a `DECISIONS.md` holding one complete entry, one with no Evidence,
one with `Evidence: none` and a duplicated id. `aof work doctor <NN> --json` answers exactly two
`decision-incomplete` and one `decision-duplicate`, all errors. Delete the file: nothing.

A wrong build shows as `none` read as evidence, or as a finding on a milestone with no register.

## Out of scope

- The map's `decided D<n>` and the lane that anchors it — 02.
- Any command prose that writes entries — 03 and 05.
- Checking that an evidence pointer resolves to a real file — not in the SPEC; a later lint.
