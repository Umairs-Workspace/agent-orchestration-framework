---
type: chore
number: 251
slug: sessions-started-together-keep-their-own-id
title: "Sessions started together keep their own session ID"
status: in-progress
owner: developer
created: 2026-12-23
updated: 2026-12-23
depends: []
schema: 1
aofVersion: 0.1.0
---
# 251 · Sessions started together keep their own session ID

## Intent

AOF took a new Claude session's ID from the first new transcript in the project's folder. When several
sessions started there together, they all recorded the same ID. AOF ends a session when the transcript
under its recorded ID says the work is finished, so the others were stopped early. AOF now chooses the ID
and gives it to Claude with `--session-id`.

Evidence: on 23 December 2026, three security reviews for ai-workforce-platform 23 recorded one ID
between them and had to be restarted one at a time.

## Definition of Done

- [x] A fresh Claude session is launched with `--session-id`, using a new ID for every drive. A resumed
      session keeps its own ID and gets no such flag.
- [x] The driver waits for that session's transcript and ignores every other new one in the folder.
- [x] Two real sessions started together in one folder record different IDs, each naming its own transcript.
- [x] The affected suites pass, apart from failures already present at `e1aae5eb`.
- [x] `aof work validate` passes for this chore.

## Notes

Checked on 23 December 2026 with two real sessions started together in this repository. Before the fix,
both recorded one ID. After it, each recorded its own and that ID's transcript held its own instruction.

The affected suites still have failures, and every one also fails on a clean copy of `e1aae5eb`.

The wait for the transcript stays, because it is also how AOF knows Claude accepted the instruction.
The watch can still be called without an ID, as before, but no driven session does that.
