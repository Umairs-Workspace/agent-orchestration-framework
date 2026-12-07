# 222/01 · Example map

## R1 · Run the installed reviewer in a fresh session on either runtime

- E1 · A story has a completed Claude build with a known maker session and a captured change. When the loop invokes the existing review drive with its own Claude selection, a distinct Claude session starts the installed review command with the story change and its selected model and effort. [proposed]
- E2 · Continue fixed a Blocker after the first Codex review. When the next independent pass starts, a new Codex thread receives the fix delta and prior Blocker without inheriting maker or reviewer conversation. [proposed]
- E3 · An agent build adds an untracked implementation file while an unrelated change already existed before the build. When the reviewer receives its change context, it sees the new file and the story delta without attributing the pre-existing change to the builder. [proposed]

## R2 · Report findings without fixing the reviewed code

- E4 · A loop-owned reviewer finds a locked contract violation in a changed file. When it completes review, the result identifies the story, build/change and review run with severity, location, evidence and a classified Blocker and leaves implementation and tests untouched. [proposed]
- E5 · The review session exits successfully but its durable result is absent. When the shell consumes the result, review is incomplete and no clean verdict or promotion is recorded. [proposed]
- E6 · An operator used teach, built the story and requested review. When the reviewer reproduces a Blocker, it reports the finding to the operator and starts no continue fix. [proposed]
