@executable @cli @work @work-stream
Feature: An operator finds out about the opt-in before a loop burns, and adopts it with one command

  WHY. The opt-in is off by default, and a repository that already runs aof sees nothing change
  after "aof work update" until a lane stops. Discovery and adoption ship with the key: the halt
  line names a command (task 01), so that command must exist, and "aof work doctor" names the gap
  before a loop is started. The command writes only the per-person
  ".aof/aof.config.local.json" (Q1), read-merge-write, never the project's committed config and
  never claude's own config; the trust itself is written by the lane path (task 02).

  The portal's main checkout is "<portal>". Its `.mcp.json` declares "portal-api" and "aspire".
  `~/.claude.json` is the test's own claude home (`AOF_TEST_CLAUDE_HOME`), never the operator's.

  Rule: The opt-in is adopted with one command that writes the local file only

    Scenario: the opt-in is written to the local file and says what it trusts
      Given "<portal>/.aof/aof.config.local.json" sets only "work.operator"
      When "aof work auto-approve --trust --enable aspire --decline portal-api --json" runs in "<portal>"
      Then it exits 0
      And "<portal>/.aof/aof.config.local.json" sets "work.loop.autoApprove" to { "trust": true, "mcpServers": { "enable": ["aspire"], "decline": ["portal-api"] } }
      And its "work.operator" block is unchanged
      And "<portal>/.aof/aof.config.json" and claude's config are byte-identical to before
      And the answer says lanes on this machine will trust "<portal>", and that this also trusts it for the operator's own claude sessions there

    Scenario: run from a lane's worktree, the command writes the main checkout's local file
      When "aof work auto-approve --trust" runs in "<portal>/.aof/mesh/dispatch-worktrees/dispatch-14-04"
      Then "<portal>/.aof/aof.config.local.json" sets "work.loop.autoApprove" to { "trust": true }
      And the worktree holds no ".aof/aof.config.local.json" of its own

    Scenario: a server is decided later, merged into the opt-in already written
      Given "<portal>/.aof/aof.config.local.json" sets "work.loop.autoApprove" to { "trust": true, "mcpServers": { "enable": ["aspire"] } }
      When "aof work auto-approve --decline portal-api" runs in "<portal>"
      Then the local file sets "work.loop.autoApprove" to { "trust": true, "mcpServers": { "enable": ["aspire"], "decline": ["portal-api"] } }

    Scenario: deciding a server again moves it between the lists
      Given "<portal>/.aof/aof.config.local.json" sets "work.loop.autoApprove" to { "trust": true, "mcpServers": { "enable": ["aspire"], "decline": ["portal-api"] } }
      When "aof work auto-approve --enable portal-api" runs in "<portal>"
      Then the local file sets "work.loop.autoApprove" to { "trust": true, "mcpServers": { "enable": ["aspire", "portal-api"], "decline": [] } }

    Scenario: the opt-in is turned off again
      Given "<portal>/.aof/aof.config.local.json" sets "work.loop.autoApprove" and "work.operator"
      When "aof work auto-approve --off" runs in "<portal>"
      Then the local file no longer sets "work.loop.autoApprove"
      And its "work.operator" block is unchanged
      And claude's config is byte-identical to before, so trust already recorded stays recorded, and the answer says so

    Scenario Outline: a contradictory or empty request is refused and writes nothing
      Given "<portal>/.aof/aof.config.local.json" sets no "work.loop.autoApprove"
      When "aof work auto-approve <args>" runs in "<portal>"
      Then it is refused with "<code>"
      And "<portal>/.aof/aof.config.local.json" is byte-identical to before

      Examples:
        | args                                  | code                      |
        |                                       | auto-approve-nothing-asked |
        | --enable aspire                       | auto-approve-needs-trust  |
        | --trust --enable aspire --decline aspire | auto-approve-contradicts |
        | --trust --off                         | auto-approve-contradicts  |

  Rule: The doctor names a workspace whose lanes would stop on a prompt

    Scenario Outline: the doctor warns before a loop is started
      Given claude's config <trust state> for "<portal>"
      And "<portal>/.aof/aof.config.local.json" <opt-in>
      When "aof work doctor --json" runs in "<portal>"
      Then it reports <finding>

      Examples:
        | trust state                                               | opt-in                                                        | finding                                                                                         |
        | does not trust "<portal>"                                 | sets no "work.loop.autoApprove"                                | "auto-approve-undeclared" at warn, naming "<portal>" and "aof work auto-approve --trust"         |
        | trusts "<portal>" and decides neither server              | sets no "work.loop.autoApprove"                                | "auto-approve-undeclared" at warn, naming "portal-api" and "aspire" as undecided                 |
        | trusts "<portal>" and decides neither server              | sets { "trust": true, "mcpServers": { "enable": ["aspire"] } } | "auto-approve-undeclared" at warn, naming "portal-api" only                                      |
        | trusts "<portal>", enables "aspire", disables "portal-api" | sets no "work.loop.autoApprove"                               | no "auto-approve-undeclared" finding                                                            |
        | does not trust "<portal>"                                 | sets { "trust": true, "mcpServers": { "enable": ["aspire"], "decline": ["portal-api"] } } | no "auto-approve-undeclared" finding                                 |
