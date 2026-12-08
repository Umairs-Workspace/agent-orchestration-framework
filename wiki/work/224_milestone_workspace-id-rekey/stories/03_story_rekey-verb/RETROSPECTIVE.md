---
doc: retrospective
promotionFrom: 1
---
# 224/03 · The operator previews and applies a rekey with one verb, on each node — retrospective

## R1 · The live scenario named machines the operator does not verify on

**Kind:** mistake · **Area:** process · **Stage:** refine → verify · **Owner:** product-owner · **Raised by:** operator (verify, 2026-12-08) · **Promoted to:** none

**What happened:** Refine wrote E10 as a rekey "on the Windows control node and on a worker". The
SPEC also listed those machines as a dependency, because "this MacBook holds no duplicate ids".
At verify the story was held `in-review`, and the operator was handed a push-and-run-on-Windows
plan. The operator rejected it: work items must not depend on another machine. E10 was rewritten to
this node. A real duplicate was seeded in the live stores by publishing a scratch project unpinned,
then pinned, and the rekey ran live here in minutes.

**Why:** Refine read the build-and-deploy rules' description of other nodes as the place to verify,
and treated "this node has no duplicate" as a fact to route around. It could have created one.

**Lesson:** A live scenario runs on the node the operator verifies on. When the condition it needs
is absent, the scenario seeds it with the product's own writers, and never names another machine.

**Refs:** ../../STATE.md (Progress, 224 verify); ../../VERIFICATION.md (224/03 evidence, E10).

## R2 · A new verb's whole-tree pins were left for the gate

**Kind:** mistake · **Area:** process · **Stage:** build (review) · **Owner:** developer · **Raised by:** verifier (pre-gate sweep) · **Promoted to:** none

**What happened:** The verb's review ran its own suites and FF-22403. Five reds waited in controls
it did not select: the mesh package's native command pin, the CLI bijection probe, FF-16004's
module ceiling, two silent catches and an undeclared fact writer (VERIFICATION F-03 to F-05, F-07,
F-08). The ceiling red was a real cost: every `aof` command loaded six modules for this verb.

**Lesson:** A story that adds a verb runs the whole of `test/arch` and the usage and count suites
before its review closes. It loads its engine where the verb runs, as `work:advise` does.

**Refs:** ../../VERIFICATION.md (Findings).
