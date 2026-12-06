@executable @bug @finding-F-06 @cli @adapter @board
Feature: Naming the repo keeps the workspace's links, and init adopts the items it already links

  WHY. After the operator ran "aof work board init linear --set board.initiative=software-factory"
  on 2026-12-06, "aof work board publish --dry-run" planned to create all nine items published on
  2026-12-05 (F-06). The link journal was named by every board: value, so adding repo and initiative
  named a new, empty journal. And the nine carried no Repo label, which every read asks for once the
  repo is named. The operator chose init as the one adoption path (2026-12-06): it labels the items
  the workspace already links, so a label removed later still reads as missing (E9).

  Rule: R3 · Each repo reads and writes only its own items
    Scenario: A value added to board: keeps the workspace's links
      Given milestone 00 is published under a definition whose journal is named by every board: value
      When the definition declares identity [workspace, team] and board.initiative is added
      Then "aof work board publish --dry-run" plans to verify each published item, and creates none
      And the dry run renames nothing, and the first write names the journal by workspace and team with its links

    Scenario: Init labels the items the workspace already links and files its projects under the initiative
      Given project 00 and issue 00/01 are linked and carry no Repo label, and a teammate's issue is not linked
      When "aof work board init linear --set board.initiative=software-factory" runs, first as a dry run
      Then the dry run lists the two items to label and the project to file, and writes nothing
      And the real run adds Repo/software-factory to both, keeps the teammate's label on 00/01, and files 00 under the initiative
      And the teammate's issue is not labelled, and a second run changes nothing
