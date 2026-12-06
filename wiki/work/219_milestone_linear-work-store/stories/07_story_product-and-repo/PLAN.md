# 219/07 · Product and repo

## Mechanism

All of it is in the Linear template. Shared code changes nothing (FF-21901).

- **Definition.** `board.initiative` and `board.repo` join `board:` in `board.yaml`. The adapter
  resolves both once per process, beside the team. They are the initiative by name and the label
  `Repo/<repo>` from the workspace label group "Repo".
- **Filtered reads.** `issueFilter` and `projectFilter` gain `labels: { some: { id: { eq } } }`
  for the Repo label. Every read and the change feed go through them. `refsOf` and `lookup` ask
  through the same filters, so a related item from another repo comes back as unknown. It is then
  left out of `dependsIds`, and kept when relations are deleted. The relation write deletes only
  relations whose other end it read.
- **Labels on write.** `valuesFor` stops sending `labelIds: [work type]`. A create sends the work
  type and Repo labels. An update adds them (`addedLabelIds`, or the current labels plus the two),
  and removes only a stale work-type label from the same group.
- **Initiative.** After a project create or verify, `initiativeToProjectCreate` runs unless the
  project already belongs to the initiative. Nothing ever removes an initiative.
- **Setup.** `setup` defaults `board.repo` to the project folder's name and finds or creates the
  initiative and the "Repo" group with the repo's label, using the same created, adopted or
  refused reporting as 219/05. `setup.json` carries their descriptions. The token's scope adds
  `initiative:read` and `initiative:write`.

Issues never get `projectMilestoneId` in an input, so a team's project milestones are untouched.

## Verification step

`test/work/board-repo.test.mjs` runs over the recorded Linear workspace, seeded with two repos'
items on one team, and asserts each scenario through the public verbs. `board-init.test.mjs` gains
the initiative, label and repo-name cases. The golden Linear lane must replay unchanged with
`board.repo` set. Task 03 is the operator's live init on VoiceVox.

## Out of scope

Dependencies across repos. Workspace documents on the initiative. Sub-initiatives (Enterprise only).
