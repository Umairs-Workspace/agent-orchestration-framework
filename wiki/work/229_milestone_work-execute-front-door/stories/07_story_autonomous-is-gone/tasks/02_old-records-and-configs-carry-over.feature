@cli @work @work-stream @executable
Feature: Old records and configs carry over
  In order that history and existing repositories survive the deletion
  old run and assignment values read under the new names, and aof work update rewrites the old key (229/ADR-007 §3, §4)

  Rule: R3 · Records and configs written before the rename carry over

    Scenario: E7 · a cascade run recorded under the old id is credited to the new one
      Given a run recorded with "brief.loop.id": "loop:autonomous-cascade"
      When I run "aof work controls record <its item> --json"
      Then the run is credited to "loop:plan-cascade"
      And the run record file still says "loop:autonomous-cascade"

    Scenario: E8 · an assignment persisted with the old phase resolves as start
      Given a mesh assignment persisted with phase "autonomous" for 228
      When the worker resolves its directive
      Then it resolves as phase "start" and launches the loop over 228

    Scenario: E9 · the update rewrites the ceiling key and drops the empty block
      Given a consumer config with "work.autonomous": { "maxAttempts": 4 }
      When I run "aof work update"
      Then the config sets "work.loop.maxAttempts" to 4
      And it holds no "work.autonomous"
      And the update names the rewrite

    Scenario: E10 · a config still holding the old key refuses before any session
      Given ".aof/aof.config.json" sets "work.autonomous.maxAttempts"
      When I run "aof work loop 229"
      Then it refuses with "config-key-renamed", naming "work.loop.maxAttempts" and "aof work update"

    Scenario: the update moves the cascade's control records
      Given a consumer repository with the generated ".aof/controls/autonomous-cascade.md" and ".aof/controls/autonomous-cascade-watcher.md"
      When I run "aof work update"
      Then ".aof/controls/plan-cascade.md" and ".aof/controls/plan-cascade-watcher.md" exist
      And the two old records no longer exist

    Scenario: an update that finds both keys keeps the new one
      Given a consumer config with "work.autonomous.maxAttempts": 4 and "work.loop.maxAttempts": 6
      When I run "aof work update"
      Then "work.loop.maxAttempts" is 6, and the old key is removed and named with its discarded value 4
