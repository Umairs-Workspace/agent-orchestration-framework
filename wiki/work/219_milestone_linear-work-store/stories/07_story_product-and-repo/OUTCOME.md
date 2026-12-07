# 07 · A product spans repos on one Linear workspace without their work mixing — Outcome

## Delivered

### Each product is an initiative
`board.initiative` names the product's Linear initiative. Init creates it or adopts it, every project write files the project under it, and AOF never removes a project from an initiative it did not set. software-factory's milestone 00 sits in the "software-factory" initiative on VoiceVox.

### Every item names its repo
`board.repo`, the folder's name unless set, is a workspace "Repo" label every project, issue and sub-issue AOF writes carries. A write adds the work type and Repo labels and keeps every other label.

### Each repo reads only its own items
Every read and change-feed query asks for the repo's label, so two repos' refs never mix. A relation to another repo's item is neither read nor deleted, and an item whose Repo label is removed reads as missing and stops work. A team's own issues, which carry no ref, are never stream items (F-03).

### Naming the repo keeps every link, and init adopts what is linked
The Linear template declares `identity: [workspace, team]`, so the link journal keeps its name when `repo` or `initiative` is added, and a journal named the old way is adopted at its first write claim. `board init` adds the Repo label to every item the workspace already links and files its linked projects under the initiative. A dry run lists both, and a repeat changes nothing (F-06).

### Project milestones are the team's
AOF never sets or clears an issue's project milestone.

## Assumptions

- **Labels are added one at a time** — adoption uses Linear's `issueAddLabel` and `projectAddLabel`. An ordinary write still replaces the label set when AOF's own labels change, so a teammate's label added between AOF's read and that write is lost.

## Gaps

### Refreshing an installed template's code
- **Status:** open
- **Discharge condition:** init replaces a template's adapter, setup and transport while keeping the project's edited `board.yaml`, under criteria for a team that edited its adapter.
software-factory's copy was refreshed by hand at verify. Another installed copy keeps whatever template code it was installed with.
