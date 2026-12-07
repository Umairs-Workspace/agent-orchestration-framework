@executable @bug @finding-F-08 @cli @work @board
Feature: A board that stores Markdown in its own style keeps wiki/work as AOF wrote it

  WHY. After software-factory's push to VoiceVox on 2026-12-06, "aof work board pull --check" named
  every pushed document as different (F-08). Linear stores a document as rich text and writes it
  back in its own Markdown style: `*` bullets, `[X]`, `[url](<url>)`, escaped `#` and `*`, padded
  tables collapsed, emphasis rewritten. ADR-007 assumed a byte-for-byte round trip. The operator
  chose (2026-12-06) to keep wiki/work as AOF writes it: a base keeps the board's read-back beside
  wiki/work's text, and only a teammate's change comes in, in AOF's style.

  Rule: R3 · An edit made on Linear is never lost
    Scenario: Each rewrite measured on VoiceVox reads the same in AOF's terms
      Given the rewrites Linear made to software-factory's documents
      Then each reads the same as AOF's text in AOF's terms, and a changed word still reads as a difference

    Scenario: A board that restyles Markdown reads as in sync after the push
      Given a board that stores Markdown in Linear's style
      When milestone 00 is pushed
      Then "aof work board pull --check" names no difference, and a pull leaves every file as AOF wrote it

    Scenario: A teammate's edit on a board that restyles Markdown arrives in AOF's style
      Given story 00/01 is pushed, and a teammate adds a sentence and a "* [X]" line to its description
      When "aof work board pull" runs
      Then STORY.md gains the sentence and a "- [x]" line, and every other byte is as AOF wrote it

    Scenario: A base kept before the board's read-back is adopted without a write
      Given a pushed workspace whose bases hold no board read-back
      Then "aof work board pull --check" names no difference, and the next push writes nothing and keeps the board's text as each base
