@cli @work @board
Feature: Live Linear runs, the daemon's access check and one real migration are recorded
  Rule: R4 · Live Linear runs, the daemon's access check and one real migration are recorded with no credential
    @manual
    Scenario: E7 · A live publish, status change, stale change, conflict and resync
      Given the operator's Linear workspace and team, and this control node's credentials
      When a test stream is published, a status is changed, a teammate's edit is made before one write and during another, and each stop is resynced
      Then the milestone's VERIFICATION records each step with its Linear IDs and revisions
      And it records the measured time from the read before each write to that write's acknowledgement

    @manual
    Scenario: E8 · The board-access check passes in the daemon's environment
      Given this MacBook's LaunchAgent environment and a workspace selecting the Linear example
      When the desktop preflight runs
      Then the board-access row passes for that workspace and VERIFICATION records it

    @manual
    Scenario: E9 · The project the operator names is migrated to Linear
      Given the real project the operator names at the live run
      When "aof work publish-stream --dry-run", then "aof work publish-stream", then a repeat run
      Then VERIFICATION names the project, its item count, every dependency left off, and that the repeat created nothing

    @manual
    Scenario: No credential appears in the evidence
      When the milestone's VERIFICATION and the story's evidence files are searched
      Then no client secret, access token or Authorization header value is found
