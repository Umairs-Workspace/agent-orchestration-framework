@executable @bug @finding-F-03 @cli @adapter @board
Feature: A team's own issues that carry no ref are not stream items

  WHY. Verify ran "aof work find 00" in software-factory on 2026-12-06, and it refused with
  "The board returned multiple items for ref undefined" (work-board-ambiguous-ref). Team VOI holds
  four issues AOF never created, each with no ref in its title. The adapter reports each one faulted
  with a missing ref, as 219/01 E8 asks, and the shared snapshot then added every unlinked row as a
  stream item keyed by its ref, which is undefined. Two such rows made every work verb refuse (F-03).
  A teammate creating issues on the team is the normal case once the team works from Linear (219/09).

  Rule: R3 · Each repo reads and writes only its own items
    Background:
      Given a recorded Linear workspace on team VOI holding software-factory's published items

    Scenario: A teammate's issues with no ref leave the work verbs working
      Given a teammate creates two issues on team VOI whose titles carry no ref, and links neither to AOF
      When "aof work list" and "aof work find 00" run in software-factory
      Then both answer with software-factory's items, and no work-board-ambiguous-ref fault is raised
      And neither teammate issue is listed as a work item

    Scenario: A linked item that lost its ref still reports its fault
      Given issue 00/02 is linked and a teammate removes "00/02 · " from its title
      When "aof work find 00/02" runs in software-factory
      Then 00/02 reports the linear-board-record fault naming its Linear ID, as 219/01 E8 does
