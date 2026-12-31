---
type: chore
number: 254
slug: start-runs-phase-commands-and-approve-recovers
title: "Start runs the phase commands, and approve recovers from a stopped loop"
status: done
owner: developer
created: 2026-12-25
updated: 2026-12-28
depends: []
schema: 1
aofVersion: 0.1.0
---
# 254 · Start runs the phase commands, and approve recovers from a stopped loop

## Intent

Three faults found while running items 03 and 04 in software-factory on 25 December 2026.

`/aof:start` told the session to read each phase's file and follow it, so the session did the phases by hand
and never ran `/aof:verify`. It now runs each phase's own command.

`aof work approve` sent the answer to the loop that asked, even when that loop had stopped. With its branch
merged, the run record was left waiting, `approve` refused, and `aof work questions` listed nothing.

A session asked to verify an item did the checks by hand and then told the operator, twice, to type the approval
command. A request to verify now goes through `/aof:verify`, which records that approval itself.

## Definition of Done

- [x] `/aof:start` tells the session to run each phase's command, and limits its ban to the terminal verbs
      that open a new session.
- [x] `/aof:start` no longer accepts a spec milestone itself: `/aof:verify` does.
- [x] `aof work approve` settles an approval left by a loop that has stopped, on that loop's own run.
- [x] An approval that a live loop is still asking goes through its question as before. One asked by a loop
      on another node is refused, naming the node.
- [x] `aof work questions` lists an approval left by a stopped loop, with the `aof work approve` line.
- [x] `/aof:verify` says to run it whenever the operator asks for a verify. It records their request as the
      approval before verify, once the checks pass.
- [x] A session a loop started is refused by `aof work approve` (`approve-operator`).
- [x] The new tests fail on `fc84195a` and pass here.
- [x] The generated copies and golden files match the changed commands.
- [x] The affected suites pass, apart from failures already present at `fc84195a`.
- [x] `aof work validate` passes for this chore.

## Notes

Checked on 25 December 2026 with 724 suite files, including every architecture check. 44 cases still fail,
and all of them also fail on a clean copy of `fc84195a`. The 85/00 check that failed there passes here. The
check on what each package may import still fails, now only for `work-loop`'s `drive.mjs`, which this chore
does not touch.

Not checked: a live session running the new `/aof:start` text.

`aof work stop` still leaves the question open, on purpose: `aof work resume` picks it up again.

The operator decided on 25 December 2026 that a session asked to verify an item must go through the verify
command. Recording the approval there follows from that decision and is the session's reading of it. An
`--autonomous` verify, one run by another command, and a judgement only a person can make are not covered.

### Verified on 28 December 2026

- The four new cases fail on `fc84195a` and pass on a clean copy of `b1e2a271` (39 of 39 in their suite).
- **One regression found and fixed.** The new wording put `/aof:verify` into the Codex copy of `aof-start`.
  The control that forbids it (FF-15405) was already red for `aof-generate-goal`, so a comparison by case name
  missed it. The sentence no longer spells the command that way, and the suite that pins it now refuses it.
- The failure messages of the 23 architecture files listed in the backlog chore
  `architecture-controls-pass-again` were compared before and after this chore. That was the only difference.
- Still red, and the same before this chore: `aof-generate-goal` in FF-15405, the `drive.mjs` imports in
  `yarn-installation`, and `autonomous-shell-out` b01.
- The operator ran `/aof:verify 254`, so the new verify text has now run in a live session. This chore's plan
  asks for no approval, so recording one was not exercised there. A session a loop started was refused by
  `aof work approve 254`.
