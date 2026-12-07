# 01 · A Linear project supplies the mapped reads, guarded writes and its own sign-in — Outcome

## Delivered

### A Linear definition and module a project selects
The Linear template maps the stream onto one team: milestones are projects, and stories and tasks are issues. Statuses, work-type labels and dependencies (project dependency, issue `blocks`) are mapped through `board.yaml`. A team that does not answer, or a mapping the team cannot hold, is refused before any write. No Linear URL, document or import appears outside the template (FF-21901).

### A control node signs in as the Linear app
Each control node mints its own client-credentials token for the "AOF" app. A 401 re-mints once, and each failure is named without a secret. Only control nodes hold the credentials (`access: control`).

### Reads, writes and the change feed work against live Linear
Full reads, reads by ID and guarded writes run on workspace `voicevox`. Every write's revision is checked first, because Linear cannot refuse a stale write. The poll reads the issues and projects updated since its cursor, and pages `issueRelations` newest first back to that cursor. A read by ID asks for as many rows as it names, so it costs about 1,080 points rather than 20,477.

### Linear's behaviour is measured, not assumed
A1–A5 are measured live and recorded in this story's VERIFICATION. They cover which changes advance `updatedAt`, how a create treats `sortOrder`, the price of a poll and a read, a second node's token, and a project history with no actor. The poll interval of 75 s comes from A3.

## Gaps

### A teammate's project dependency is not reported by the poll
- **Status:** open
- **Discharge condition:** the poll reports a project whose only change since its cursor is a dependency added or removed, through a project-relations read measured live first, at a cost A3's budget allows.
Linear does not advance a project's `updatedAt` for a dependency (A1), and the poll asks for projects by `updatedAt`. Reads and the write guard still see the dependency, so work verbs show it and AOF's next write to that project is refused as moved. Only the daemon's notice is missed (milestone F-11).
