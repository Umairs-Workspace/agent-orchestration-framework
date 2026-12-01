# 213/02 · The map closes a question by a decision — build plan

## Mechanism

This is 193/00 and 193/01 again, for a second kind of closer. Follow `researched F<n>` exactly:

- In `map.mjs`, add `decided` to `PROVENANCE` and `QUESTION_STATES`, a `DECIDED` pattern beside
  `RESEARCHED`, a branch in the state reader and in `readExample` (filling a new `decision` field,
  as `finding` is filled), and `decided` in `EARLIER_LABEL`. The closer table gains `decided` for
  `policy`, `business` and `domain`. A new query, shaped like the research-claims query, lists
  every line that cites a decision. `provenanceClaims` leaves those lines out.
- In `story-probe.mjs`, read `DECISIONS.md` from the same folder `researchDocOf` resolves, as
  `extensions.examples.decisions`. The file name comes from the register's module, not a literal.
- In `doctor-lane.mjs`, resolve each decision claim with `readDecisions` (from
  `@aof/contracts/decision-record`): unresolved, incomplete, or settling another token is one
  finding, `example-decision-unanchored`. The token a question line must be settled by is
  `<story ref> Q<n>`; an example's is its own `E<n>` or the question its rule's decision settled.
- In `build-door.mjs`, add the code to the set the door refuses on.

Keep the module's zero imports: `map.mjs` spells the `D<n>` id; FF-21302 compares it with the
register's over a shared table.

## Verification step

Write a scratch milestone with a story whose map holds one `policy` question `decided D1`, one
example `[decided D1]` carried as a Scenario, and a `DECISIONS.md` whose D1 settles that question.
`aof work doctor <story> --json` reports no `example-*` error and `aof work continue <story>`
succeeds in the scratch project. Then break D1 three ways (remove it, point its Settles elsewhere, drop
its Evidence line): each answers `example-decision-unanchored` and the door refuses.

A wrong build shows as the doctor passing with D1 removed, or as 193/00's map gaining a finding.

## Out of scope

- The template comment and refine's prose that write `decided` — 03.
- Judging the register's own entries (`decision-incomplete`) — 01's lane; this lane only asks
  whether the entry a map cites resolves and is complete.

## Known traps

- `EARLIER_LABEL` decides when two bracketed labels on one line are malformed. Measure again that
  no delivered map holds the bracketed word `decided` earlier in an example's text.
- 134/FF-13402's single-home sweep matches runs of the vocabularies in runtime modules; the new
  word must be spelt only in `map.mjs`.
