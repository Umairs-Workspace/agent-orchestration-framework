# 219/03 · Linear conformance

## Mechanism

Follow 209/05 exactly, with Linear as a third board. `linear-board.mjs` is the recorded workspace
that outlives one process, the counterpart of `board-adapter.mjs`. Issues, projects, relations and
history live in a JSON file in the subject project, every request reads and rewrites it, and the
token endpoint and team metadata come from `linear-recordings.json`. It answers the Linear example's
GraphQL documents through `createLinearAdapter`'s injected transport, so the shipped adapter runs
unchanged. A scriptable `edits` list applies a teammate's change, either before the next request
or between a read and the following write. That is what makes E3 and E4 distinct. The history it
keeps marks those edits with a non-app actor.

`file-adapter.mjs` gains a `linear` entry beside `azure` and `alternate`, and the replay loop in
`work-stream.test.mjs` runs the 150 captures for it. The file already declares
`independentCases`, so the new lane splits across workers. Measure the gate-shaped run once and
record it (m209/R3).

The loop and conflict cases reuse the 209/05 task02 shape over the recorded Linear board. The
publish-stream cases run the public verb against the Linear and Azure recorded boards with the
seed, and interrupt by failing the transport after the third create.

## Verification step

Focused runs of `work-stream.test.mjs`, filtered first to the Linear lane, then to the 219/03
cases, then to the whole file once. Then the live evidence from this MacBook against the operator's
workspace, in the order of `03_live-linear.feature`. The project for E9 is the one the operator
names at the run (EXAMPLES Q1). Its tracking stays on Linear afterwards.

## Out of scope

The adapter's own unit cases and the A1–A5 measurements (219/01). Worker-node behaviour
(219/04). Webhooks and board-to-board moves (SPEC).
