---
doc: verification
---
# 247 · A session AOF starts keeps the Claude sign-in it was given — verification

## Build red probes

The cases were written first and failed on the unchanged code: the sign-in variables were removed from every kind of session. They pass with the change.

## Verification evidence

- **@executable, E1 to E3: green**, 2026-12-23, on the final code in a clean Linux container. The cases sit in `packages/execution/test/session-model.suite.mjs` (76 of 76), `test/loop/warm-start-local-drive.test.mjs` (12 of 12) and `test/loop/unattended-launch-envelope.test.mjs` (30 of 30). verifies → tasks/00.
- **Independent review:** a read-only judge checked every consumer of the list of kept names and found no defect.

## Contract changes during the build

Only the feature's tag, corrected to one the project declares.

## Accept decision

Accepted 2026-12-23. Every scenario has evidence, `aof work validate 247` passes and no blocker finding is open. The contract check measured from `b858b448`, the commit that first recorded the story, after it was built; so it does not cover the changes listed above.
