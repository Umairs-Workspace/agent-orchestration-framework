@cli @work @board
Feature: A phase pulls the board's changes when it starts and pushes its own when it ends
  Rule: R3 · A phase pulls the board's changes when it starts and pushes its own when it ends
    Background:
      Given a recorded Linear workspace whose definition declares documents "board"
      And milestone 00 with story 00/03 and its two tasks published, and their text pushed

    @executable
    Scenario: E10 · Run start pulls the item, its tasks and its milestone
      Given the board's text of STORY.md 00/03 and of SPEC.md 00 differs from wiki/work
      When "aof work run-start 00/03" runs
      Then STORY.md 00/03 and SPEC.md 00 in wiki/work hold the board's text before the command returns
      And documents of milestone 00's other stories are not read

    @executable
    Scenario: E11 · Run completion pushes only what the phase changed
      Given the phase on 00/03 changed STORY.md and both .feature files, and left ARCHITECTURE.md as pulled
      When "aof work run-complete 00/03 --outcome done" runs
      Then STORY.md and the two task sub-issues are written to the board
      And no request writes ARCHITECTURE.md

    @executable
    Scenario: E12 · A story refine adds reaches the board at the run's completion
      Given refine adds story 00/08 with two tasks and publishes the refinement
      When the refine's run completes
      Then the board holds issue 00/08 with its STORY.md and EXAMPLES.md text and two sub-issues holding their scenarios

    @executable
    Scenario: E13 · A check names every difference and writes nothing
      Given the board's text of VERIFICATION.md 00 and of task 00/03/01 differs from wiki/work
      When "aof work board pull --check" runs
      Then it names VERIFICATION.md 00 and task 00/03/01, and exits 1
      And no file in wiki/work and nothing on the board is written

    @executable
    Scenario: E14 · The test run reads a task's scenarios from wiki/work
      Given task 01_client.feature was pulled from the board
      When "aof test" runs story 00/03's scenarios
      Then it reads tasks/01_client.feature from wiki/work and makes no request to the board

    @executable
    Scenario: The pull and push verbs live in the board group
      When "aof work board pull 00/03" and "aof work board push 00/03" run
      Then each moves story 00/03's documents in its direction, and its --json answer names each document it wrote
      And the command censuses list both verbs
