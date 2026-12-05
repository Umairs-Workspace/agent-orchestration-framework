@cli @work @board
Feature: Init connects software-factory to the VoiceVox Linear workspace
  Rule: R5 · Init prepares the board and keeps what exists
    @manual
    Scenario: E14 · The live run adopts the hand-made setup
      Given software-factory, the VoiceVox workspace as set up by hand on 2026-12-05, and the AOF app
      When the operator runs "aof work board init linear" in a terminal and types the app's client ID and secret
      Then VERIFICATION records what was adopted, what was created, which descriptions were filled, and whether Linear granted the admin scope
      And "aof work board access" passes in the same terminal

    @manual
    Scenario: The hand-made "AOF type" labels are removed
      Given the "Work type" labels exist on VoiceVox
      When the "AOF type" issue and project label groups are deleted in Linear
      Then VERIFICATION records their removal, with no AOF item labelled by them
