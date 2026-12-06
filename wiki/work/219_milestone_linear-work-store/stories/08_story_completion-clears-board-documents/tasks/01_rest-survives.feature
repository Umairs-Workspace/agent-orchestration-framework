@cli @work @board
Feature: AOF's other files survive completion, and only a document-holding board changes
  Rule: R2 · AOF's other files survive completion
    @executable
    Scenario: E4 · The archived folder keeps AOF's own files and no board-held file
      Given milestone 00 was archived as in E1
      Then archive/00_milestone_ingest holds mocks/, diagrams/*.html, runs/, observability/ and FEEDBACK.ndjson
      And it holds no Markdown document, .feature file or diagram SVG

    @executable
    Scenario: E5 · The archived milestone still answers from the board
      Given milestone 00 was archived as in E1
      When "aof work find 00" and "aof work list --all" run
      Then each answers milestone 00 as done, with its stories

  Rule: R3 · Only a board that holds the documents changes
    @executable
    Scenario: E6 · A board that keeps the documents in the repository still refuses archive
      Given the recorded Azure DevOps board
      When "aof work archive 12" runs
      Then it is refused with work-board-archive-local-only, as before

    @executable
    Scenario: E7 · File mode archives as before
      Given a project in file mode with milestone 12 accepted
      When "aof work archive 12" runs
      Then the folder moves to archive/ with every file, as before
