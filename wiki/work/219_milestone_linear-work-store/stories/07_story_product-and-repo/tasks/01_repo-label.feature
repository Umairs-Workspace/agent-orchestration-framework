@cli @adapter @board
Feature: Every item names its repo
  Rule: R2 · Every item names its repo
    Background:
      Given a recorded Linear workspace whose definition names board.repo "software-factory"

    @executable
    Scenario: E4 · Every project, issue and sub-issue AOF creates carries the Repo label
      When milestone 00, story 00/01 and its task 00/01/00 are published
      Then the project, the issue and the sub-issue each carry the label "Repo › software-factory"
      And each also carries its work type label

    @executable
    Scenario: E11 · A teammate's own label survives AOF's writes
      Given a teammate labelled issue 00/03 "customer"
      When story 00/03's status is moved to in-review
      Then issue 00/03 carries "customer", "Repo › software-factory" and "Story"

    @executable
    Scenario: E5 · Board init names the repo after its folder
      Given a project folder named software-factory
      When "aof work board init linear" runs with no --set board.repo
      Then the installed board.yaml holds board.repo "software-factory"
      And "--set board.repo=factory" writes "factory" instead

    @executable
    Scenario: E6 · Board init creates the Repo label group and the repo's label when they are missing
      Given the workspace has no "Repo" label group
      When "aof work board init linear" runs
      Then the workspace label group "Repo" exists with the label "software-factory", each with its description
      And a second run creates nothing
