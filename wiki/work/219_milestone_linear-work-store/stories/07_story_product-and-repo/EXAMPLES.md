# 219/07 · Product and repo — example map

## R1 · Each product is an initiative that holds its projects from every repo
- E1 · software-factory's definition names board.initiative: software-factory. Publishing milestone 00 adds its project to that initiative [proposed]
- E2 · "aof work board init linear" creates the software-factory initiative when it is missing, and adopts it when it exists [proposed]
- E3 · A teammate also adds project 00 to a "Q1 roadmap" initiative. AOF keeps that, and only adds the initiative it was given [proposed]

## R2 · Every item names its repo
- E4 · Every project and issue AOF creates for software-factory, sub-issues included, carries the label Repo › software-factory. Linear does not pass labels to sub-issues, so AOF sets it on each [proposed]
- E11 · A teammate labels issue 00/03 "customer". AOF's next status write keeps "customer", where today it replaces every label with the work type [proposed]
- E5 · Board init sets board.repo to the repo's folder name, software-factory, unless --set board.repo names another [proposed]
- E6 · Board init creates the workspace "Repo" label group and the software-factory label when they are missing [proposed]

## R3 · Each repo reads and writes only its own items
- E7 · software-factory and voicevox-app each have a project "00 · …" on team VOI. "aof work list" in software-factory lists only its own 00, and no ambiguous-ref fault is raised [proposed]
- E8 · voicevox-app's project 03 blocks software-factory's project 00. software-factory reads no dependency of 00 on its own 03, and its writes leave that relation in place, where today they delete it [proposed]
- E9 · A teammate removes the Repo label from software-factory's 00. The next read reports 00's linked board item as missing, and stops [proposed]
- E10 · An edit to voicevox-app's issues does not appear in software-factory's change feed [proposed]

## R4 · AOF leaves a team's own project milestones alone
- E12 · A teammate adds the project milestone "Beta" to project 00 and assigns issue 00/03 to it. AOF's reads and writes keep both as they are [proposed]

## Questions
- Q1 · technical · defaulted ADR-008 · What is the Repo label's value? The repo's folder name, set once by board init and kept in board.repo.
- Q2 · technical · defaulted ADR-008 · Can an item depend on another repo's item? Not in this milestone. A read ignores the relation and a write keeps it, so a team may still draw one in Linear.
- Q3 · technical · defaulted ADR-004 · Which scopes does the app ask for? read, write, initiative:read and initiative:write. The grant accepts them (measured 2026-12-05).
