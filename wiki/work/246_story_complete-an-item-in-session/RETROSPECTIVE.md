---
doc: retrospective
promotionFrom: 1
---
# 246 · One command completes a work item in the session you are in — retrospective

## R1 · Spec acceptance still read evidence only the loop could write

**Kind:** mistake · **Area:** architecture · **Stage:** build · **Owner:** architect · **Raised by:** developer · **Promoted to:** none

**What happened:** 244 made every plan step a verb an operator can run, and recorded in its own gaps
that a spec milestone's approval had no test. The spec evidence reader still matched on
`brief.loop.phase`, so a spec milestone built, approved and verified by hand could not be accepted.

**Why:** the acceptance-criteria path was driven end to end by hand and the spec path was not. The
known gap was written down and left.

**Lesson:** when a rule covers every kind of delivery, drive each kind end to end by hand before
accepting it. A gap that names an untested path is a likely defect in it.

**Refs:** 244 R1, 244 `OUTCOME.md` `## Gaps`, `tasks/01_a-spec-milestone-is-accepted-on-hand-recorded-runs.feature`

## R2 · A message a command must send mid-run was left out

**Kind:** mistake · **Area:** contract · **Stage:** build · **Owner:** developer · **Raised by:** operator · **Promoted to:** none

**What happened:** `/aof:start` was told to print a `/goal` line before starting. Scripted runs on two
models skipped it through several rewordings, while the closing report was written every time. The
operator then found the hand-written instructions too much to remember.

**Why:** text a session should send part-way through competes with the work, and in a scripted run it
has no reader. Rewording did not change that.

**Lesson:** when the operator needs an exact line of text, give it its own command whose whole output
is that line. Do not rely on a long-running command to say it on the way.

**Refs:** `## Findings` F-01, `tasks/00_an-item-is-completed-in-session.feature`

## R3 · Live runs found what the tests could not

**Kind:** near-miss · **Area:** process (testing) · **Stage:** verify · **Owner:** qa · **Raised by:** developer · **Promoted to:** none

**What happened:** every render test passed while the live runs showed the missing goal line and a
decision written after its build started, which acceptance refused as stale.

**Why:** a test of a rendered command reads its words, not what a session does with them.

**Lesson:** run a new command for real on a small item in a throwaway repository before accepting it.

**Refs:** `## Findings` F-01, F-03
