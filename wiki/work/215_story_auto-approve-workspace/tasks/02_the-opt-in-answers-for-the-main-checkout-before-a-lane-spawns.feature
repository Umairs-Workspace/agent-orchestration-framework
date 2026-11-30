@executable @cli @work @work-stream
Feature: With the opt-in, aof records trust and the named MCP decisions under the repository's main checkout before a lane spawns

  WHY. Claude Code 2.1.312 keys folder trust, and the project's `.mcp.json` decisions, by the
  repository's CANONICAL root: a worktree's `.git` file is followed through `commondir` to the main
  checkout. `ensureWorktreeTrusted` (`packages/execution/src/claude-trust.mjs`) writes only the
  lane's worktree, so on current claude it no longer prevents the dialog. Probed on 2026-11-10
  against an isolated claude config: worktree trusted only → trust prompt; root trusted → MCP
  prompt; root trusted and its servers decided → ready. Under the opt-in, the lane path writes
  `projects[<root>].hasTrustDialogAccepted` and the named MCP decisions
  (`enabledMcpjsonServers`, `disabledMcpjsonServers`) before the spawn. The root is the parent of
  `git rev-parse --path-format=absolute --git-common-dir` in the lane's worktree (Q7), spelled
  through `claudeProjectKey`. The per-worktree write stays as it is (Q4): it trusts one worktree,
  never the repository. aof never invents an MCP decision the operator did not write down (Q3).

  The portal's main checkout is "<portal>" and lane 14/04's worktree is
  "<portal>/.aof/mesh/dispatch-worktrees/dispatch-14-04". `~/.claude.json` is the test's own
  claude home (`AOF_TEST_CLAUDE_HOME`), never the operator's.

  Rule: R2 · With the opt-in, aof records trust for the repository's main checkout before a lane spawns

    Scenario: E4 · the main checkout is trusted before lane 14/04 spawns
      Given "<portal>/.aof/aof.config.local.json" sets "work.loop.autoApprove" to { "trust": true }
      And "<portal>" has no ".mcp.json"
      And claude's config does not trust "<portal>"
      When "aof work loop 14" opens lane 14/04 and spawns its claude
      Then before the spawn, claude's config holds "hasTrustDialogAccepted": true under the key for "<portal>"
      And it still holds the lane worktree's own trust entry
      And the lane's claude reaches its input box with no dialog

    Scenario: E5 · an already-trusted root is not rewritten
      Given the opt-in { "trust": true } for "<portal>"
      And claude's config already trusts "<portal>"
      When "aof work loop 14" opens lane 14/04
      Then the entry for "<portal>" is byte-identical to what it was before the lane opened

    Scenario: E6 · an unreadable claude config degrades and the lane still stops by name
      Given the opt-in { "trust": true } for "<portal>"
      And claude's config file cannot be parsed
      When "aof work loop 14" drives lane 14/04
      Then a "claude-trust" degrade is reported naming the config file
      And the claude config file is left exactly as it was
      And the lane settles "failed (blocked_screen: trust)" on attempt 1, never "failed (timeout)"

    Scenario: without the opt-in the main checkout is never trusted by aof
      Given no "work.loop.autoApprove" is set for "<portal>"
      And claude's config does not trust "<portal>"
      When "aof work loop 14" opens lane 14/04 and spawns its claude
      Then claude's config holds no entry for "<portal>" that it did not hold before
      And it holds the lane worktree's own trust entry

  Rule: R3 · With the opt-in, aof records only the MCP decisions the operator wrote down

    Scenario: E7 · the named servers are recorded enabled and declined under the root
      Given "<portal>/.aof/aof.config.local.json" sets "work.loop.autoApprove" to { "trust": true, "mcpServers": { "enable": ["aspire"], "decline": ["portal-api"] } }
      And "<portal>/.mcp.json" declares "portal-api" and "aspire"
      When "aof work loop 14" opens lane 14/04 and spawns its claude
      Then before the spawn, claude's config holds "enabledMcpjsonServers" containing "aspire" and "disabledMcpjsonServers" containing "portal-api" under the key for "<portal>"
      And the lane's claude reaches its input box with no dialog

    Scenario: E8 · a server nobody decided halts the lane on attempt 1, naming it
      Given the opt-in { "trust": true, "mcpServers": { "enable": ["aspire"] } } for "<portal>"
      And "<portal>/.mcp.json" declares "portal-api" and "aspire"
      And claude's config records no decision for "portal-api" under "<portal>"
      When "aof work loop 14" drives lane 14/04
      Then claude's config records no decision for "portal-api"
      And the lane settles "failed (blocked_screen: mcp-approval)" on attempt 1 of 3, with no retry
      And the halt line names "portal-api" as undecided
      And it names "aof work auto-approve --enable <server> --decline <server>" as the way to decide it

    Scenario: E9 · a project with no .mcp.json gets trust and no MCP field
      Given the opt-in { "trust": true, "mcpServers": { "enable": ["aspire"] } } for "<portal>"
      And "<portal>" has no ".mcp.json"
      When "aof work loop 14" opens lane 14/04
      Then claude's config holds "hasTrustDialogAccepted": true for "<portal>"
      And it holds no "enabledMcpjsonServers" or "disabledMcpjsonServers" field for "<portal>" that it did not hold before

    Scenario: E10 · a decision the operator already made is left as it is
      Given the opt-in { "trust": true, "mcpServers": { "enable": ["aspire"] } } for "<portal>"
      And "<portal>/.mcp.json" declares "portal-api" and "aspire"
      And claude's config already records "portal-api" in "disabledMcpjsonServers" for "<portal>"
      When "aof work loop 14" drives lane 14/04
      Then "portal-api" is still in "disabledMcpjsonServers" and nowhere else for "<portal>"
      And "aspire" is in "enabledMcpjsonServers"
      And the lane's claude reaches its input box with no dialog

