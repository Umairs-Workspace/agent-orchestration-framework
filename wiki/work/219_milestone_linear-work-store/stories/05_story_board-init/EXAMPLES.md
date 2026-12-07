# 219/05 · Board init — example map

## R1 · Board templates ship with AOF and are chosen by name
- E1 · "aof work board init" with no name lists linear and azure-devops, one line each, and writes nothing [proposed]
- E2 · "aof work board init jira" is refused with board-template-unknown, naming linear and azure-devops, and writes nothing [proposed]
- E3 · "aof work board init ./our-board" installs a team's own template folder that holds a template.yaml and a board.yaml [proposed]

## R2 · Init installs the template into the project and selects it
- E4 · software-factory has no work.store. "aof work board init linear" copies the template to .aof/boards/linear/ and sets work.store.manifest to .aof/boards/linear/board.yaml [proposed]
- E5 · A project whose manifest names .aof/boards/azure-devops/board.yaml runs "init linear": refused with board-init-other-board, and nothing is written [proposed]
- E6 · Init runs again where .aof/boards/linear/ is already installed and its board.yaml was edited to team VOI: the copy is adopted and the edit is kept [proposed]

## R3 · Init signs this node in through the template's adapter
- E7 · No credentials file: init asks for the client ID, then the client secret without echoing it, writes ~/.aof/credentials/linear.json at 0600 and mints a token to check it [proposed]
- E8 · A credentials file Linear accepts: init asks nothing about sign-in [proposed]
- E9 · Linear answers 401 to the secret typed: init says the secret was refused and asks again. The refused secret is not kept [proposed]
- E10 · No terminal and no credentials file: init fails, naming the credentials file and saying to run "aof work board init linear" in a terminal. Nothing is prompted [proposed]
- E11 · azure-devops with "az" signed in: sign-in passes. With "az" signed out: init names "az login" [proposed]

## R4 · Init picks the team
- E12 · The app reaches one team, VOI: init chooses it without asking and writes board.team: VOI [proposed]
- E13 · The app reaches VOI and OPS: init asks which. With --set board.team=VOI, it asks nothing [proposed]

## R5 · Init prepares the board and keeps what exists
- E14 · VoiceVox as of 2026-12-05: its states and project statuses are adopted, and the "Work type" group with Epic, Story, Task, Chore, Research, Acceptance and Prototype is created for issues and projects, each with its description [proposed]
- E15 · The project status Paused exists with no description: init gives it the template's description. In Review already reads "All work is built and waiting for review or acceptance": init keeps that text [proposed]
- E16 · Init runs a second time: nothing is created or changed, and it reports the board ready [proposed]
- E17 · Linear refuses the admin scope: nothing is created. Init lists each missing status and label by name with where to create it, and exits 1 [proposed]
- E18 · --dry-run lists the copy, the manifest change, whether sign-in is needed and each item it would create, and writes nothing, not even credentials [proposed]

## R6 · The board verbs live under "aof work board"
- E19 · "aof work board publish --dry-run" previews the stream's publication, as publish-stream did [proposed]
- E20 · "aof work board-access" still runs and prints "renamed: aof work board access" on stderr. "aof work resync-board 17/02" does the same for "aof work board resync" [proposed]
- E21 · A conflict stop names "aof work board resync 17/02" as its remedy [proposed]

## R7 · No secret leaves the credentials file
- E22 · Init's --json answer, its messages and the recorded responses carry no client secret, token or Authorization value [proposed]

## Questions
- Q1 · business · answered · Is "aof work board" the right name for the group, given "the board" also names the local web view that "aof work ui" serves? Answered by the operator on 2026-12-05: keep "aof work board".
- Q2 · technical · defaulted ADR-006 · Where do templates live? In @aof/work's assets/boards/, read through the package asset class.
- Q3 · technical · defaulted ADR-006 · How does a script run init without a terminal? Values come from --set, and sign-in needs an existing credentials file. No flag carries a secret.
- Q4 · technical · defaulted ADR-006 · Does a client-credentials app get the admin scope? Unknown until the live run. Both answers are recorded, and a refusal falls back to listing what is missing (E17).
