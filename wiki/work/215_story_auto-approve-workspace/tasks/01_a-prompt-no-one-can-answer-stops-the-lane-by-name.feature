@executable @cli @work @work-stream
Feature: A lane that meets claude's trust or MCP prompt stops on its first attempt, by name, with the remedy

  WHY. On 2026-11-10 (loop 14 on the portal) every lane's claude sat on "Quick safety check" until the
  60-second readiness cap, three attempts per lane, and the loop halted `cap-exhausted` with only
  `failureReason=timeout`. The screen door already recognised the dialog: `trust` was a `consent`
  entry that walked the menu to "Yes, I trust this folder", sent Enter, and then waited for a dialog
  that never went away. Without the opt-in nobody has agreed to trust the repository (Q2), so
  `trust` becomes a `fail` entry in `packages/execution/src/terminal/claude-screens.mjs` (Q5), like
  `mcp-approval` already is. A `blocked_screen` run is not retryable, so the loop halts
  `run-not-retryable`; what this task adds is the halt line's remedy, carried the way
  `notePermissionHalt` (`packages/work-loop/src/commands/runtime-invocation.mjs`) carries one.

  The portal's main checkout is "<portal>". Its `.mcp.json` declares "portal-api" and "aspire", and
  its `.claude/settings.json` pre-approves 5 tool permissions. `~/.claude.json` is the test's own
  claude home (`AOF_TEST_CLAUDE_HOME`), never the operator's.

  Rule: R1 · Without the opt-in, a lane that meets claude's trust or MCP prompt stops at once, by name, and says what to set

    Scenario: E1 · the trust prompt halts the loop on attempt 1 with the remedy
      Given no "work.loop.autoApprove" is set for "<portal>"
      And claude's config does not trust "<portal>"
      And lane 14/04's claude draws the recorded "Quick safety check" screen that lists 5 pre-approved tool permissions
      When "aof work loop 14" drives lane 14/04
      Then the lane settles "failed (blocked_screen: trust)" on attempt 1 of 3, with no retry
      And the session stops on the frame that drew the dialog, not at the 60-second readiness cap
      And nothing was typed into the dialog: no arrow, no Enter
      And the loop halts "run-not-retryable" at 14/04
      And the halt line names "<portal>" as the folder claude asks about
      And it names "aof work auto-approve --trust" as the way to let lanes on this machine answer it, and ".aof/aof.config.local.json" as where that is written
      And it names the alternative: run "claude" once in "<portal>" and answer the prompt
      And it names the command that starts the loop again

    Scenario: E2 · the MCP prompt halts on attempt 1 and names the undecided servers
      Given no "work.loop.autoApprove" is set for "<portal>"
      And claude's config trusts "<portal>" and records no decision for "portal-api" or "aspire"
      And lane 14/04's claude draws the recorded "2 new MCP servers found in this project" screen
      When "aof work loop 14" drives lane 14/04
      Then the lane settles "failed (blocked_screen: mcp-approval)" on attempt 1 of 3, with no retry
      And the halt line names "portal-api" and "aspire" as undecided
      And it names "aof work auto-approve --trust --enable <server> --decline <server>" and ".aof/aof.config.local.json"
      And it names the alternative: run "claude" once in "<portal>" and decide the servers

    Scenario: E3 · a repository the operator already answered for runs with no opt-in
      Given no "work.loop.autoApprove" is set for "<portal>"
      And claude's config trusts "<portal>" and records "aspire" enabled and "portal-api" disabled
      When "aof work loop 14" drives lane 14/04
      Then the lane's claude reaches its input box and the directive is typed
      And claude's config holds no new trust or MCP field for "<portal>"

    Scenario Outline: the screen registry stops on every recorded trust and MCP wording
      Given the committed fixture "test/fixtures/claude-screens/<fixture>.json"
      When the screen door reads its settled frames
      Then the verdict is "blocked" with the id "<id>"
      And the door sends no keys

      Examples:
        | fixture                | id           |
        | trust                  | trust        |
        | trust.permissions      | trust        |
        | mcp-approval           | mcp-approval |
        | mcp-approval.multi     | mcp-approval |

    Scenario: the new trust wording is recorded, never guessed
      Given "test/fixtures/claude-screens/trust.permissions.json" is recorded from a real claude in a folder whose ".claude/settings.json" pre-approves tool permissions
      Then the fixture names the claude version it was recorded from
      And its last frame's menu reads a "No, …" item then "Yes, I trust this folder"
      # Amended at aof:verify (2026-11-30): the "No, …" item's wording is version-bound. 2.1.312 drew
      # "No, continue without these permissions" (the 2026-11-10 degrade log); the installed 2.1.332,
      # which the fixture is recorded from, draws "No, exit". The registry keys on "Quick safety check".
      And the screen-registry fitness function admits it as a recording
