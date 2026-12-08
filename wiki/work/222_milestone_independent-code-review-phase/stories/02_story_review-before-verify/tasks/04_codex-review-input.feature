@cli @work @work-stream
Feature: Send a Codex code review its pass once

  Rule: R5 · A Codex review's launch text fits one native turn

    @executable @bug @finding-F-03
    Scenario: E14 · A review that fills the typed diff starts its turn
      Given a Codex code review whose change fills the typed diff and whose project carries the installed QA role
      When the native driver starts the review's turn
      Then the turn starts with the review pass sent once and within the native input limit
