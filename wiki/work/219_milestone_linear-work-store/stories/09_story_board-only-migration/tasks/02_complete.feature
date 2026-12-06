@cli @work @board
Feature: software-factory's milestone 00 completes the new way, with the operator's yes
  Rule: R3 · Milestone 00 completes the new way, with the operator's yes
    @uat
    Scenario: E6 · The operator archives accepted milestone 00 and only AOF's own files remain
      Given software-factory's milestone 00 is accepted
      When the operator runs "aof work archive 00"
      Then no Markdown document, .feature file or diagram SVG of milestone 00 remains in wiki/work
      And archive/00_milestone_ingest holds its mocks, run records and feedback
      And the operator signs off in VERIFICATION that the team works from VoiceVox

    @manual
    Scenario: E7 · Nothing is deleted before the operator runs archive
      Given milestone 00 is not yet accepted
      Then VERIFICATION records milestone 00 as waiting on its own acceptance, with every file still in wiki/work
