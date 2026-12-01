@executable @cli @work @work-stream
Feature: The loop names the whole-item cascade `all`

  WHY. The loop's whole-item refine travels as an act key, a `drivePhase` option, an in-process
  lend and a child's argv binding, all still spelt `autonomous` after chore 200 renamed the flag.
  This milestone gives `autonomous` its own meaning (213/04), so the cascade takes the operator's
  name first, at every hop (ADR-001 §1, superseding the internal names in 143/01 task 01).

  Scenario: the break-down decision carries `all`
    Given `work.loop.refine` is "whole-item"
    And milestone 143 has no stories
    When the engine decides the loop's next act
    Then the act is "drive 143 refine" with `all: true`
    And the act has no `autonomous` key

  Scenario Outline: only a break-down drive carries the cascade
    Given `work.loop.refine` is "<refine>" and the loop's concurrency is "<concurrency>"
    And <offered>
    When the engine decides the loop's next act
    Then the act is <act>

    Examples:
      | refine       | concurrency  | offered                                      | act                                         |
      | whole-item   | sequential   | milestone 143 has no stories                 | "drive 143 refine" with `all: true`         |
      | whole-item   | refine_first | milestone 143 has no stories                 | "drive 143 refine" with `all: true`         |
      | per-story    | sequential   | milestone 143 has no stories                 | "drive 143 refine" with no `all` key        |
      | whole-item   | sequential   | story 143/02 has no tasks                    | "drive 143/02 refine" with no `all` key     |
      | whole-item   | sequential   | milestone 143's stories are all done         | "drive 143 verify" with no `all` key        |

  Scenario: the cascade crosses the in-process seam as `ctx.loopDrive.all`
    Given a refine drive lent `ctx.loopDrive.all: true`
    When `aof work drive refine 03/01 --dry-run` composes its command
    Then the command is "/aof:refine 03/01 --solo --all"

  Scenario: a lent `ctx.loopDrive.autonomous` no longer composes the cascade
    Given a refine drive lent `ctx.loopDrive.autonomous: true` and nothing else
    When `aof work drive refine 03/01 --dry-run` composes its command
    Then the command does not end with " --all"

  Scenario: the cascade crosses the child seam as `all`
    Given the loop drives milestone 143's break-down in a child
    When `spawnLaneDrive` builds the child's argv
    Then the argv carries "--all" after any "--thinking" pair
    And `spawnLaneDrive` was called with `all: true`

  Scenario: a retried or re-entered break-down keeps the cascade
    Given a break-down refine of milestone 143 whose first drive failed retryably
    When the loop re-drives it, and again when `--resume` re-enters its standing ask
    Then each drive's command ends with " --all"

  Scenario: continue and verify still refuse the cascade, lent or typed
    When `aof work drive continue 03/01` runs lent `ctx.loopDrive.all: true`
    Then it refuses with the code `drive-all-refine-only` before any run is minted
