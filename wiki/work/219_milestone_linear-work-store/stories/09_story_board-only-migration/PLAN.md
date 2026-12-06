# 219/09 · Board-only migration

## Mechanism

No code. The operator runs the shipped verbs in software-factory, in a terminal on this control
node, after 06, 07 and 08 are installed (`node scripts/install-local.mjs --skip-ui`):

1. `aof work board init linear` again, to add `board.initiative`, `board.repo` and the Repo label
   group (07).
2. `aof work board publish --dry-run`, then `aof work board publish`, then `aof work board push`.
   This adds the tasks, the initiative, the labels and the text to the nine items published on
   2026-12-05 (219/03 E9).
3. `aof work board pull --check`, which must name no difference.
4. Once software-factory's milestone 00 is accepted, `aof work archive 00` (08).

Each step's output goes into this story's VERIFICATION.

## Verification step

The three tasks are the record. E6 is the operator's `@uat` sign-off that the team works from
VoiceVox.

## Out of scope

Milestone 00's own acceptance, which is software-factory's work. Other repos on VoiceVox.
