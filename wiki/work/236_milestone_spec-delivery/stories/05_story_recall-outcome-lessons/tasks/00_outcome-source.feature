@cli @work @memory
Feature: Learn from accepted spec work

  Rule: R1 · A spec outcome can contribute facts and lessons independently
    @executable
    Scenario: E1 · A fresh session sees the correction once
      Given accepted spec 12 delivers CSV export and records R1 about descending order under Lessons
      When I ingest twice and recall from a fresh session
      Then 12 contributes one export capability and one lesson about the missed sort
      And the lesson cites the original OUTCOME heading line and its feedback reference
      And the lesson text is absent from the capability and gap results

    @executable
    Scenario: E2 · A clean spec has no retrospective obligation
      Given accepted 13 has only a Delivered section in OUTCOME
      When I validate, doctor and index it
      Then I see the capability, no lessons and no missing retrospective or verification warning

    @executable
    Scenario: E3 · A draft has no standing as a delivery
      Given unfinished spec 14 has a draft outcome containing a capability and a lesson
      When I rebuild memory
      Then neither record is returned as accepted work

    @bug @finding-F-09 @executable
    Scenario: Only published evidence supplies the lesson
      Given a signed spec and an outcome with a different receipt
      When I read the lesson from the selected work item
      Then the shared publication reader withholds the lesson
