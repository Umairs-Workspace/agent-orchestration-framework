---
doc: state
---
# 236 · Projects can mix spec and acceptance-criteria delivery by milestone — State

## Progress

Done on 2026-12-15. All seven stories were accepted. The project can mix
spec and acceptance-criteria delivery. Existing milestones retain their method.
New projects default to spec delivery. See [ARCHITECTURE.md](ARCHITECTURE.md)
for the decisions and [SECURITY.md](SECURITY.md) for the acceptance boundary.

## Verification

The targeted check on `f03ba35e` passed 768 cases across 40 suites.
All four controls resolved and all nine findings closed. The earlier
whole-tree attempt on `bd6d8f5a` timed out. See
[VERIFICATION.md](VERIFICATION.md) for evidence, limitations and warnings.
The build history is preserved in the pre-acceptance revision of this file.

### Story 04 evidence

List one promise per line under `## Acceptance` in SPEC.md. The ID stays
with the result through verification. An automated check names its exact case.

```md
- [order] agent | CSV rows follow the visible sort order.
- [headers] test export/empty | An empty table yields only the column headers.
- [display] human | The operator confirms the preview is readable.
```

- Assess before building. The loop asks the operator about the named human
  checks before verification, including in autonomous mode. Answer through
  `aof work answer <ref> "Approve"` or `"Reject"` and resume the run.
- Use `aof test <suite> --item <ref> --reason "check empty export"` to collect
  case evidence. AOF saves the named results under `execution/evidence/tests/`.
  The regression gate remains separate.
- During verification, use `aof work status <ref> --run <verify-id> --observe <file>`.
  The JSON file contains an array such as
  `[{"id":"order","procedure":"Compare descending CSV with visible rows","observed":"19, 7","verdict":"pass"}]`.
  Keep scratch inputs outside the tested tree. A changed file can invalidate evidence.
- Inspect `aof work status <ref> --evidence --json`. After all checks pass,
  `aof work status <ref> done` signs SPEC and publishes OUTCOME. A retry finishes
  an interrupted publication. The receipt on both documents keeps an unfinished
  draft out of the capability index.
- The owner lock coordinates AOF writers. An external edit can still race the
  final file rename. Linked board updates and filesystem writes remain separate.

### Delivery checks

- [x] Both runtimes demonstrate mixed delivery and compatibility with existing work.
- [x] Sign-off refuses unsupported evidence and preserves human approval requirements.
- [x] Escalation preserves history and outstanding controls across resume.
- [x] A fresh session can recall a spec lesson exactly once without a separate retrospective.
