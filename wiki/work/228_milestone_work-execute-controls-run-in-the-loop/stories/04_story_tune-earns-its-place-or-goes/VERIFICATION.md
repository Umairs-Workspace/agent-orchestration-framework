---
doc: verification
---
# 228/04 · Tune and the acceptor commit a proposal or are removed — Verification

## Verdict: delete

Measured before any code changed (ADR-005 §2, task 00): 0 commit-eligible proposals, so tune and the
acceptor are removed (Rule R4). Nothing is clear of every bar.

## The measurement (task 00, E6)

Taken 2026-12-11 on this repository at `ce4892db` plus 228/03's working-tree change, which touches
neither tune nor the acceptor. Commands: `aof work tune --json` (17,513,541 bytes, redirected to a
scratch file and filtered) and `aof work acceptor --json` (32,957 bytes). `git status --porcelain`
was identical before and after both: neither wrote anything.

**Tune's proposals: 60.** 57 are `story-sizing` with no target, 2 target a prompt and carry no class,
and 1 is a `cap-adjustment` of `work.loop.reviewRounds`.

**Each standing obstacle, with the number of proposals it blocks** (tune's headline: "7 distinct
obstacle(s) stand between 60 proposal(s) and a commit"):

| obstacle | kind | permanent | proposals |
|---|---|---|---|
| `accepted-items-absent` | unknown | — | 60 |
| `decision-site-consumer` | limb (3 knobs examined, 1 consumed, 2 remaining) | — | 59 |
| `no-target-to-change` | lane | yes | 57 |
| `target-absent-from-tuning-edge` | lane | no | 2 |
| `no-prompt-revision` | uncomputable change | — | 2 |
| `patch-part-missing` | uncomputable change | — | 1 |
| `no-step-proposed` | construction refusal | — | 1 |

**The acceptor's eligible count: 0** of 3 rows (threshold: count 8, level 20, budget 11).

| key | admissibility | verdict | why not eligible |
|---|---|---|---|
| `work.loop.reviewRounds` | admitted | construction-refused | `trial-unit-undeclared` |
| `work.loop.buildNoProgressRounds` | not-admissible | construction-refused | `not-admissible`, `trial-unit-undeclared` |
| `work.autonomous.maxAttempts` | not-admissible | construction-refused | `not-admissible`, `trial-unit-undeclared` |

Against the outline's rule (task 00), no row reaches keep. The one admitted row carries a construction
refusal, and the other two are not admissible.

## What `accepted-items-absent` measures (task 00, E8)

It is the rounds counter's answer (`roundsToAccept`, `packages/work/src/counters.mjs`) when no item
handed to it is `status: "done"` with a parseable `acceptedAt`. Tune builds that corpus in
`roundsItems` (`packages/work/src/commands/tune.mjs`) as `{ item, runs }` only. That shape has no
`status` and no `acceptedAt`, and it keys the item as `item` rather than `ref`. So all 424 items are
unmeasured by construction. The reading examined 764 runs, of which 454 carry a session id.

**Does reading each done item's acceptance date clear it?** It clears this unknown itself. Handing
each item's status and acceptance date in would do it, as `aof work counters` already does
(`acceptedAt` is a done item's `updated`).

**What clearing it would take beyond that, which counts against keep:**

- The counter then requires every run an item consumed before acceptance to carry a session id.
  310 of the 764 runs carry none, so those items go `missing` and the reading becomes
  `run-attribution-absent`.
- The one admitted proposal is still refused at construction (`trial-unit-undeclared`). Its patch
  also names no `to` and no step (`patch-part-missing`, `no-step-proposed`).

ADR-005 rejects wiring every obstacle, and the operator dropped the wiring at Contract (228/04 Q1).
