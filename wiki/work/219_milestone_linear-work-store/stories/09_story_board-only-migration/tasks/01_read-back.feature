@cli @work @board
Feature: software-factory's documents read back from VoiceVox
  Rule: R2 · Every document reads back from the board
    @manual
    Scenario: E4 · The board and wiki/work agree
      When the operator runs "aof work board pull --check" in software-factory
      Then VERIFICATION records that it named no difference

    @manual
    Scenario: E5 · A teammate's edit on VoiceVox reaches the next phase
      Given the operator edits story 00/02's description on VoiceVox
      When a run starts on 00/02
      Then VERIFICATION records that STORY.md 00/02 holds the edit
