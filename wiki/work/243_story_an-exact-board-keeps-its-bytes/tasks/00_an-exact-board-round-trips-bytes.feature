@cli @work @board
Feature: A board that stores exact bytes gets its documents back byte for byte
  In order that escapes survive a round trip through the board
  a board that declares `markdown: exact` must have its text taken as it stands on every pull, push and merge

  Rule: R1 · An exact board's text is taken as it stands

    @executable
    Scenario: E1 · a file deleted and pulled back keeps every escape
      Given milestone 00's ARCHITECTURE.md holds `a \| b` in a table cell, `/v1\.0/`, `C:\Users\aof\logs` and a `*` bullet
      And the board declares `markdown: exact`, and the document was pushed
      When ARCHITECTURE.md is deleted and `aof work board pull 00` runs
      Then ARCHITECTURE.md is restored byte for byte
      And `aof work board pull --check` reports no difference

    @executable
    Scenario: E2 · a teammate's escaped edit arrives as written
      Given the board declares `markdown: exact`, and story 00/01 was pushed
      When a teammate adds `C:\feed\in` and `a \| b` to the story on the board
      And `aof work board pull` runs
      Then STORY.md holds the teammate's text exactly as written

  Rule: R2 · Restyled is the default, and the key takes two values

    @executable
    Scenario Outline: The board definition's markdown key
      Given a board definition with documents: board and <declaration>
      Then the board <answer>

      Examples:
        | declaration      | answer                                    |
        | no markdown key  | is restyled                               |
        | markdown: exact  | is exact                                  |
        | markdown: raw    | is refused `work-board-definition-invalid` |

    @executable
    Scenario: A board that restyles Markdown still reads as in sync after a push
      Given the Linear template, which declares no markdown key, and a board that restyles what it stores
      When milestone 00 is pushed
      Then `aof work board pull --check` reports no difference and a pull leaves every file as AOF wrote it
