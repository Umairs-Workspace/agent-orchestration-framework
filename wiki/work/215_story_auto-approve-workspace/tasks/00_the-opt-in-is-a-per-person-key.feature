@executable @cli @work @work-stream
Feature: The auto-approve opt-in is a per-person `work.loop` key that a repository cannot set for you

  WHY. Trusting a repository is a decision about one machine: on current claude it trusts the whole
  repository, the operator's own sessions in it included, and the project's pre-approved
  permissions. So the opt-in lives in the per-person, never-committed `.aof/aof.config.local.json`
  (Q1), and a committed `.aof/aof.config.json` that carries it is not honoured, the way
  `config-mesh-machine-key` already treats a machine key in a project file. The key is
  `work.loop.autoApprove`, declared in `packages/contracts/src/loop-bounds.mjs` beside every other
  `work.loop.*` key (FF-6901), and added to the local file's allow-list in
  `packages/contracts/src/local-config.mjs`. Its value is
  `{ "trust": true, "mcpServers": { "enable": [<name>…], "decline": [<name>…] } }`; `mcpServers` is
  optional, and absent means no MCP decision is recorded.

  The portal workspace lives at "<portal>" and its lane worktrees under
  "<portal>/.aof/mesh/dispatch-worktrees/".

  Rule: R4 · The opt-in is a decision about this machine, and a repository cannot make it for you

    Scenario: E11 · a teammate's clone carries no opt-in
      Given "<portal>/.aof/aof.config.local.json" does not exist
      And "<portal>/.aof/aof.config.json" sets no "work.loop.autoApprove"
      When the loop resolves the auto-approve setting for "<portal>"
      Then it answers off

    Scenario: E12 · a committed opt-in is reported and not honoured
      Given "<portal>/.aof/aof.config.json" sets "work.loop.autoApprove" to { "trust": true }
      And "<portal>/.aof/aof.config.local.json" does not exist
      When the loop resolves the auto-approve setting for "<portal>"
      Then it answers off
      And config validation of "<portal>" reports "config-key-local-only" at "work.loop.autoApprove"
      And the message says the key belongs in ".aof/aof.config.local.json", because it trusts the repository on one machine only

    Scenario Outline: the local file's opt-in is honoured from the main checkout and from a lane's worktree
      Given "<portal>/.aof/aof.config.local.json" sets "work.loop.autoApprove" to { "trust": true, "mcpServers": { "enable": ["aspire"], "decline": ["portal-api"] } }
      When the loop resolves the auto-approve setting from "<cwd>"
      Then it answers trust on, enable ["aspire"] and decline ["portal-api"]

      Examples:
        | cwd                                                  |
        | <portal>                                             |
        | <portal>/.aof/mesh/dispatch-worktrees/dispatch-14-04 |

    Scenario Outline: a malformed opt-in refuses the loop's launch by name
      Given "<portal>/.aof/aof.config.local.json" sets "work.loop.autoApprove" to <value>
      When "aof work loop 14" starts in "<portal>"
      Then it refuses "loop-bound-unresolved" naming "work.loop.autoApprove" before any lane opens
      And config validation of "<portal>" reports an error at "<path>"

      Examples:
        | value                                                                            | path                                     |
        | true                                                                             | work.loop.autoApprove                    |
        | { "trust": "yes" }                                                               | work.loop.autoApprove.trust              |
        | { "mcpServers": { "enable": ["aspire"] } }                                       | work.loop.autoApprove.trust              |
        | { "trust": true, "mcpServers": { "enable": "aspire" } }                          | work.loop.autoApprove.mcpServers.enable  |
        | { "trust": true, "mcpServers": { "enable": ["aspire"], "decline": ["aspire"] } } | work.loop.autoApprove.mcpServers         |
