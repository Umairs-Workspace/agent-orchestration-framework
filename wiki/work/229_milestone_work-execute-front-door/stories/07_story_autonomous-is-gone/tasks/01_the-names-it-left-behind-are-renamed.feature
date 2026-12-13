@cli @work @work-stream @executable
Feature: The names it left behind are renamed
  In order that no registry id, config key or assignment phase still names a command that no longer exists
  the cascade loop, its ceiling key and the mesh assignment phase take their new names (229/ADR-007 §2)

  Rule: R2 · The names it left behind are renamed

    Scenario: E4 · the shell's loop is loop:plan-cascade
      When I run "aof work controls show --id loop:plan-cascade"
      Then it lists the shell's loop record
      When I run "aof work controls show --id loop:autonomous-cascade"
      Then it finds no record

    Scenario: E5 · the drive ceiling is work.loop.maxAttempts
      Given ".aof/aof.config.json" sets "work.loop.maxAttempts" to 5
      When a step fails on every drive
      Then the loop drives it five times before it halts as "cap-exhausted"
      And "aof work run-retry <ref>" refuses a sixth attempt, naming the ceiling of 5

    Scenario: E6 · a milestone is dispatched to a worker as start
      Given the control dispatches milestone 229 to a mesh worker
      When the assignment is written
      Then its phase is "start"
      And the worker launches the loop over 229, as the old phase did

    Scenario Outline: the records that cited the old key cite the new one
      When I run "aof work controls show --id <id>"
      Then its ceiling names "config:work.loop.maxAttempts"

      Examples:
        | id                                |
        | loop:plan-cascade                 |
        | loop:run-resilience               |
        | arbiter:speed-thoroughness-autonomy |

    Scenario: controls check passes on the renamed registry
      When I run "aof work controls check"
      Then it reports no error
      And it exits 0
