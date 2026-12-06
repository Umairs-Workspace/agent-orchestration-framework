@executable @bug @finding-F-09 @cli @work @board
Feature: A task ticked in the STORY template's code-span form reaches the board done

  WHY. software-factory pushed its 21 task sub-issues to VoiceVox on 2026-12-06, every task ticked,
  and all 21 arrived in Todo (F-09). Its stories list tasks as AOF's STORY template writes them,
  "- [x] `tasks/00_store.feature` — …", and the push read a tick only from a Markdown link,
  "- [x] [title](tasks/00_store.feature)".

  Rule: R2 · Documents, tasks and diagrams have one place each on the board
    Scenario: A task ticked in the STORY template's code-span form reaches the board done
      Given story 00/01 lists "- [x] `tasks/00_feed.feature` — the feed is read" and "- [ ] `tasks/01_client.feature` — the client pages"
      When "aof work board push 00/01" runs
      Then sub-issue 00/01/00 is Done and 00/01/01 is Todo
