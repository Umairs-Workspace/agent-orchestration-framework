---
doc: retrospective
promotionFrom: 1
---
# 222 · The loop runs an independent code review after continue — retrospective

The stories' own lessons live in their folders (00–03 `RETROSPECTIVE.md`). These are the lessons the
milestone's close taught: what the whole-tree gate found once all four stories were done.

## R1 · Derived files committed on the CRLF checkout carried wrong hashes to the gate

**Kind:** mistake · **Area:** process · **Stage:** build · **Owner:** developer (loop lane) · **Raised by:** verifier (regression gate) · **Recurs:** 124/02/R1 · **Promoted to:** none

**What happened:** The gate was red on 16 manifest and render cases and 2 lock cases. 222/01's lane
commit regenerated `packages/acd/assets/manifest.json` on the Windows CRLF checkout. That stamped
CRLF-rendered hashes for `teach` and `design-system`, two members 222 never touched, and 02 and 03
carried them forward (F-06). 222/03's hand-committed lock hashes left
`.claude/commands/aof/verify.md` at a value no render produces here (F-07). Regenerating on this LF
checkout restored the exact pre-222 manifest. One lock line was corrected from disk.

**Why:** Every story lane ran on the checkout that produced the drift, so the manifest controls were
green in the lane and red everywhere else. The STATE notes already called the Windows checkout's render
drift pre-existing, which made a new drift look like the old one.

**Lesson:** Regenerate derived artefacts (the bundle manifest, the lock's hashes) only on an LF
checkout, or prove them with `arch/ADR-002` and FF-12405 leg 9 there before committing. Compute a lock
hash from the file on disk with `hashContent`, never copy it from the manifest. A drift labelled
"pre-existing on the base" is checked against the base's own bytes before it is waved through.

**Refs:** VERIFICATION.md F-06, F-07; REGRESSION.md row 282ed8f0; commit 975941ac.

## R2 · The gate found an audit and three pins that no story lane selected

**Kind:** near-miss · **Area:** process · **Stage:** verify · **Owner:** verifier · **Raised by:** verifier (regression gate) · **Promoted to:** none

**What happened:** 222's edits around audited child-process calls in `codex-app-server.mjs` and
`commands/loop.mjs`, plus a new git wrapper in `review-result.mjs`, left the runtime audit stale (F-08).
Three pins moved with 222's own surface: the drive's closed input schema (`review`), review.md's
`--reviewed` hand-back and verify's `--skip-code-review` hint (F-09). None was in a story lane. Each
story's retro had named the controls its own `files:` missed. These four sat between stories, or were
moved by a later story's change to an earlier story's surface.

**Why:** The per-story lessons are written for the next story's refine, not for the milestone's
pre-gate sweep, and no sweep before the gate covered `test/bundle/core-workspace.test.mjs` or the
suites that pin command inputs and argument hints. A `test/arch` sweep would not have reached them.

**Lesson:** Before the one gate, sweep `test/bundle/core-workspace.test.mjs` whenever an audited module
was edited, and grep the test tree for every closed schema or argument hint the milestone changed
(`createPhaseDriverCommand(`, `argumentHint`, the procedure's hand-back line) and run what pins them.

**Refs:** VERIFICATION.md F-08, F-09; commit 975941ac.

## R3 · A fixed answer limit lost to a macOS exec stall caused by a neighbouring suite

**Kind:** near-miss · **Area:** code · **Stage:** verify · **Owner:** developer · **Raised by:** verifier (regression gate) · **Promoted to:** none

**What happened:** 221's advisor cases timed out in the gate and again in the solo retry, but passed
alone. They failed every time after the gate-propagation suite in the same process. Measured: that
suite drives `syspolicyd` to about 85% CPU, and every `node` launch machine-wide stalls at `_dyld_start`
for 6–15 s. The stand-in had a fixed 10 s answer limit (F-10).

**Why:** A limit meant to bound a hung child was also the success path's budget, and the stall is
outside the process: neither the suite alone nor a load-free retry shows it.

**Lesson:** A test's time limit on a child that answers bounds failure, not speed: give answering
cases a generous limit (here 60 s), and pass a short one only in the cases about the limit. A red that
follows one neighbour in every run is a pairing to reproduce (`test-shard.mjs <neighbour> <suite>`),
not a flake.

**Refs:** VERIFICATION.md F-10; commit 975941ac; `packages/execution/test/model-ask.suite.mjs` `ANSWER_LIMIT_MS`.
