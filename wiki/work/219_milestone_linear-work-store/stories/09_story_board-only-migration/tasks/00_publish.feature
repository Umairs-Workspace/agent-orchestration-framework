@cli @work @board
Feature: software-factory's nine published items gain their content without being created twice
  Rule: R1 · The nine published items gain their content and are never created twice
    @manual
    Scenario: E1 · The dry run lists what the migration will do and writes nothing
      Given software-factory on VoiceVox with its nine items published on 2026-12-05
      When the operator runs "aof work board publish --dry-run"
      Then VERIFICATION records the nine items to verify, the 21 task sub-issues to create, the initiative and Repo label to add, and the documents and diagrams to push
      And the board is unchanged

    @manual
    Scenario: E2 · The real run keeps the nine IDs and adds the rest
      When the operator runs "aof work board publish" and then "aof work board push"
      Then VERIFICATION records that the nine Linear IDs are unchanged, 21 sub-issues exist and every document was pushed

    @manual
    Scenario: E3 · A second run changes nothing
      When the operator runs both commands again
      Then VERIFICATION records that nothing was created or written
