@cli @adapter @board
Feature: Documents, tasks and diagrams have one place each on the board
  Rule: R2 · Documents, tasks and diagrams have one place each on the board, and nothing else leaves wiki/work
    Background:
      Given a recorded Linear workspace whose definition declares documents "board"
      And milestone 00 "Ingest" with story 00/01 "Event feed" published to it

    @executable
    Scenario: E3 · A milestone's spec is the project overview and its records are project documents
      When milestone 00 is pushed
      Then the project's overview holds the SPEC.md body
      And ARCHITECTURE, RESEARCH, DESIGN, SECURITY, REGRESSION, VERIFICATION and STATE are project documents titled by file name

    @executable
    Scenario: E4 · A story's issue holds its user story and example map
      When story 00/01 is pushed
      Then the issue description holds the STORY.md body, then EXAMPLES.md under "Example map"
      And OUTCOME.md is a document on the issue

    @executable
    Scenario: E5 · Each task is a sub-issue of its story whose state follows its tick
      Given story 00/01 holds tasks 00_feed.feature and 01_client.feature, with only 00_feed ticked in its Tasks list
      When story 00/01 is pushed
      Then sub-issue "00/01/00 · <00_feed's Feature line>" is Done and sub-issue "00/01/01 · <01_client's Feature line>" is Todo
      And each sub-issue's description holds its file's scenarios, tags included, in one gherkin block
      And neither task is listed by "aof work list" as a stream item

    @executable
    Scenario: E6 · Frontmatter with no Linear field survives the round trip
      Given STORY.md 00/01 carries reads:, files:, slug and created
      When story 00/01 is pushed and then pulled into an empty folder
      Then the pulled STORY.md is byte-identical to the one pushed
      And the Linear description ends with one block titled aof

    @executable
    Scenario: E7 · An embedded diagram image is uploaded and its link restored on pull
      Given ARCHITECTURE.md embeds diagrams/ADR-002-compare-guard.svg
      When milestone 00 is pushed
      Then the SVG is uploaded once and the Linear document links the upload
      And the pulled ARCHITECTURE.md links diagrams/ADR-002-compare-guard.svg again

    @executable
    Scenario Outline: E8 · AOF's other files are never pushed and stay in the item's folder
      Given milestone 00's folder holds <file>
      When milestone 00 and its stories are pushed
      Then no request to the board carries <file> or its content
      And <file> is unchanged in wiki/work

      Examples:
        | file                              |
        | mocks/Integrations.dc.html        |
        | mocks/Integrations.png            |
        | diagrams/ADR-002-compare-guard.html |
        | runs/node-6eb3/run.json           |
        | observability/snapshots/report.md |
        | FEEDBACK.ndjson                   |
        | .aof-board-key                    |

    @executable
    Scenario: E9 · The work dir's own files belong to no item and are never pushed
      Given wiki/work/TESTING.md
      When "aof work board push" runs with no ref
      Then no request to the board carries TESTING.md

    @executable
    Scenario: Only the document sync writes documents to a board
      When the FF-21904 arch test scans the work package
      Then writeDocuments is called from board-documents.mjs alone
      And the Linear template names no work-dir path and reads no file
