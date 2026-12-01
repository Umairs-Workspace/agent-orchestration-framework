@executable @cli @assets @design
Feature: An approved import records the design-system gaps its boards were drawn around, in the milestone's mocks/README.md

  WHY. In "reference" mode what the system lacks is drawn with its existing tokens and named for the
  operator to pass to the system's owner. Refine names it under "## Design-system gaps" in
  DESIGN.md, but "/aof:design-system mocks" writes no DESIGN.md. The operator chose to keep the
  gaps with the approved import, so they survive until refine copies them into DESIGN.md (212 Q1).
  "aof design-system mocks import" takes each gap as a "--gap <text>" flag and writes them into
  mocks/README.md. Both callers of the shared drawing steps pass them.

  "The import" is "aof design-system mocks import <pulled-dir> --item 12" with the canvas, versions,
  page "m12" and approval of an ordinary approved import, into milestone "12"'s mocks/.

  Rule: R2 · The operator settles what is drawn, and their approval decides what lands

    Scenario: E13 · an approved import lists the gap it was drawn around
      When the import runs with "--gap 'no warning colour token'"
      Then it exits 0
      And mocks/README.md holds a "## Design-system gaps" section listing "no warning colour token"
      And its "--json" answer lists that gap

    Scenario: an import with no gap writes no gaps section
      When the import runs with no "--gap"
      Then mocks/README.md holds no "## Design-system gaps" section, as before this story

    Scenario: several gaps are listed in the order given
      When the import runs with "--gap 'no warning colour token'" and "--gap 'no 390-wide type scale'"
      Then the "## Design-system gaps" section lists both, in that order

    Scenario: capture keeps the gaps
      Given the import ran with "--gap 'no warning colour token'"
      When "aof design-system mocks capture --item 12" runs
      Then mocks/README.md holds the frame table and still lists "no warning colour token" under "## Design-system gaps"

    Scenario Outline: a re-import replaces the gaps the previous import recorded
      Given an earlier import recorded the gap "no warning colour token"
      When the import runs again with the same canvas version, system version and approval, and <gaps>
      Then the answer reports "changed": <changed>
      And mocks/README.md lists exactly <listed> under "## Design-system gaps"

      Examples:
        | gaps                                   | changed | listed                       |
        | "--gap 'no warning colour token'"      | false   | "no warning colour token"    |
        | "--gap 'no 390-wide type scale'"       | true    | "no 390-wide type scale"     |
        | no "--gap"                             | true    | nothing, with no section     |

    Scenario Outline: a gap that cannot be a list line is refused before anything is written
      When the import runs with "--gap <gap>"
      Then it is refused with "design-system-mocks-bad-gap"
      And mocks/ is exactly as it was

      Examples:
        | gap                                  |
        | ''                                   |
        | 'two lines\nof text'                 |
