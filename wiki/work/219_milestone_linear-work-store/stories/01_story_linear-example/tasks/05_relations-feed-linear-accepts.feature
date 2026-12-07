@executable @bug @finding-F-04 @cli @work @board @adapter
Feature: The change feed reads relations with the arguments Linear accepts

  WHY. Verify ran the adapter's poll against VoiceVox on 2026-12-06. Every poll after the first
  failed with HTTP 400: "Unknown argument "filter" on field "Query.issueRelations"" (F-04). The
  feed asked Linear for the relations updated since its cursor, and Linear's issueRelations has no
  filter. The recorded workspace accepted the filter, so no recorded case could fail. Introspection
  shows orderBy: updatedAt, and a measured read answers newest first. The recorded workspace now
  refuses a filter on issueRelations with Linear's HTTP 400, so the old document fails there too.

  Rule: R4 · The change feed reports every tracked change since its cursor, and who made it
    Scenario: The feed reads relations newest first and pages back only to its cursor
      Given 60 relations on issue 17/02 made before the cursor, and one a teammate made after it
      When the adapter reads the changes since the cursor
      Then 17/02 is reported, marked foreign
      And one page of relations is read, with no filter argument

