# The Azure DevOps board template

`aof work board init azure-devops` installs this template into the project's
`.aof/boards/azure-devops/`, selects it, checks that `az` is signed in, and asks for the
organization and project when `board.yaml` still holds the placeholders. Pass them without a prompt
with `--set board.organization=<org> --set board.project=<project>`.

## What an administrator sets up first

The project uses an inherited process (`board.process`, "AOF Agile" by default) with the work item
types the definition maps (Feature, User Story, Task, Chore, Spike, UAT, Prototype), their states,
and three custom fields: `Custom.AofRef`, `Custom.AofKey` and `Custom.AofMembership`. `init`
creates none of these.

## Signing in

AOF signs in through the Azure CLI as the account that runs it: `az login`. On a mesh, run it in
the daemon's own environment, since that is where AOF calls `az`.
