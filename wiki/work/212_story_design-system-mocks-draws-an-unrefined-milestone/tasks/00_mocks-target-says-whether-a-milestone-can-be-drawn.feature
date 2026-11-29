@executable @cli @work @design
Feature: "aof design-system mocks target" says whether a milestone's mocks can be drawn before refine, and refuses one that cannot

  WHY. "/aof:design-system mocks <milestone>" draws only a milestone nobody has refined yet: redrawing
  a refined milestone's mocks is refine's job, and doing it on an accepted one would silently move
  its conformance baseline. Whether a milestone qualifies is deterministic, so it is a verb's answer
  and never the session's judgement (198/ADR-003). A milestone qualifies when it has a number, its
  status is "not-started", and no story names it as its parent. The last condition is the one the
  status alone misses: "aof:add-story" can put a story under a milestone that is still
  "not-started" (STORY.md, Refine decisions).

  The work stream holds milestone "214" ("not-started", no story under it, its folder
  "wiki/work/214_milestone_fleet-filter"), milestone "198" ("done"), milestone "215" ("not-started",
  story "215/00" under it), milestone "216" ("in-progress"), the backlog milestone
  "autonomous-mode" (no number) and story "212".

  Rule: R1 · `mocks` draws only a numbered milestone that has not been refined

    Scenario: E1 · an unrefined milestone can be drawn
      When "aof design-system mocks target --item 214 --json" runs
      Then it exits 0
      And it answers the item "214", its title, the SPEC path "wiki/work/214_milestone_fleet-filter/SPEC.md" and the mocks directory "wiki/work/214_milestone_fleet-filter/mocks"
      And it answers "import": null, because that mocks directory holds no import

    Scenario: E2 · an accepted milestone is refused
      When "aof design-system mocks target --item 198 --json" runs
      Then it is refused with "design-system-mocks-refined"
      And the message names the status "done" and says redrawing a refined milestone's mocks is refine's job
      And nothing is written

    Scenario: E3 · a not-started milestone that already has a story is refused
      When "aof design-system mocks target --item 215 --json" runs
      Then it is refused with "design-system-mocks-refined"
      And the message names the story "215/00" as the reason

    Scenario: E4 · a backlog milestone is refused, pointing to promote
      When "aof design-system mocks target --item autonomous-mode --json" runs
      Then it is refused with "design-system-mocks-unnumbered"
      And the message says the canvas page and the import are keyed by the milestone's number, and names "aof work promote autonomous-mode"

    Scenario: E5 · a story is refused
      When "aof design-system mocks target --item 212 --json" runs
      Then it is refused with "design-system-mocks-not-a-milestone"

    Scenario Outline: every other milestone that is not unrefined is refused, naming why
      When "aof design-system mocks target --item <ref> --json" runs
      Then it is refused with "<code>"
      And the message names <reason>

      Examples:
        | ref      | code                         | reason                                 |
        | 216      | design-system-mocks-refined  | the status "in-progress"               |
        | 999      | ref-not-found                | that no item "999" exists              |

    Scenario: a milestone whose mocks already hold an approved import answers that import
      Given "wiki/work/214_milestone_fleet-filter/mocks/README.md" records canvas version "4" of page "m214", approved by "session 0ba21ff6 2026-11-29T13:00:00Z", with two frames and the gap "no warning colour token"
      When "aof design-system mocks target --item 214 --json" runs
      Then it exits 0 and its "import" names the canvas link, version "4", page "m214", the approval, both frames and the one gap

    Scenario: a hand-made README is not an import
      Given "wiki/work/214_milestone_fleet-filter/mocks/README.md" holds no "Canvas:" line
      When "aof design-system mocks target --item 214 --json" runs
      Then it exits 0 and answers "import": null

    Scenario: the verb is registered beside the other mocks verbs
      When the design-system contribution's verbs are listed
      Then "design-system:mocks-target" is among them, on the route "design-system mocks target"
      And the application's command count rises by one
      And the package's offline control (198/FF-19804) still holds with the new verb in it
