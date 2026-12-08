@cli @work @work-stream
Feature: Review the captured build with its own Codex session

  Rule: R2 · A v2 review uses the review phase’s settings and the captured change
    @executable
    Scenario: E4 · Version 2 starts a fresh reviewer with the review pin
      Given a Codex v2 build thread, its captured change and a separately configured review model and effort
      And the QA TOML contains distinguishable legacy instructions and has a different QA pin
      When the loop launches the independent review
      Then a new review thread starts with the selected review model and effort
      And its first turn identifies the installed v2 review skill and directs the reviewer to its guide references
      And it receives the captured change and report path without the QA role or its instructions
      And the build thread is never resumed as the reviewer

    @executable
    Scenario: E5 · A matching clean report clears the captured change
      Given a v2 Codex review was launched for story "03/01" and the build's captured change
      When the session completes with one clean report matching the story, build run, change and review run
      And the tree comparison finds no edits outside the allowed work records
      Then the drive records a complete clean verdict bound to that change

    @executable
    Scenario: Explicit version 1 still uses the legacy native review role
      Given an explicit v1 project with a valid QA TOML and a configured QA pin
      And the review phase has no explicit model or effort overriding that pin
      When its Codex review starts
      Then the native turn receives the QA role and the installed QA instructions
      And its selection follows the existing v1 QA precedence

    @manual
    Scenario: A live installed loop records a separate review for its captured build
      Given a disposable v2 project with a small contracted story and Codex code review enabled
      When its loop builds and reviews that story with the installed assets
      Then the build and review records identify distinct native sessions
      And the review records a complete result for the build's captured change
      And the review leaves the implementation tree as it found it
