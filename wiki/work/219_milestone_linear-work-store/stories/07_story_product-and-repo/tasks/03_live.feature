@cli @adapter @board
Feature: software-factory's work sits in its initiative on VoiceVox
  Rule: R1 · Each product is an initiative that holds its projects from every repo
    @manual
    Scenario: The live workspace gains the initiative and the Repo label
      Given the AOF app signed in on this control node, with Initiatives enabled on VoiceVox
      When "aof work board init linear" runs again in software-factory with board.initiative "software-factory"
      Then VERIFICATION records the initiative and the "Repo" label group as created or adopted, and whether the app was allowed to create each
