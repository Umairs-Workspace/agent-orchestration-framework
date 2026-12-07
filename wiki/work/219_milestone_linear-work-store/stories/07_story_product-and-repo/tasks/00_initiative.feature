@cli @adapter @board
Feature: Each product is an initiative that holds its projects from every repo
  Rule: R1 · Each product is an initiative that holds its projects from every repo
    Background:
      Given a recorded Linear workspace whose definition names board.initiative "software-factory" and board.repo "software-factory"

    @executable
    Scenario: E1 · Publishing a milestone adds its project to the product's initiative
      When milestone 00 is published
      Then project "00 · Ingest" belongs to initiative "software-factory"

    @executable
    Scenario: E2 · Board init creates the initiative when it is missing and adopts it when it exists
      Given the workspace has no initiative "software-factory"
      When "aof work board init linear --set board.initiative=software-factory" runs, and then runs again
      Then the first run creates the initiative and reports it created
      And the second run creates nothing and reports the initiative adopted

    @executable
    Scenario: E3 · A teammate's other initiative is kept
      Given a teammate also added project 00 to initiative "Q1 roadmap"
      When milestone 00's status is moved to in-review
      Then project 00 belongs to both "software-factory" and "Q1 roadmap"

    @executable
    Scenario: The app's token asks for the initiative scopes
      When the Linear template mints a token
      Then its scope is read, write, initiative:read and initiative:write
