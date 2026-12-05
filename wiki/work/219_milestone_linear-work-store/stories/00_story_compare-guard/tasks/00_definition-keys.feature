@cli @work @board
Feature: A board definition declares its guard, poll interval and preview
  Rule: R1 · A definition may declare how its board is guarded, polled and previewed, and existing definitions load unchanged
    @executable
    Scenario: E1 · Existing definitions load as provider-guarded with the current interval
      Given the Azure example definition and the alternate board definition, neither declaring guard, poll or dryRun
      When each is loaded as a workspace's selected board
      Then each loads with guard provider and a poll interval of 5,000 ms
      And the 209/05 work-verb replays over both boards pass unchanged

    @executable
    Scenario: E2 · A declared poll interval is the interval the observation arms
      Given a definition declaring "guard: compare" and "poll.intervalMs: 30000"
      When the workspace's board observation is armed with no explicit interval
      Then it polls every 30,000 ms

    @executable
    Scenario: E3 · An unknown guard is refused
      Given a definition declaring "guard: optimistic"
      When the board is loaded
      Then loading fails with work-board-definition-invalid naming /guard

    @executable
    Scenario: E4 · A dry-run capability must name an export
      Given a definition declaring "capabilities.dryRun: previewChanges" whose module exports no previewChanges
      When the board is loaded
      Then loading fails with work-board-definition-invalid naming dryRun and previewChanges

    @executable
    Scenario Outline: The poll interval comes from the caller, then the definition, then the default
      Given a definition whose poll.intervalMs is <declared>
      When the board observation is armed with an explicit interval of <explicit>
      Then it polls every <interval> ms

      Examples:
        | declared | explicit | interval |
        | absent   | none     | 5,000    |
        | 30000    | none     | 30,000   |
        | 30000    | 50       | 50       |

    @executable
    Scenario Outline: The new keys are validated by the definition schema
      Given a definition declaring <declaration>
      When the board is loaded
      Then it is <outcome>

      Examples:
        | declaration                                    | outcome                                     |
        | guard: provider                                | loaded                                      |
        | guard: compare                                 | loaded                                      |
        | poll.intervalMs: 0                             | refused naming /poll/intervalMs             |
        | poll.intervalMs: "30s"                         | refused naming /poll/intervalMs             |
        | poll with a key other than intervalMs          | refused naming /poll                        |
        | capabilities.dryRun naming an exported function | loaded, with dryRun among its capabilities |

    @executable
    Scenario: The published schema copy matches the package schema
      When the package's work-board schema is compared with the published schemas copy
      Then the two are identical
