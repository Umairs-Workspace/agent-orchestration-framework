@cli @work @work-stream
Feature: Review each loop-built story before promotion

  Rule: R1 · Review each loop-built story before promotion

    @executable
    Scenario: E1 · A clean review opens verify
      Given the loop has a completed green continue build with no matching independent pass
      When the reviewer completes a clean pass on that change
      Then status history shows in-progress during review then a single transition to in-review before verify is eligible

    @executable
    Scenario: E2 · Honor the cheap gate
      Given a build still has a failing required test
      When the loop decides what to dispatch
      Then it follows the existing build-to-green path and launches zero independent review sessions

    @executable
    Scenario: E3 · Keep wave stories separate
      Given two stories in a wave have distinct build changes
      When one reviewer reports a Blocker and the other reports a clean pass
      Then only the clean story reaches in-review and the fix brief names the blocked story

    @executable
    Scenario Outline: Preserve existing scope
      Given the loop encounters <case>
      When it selects its next action
      Then it follows <route>

      Examples:
        | case | route |
        | a read-only loop level | existing read-only behavior |
        | a legacy operator-built story already in-review | existing gate path |
        | a verify run with UAT outstanding | existing UAT boundary |
        | a completed refine phase with no build | no independent review |
        | an interrupted build | existing recovery before review |
        | a build in a run with code review off | today's gate path with no code-review session |
