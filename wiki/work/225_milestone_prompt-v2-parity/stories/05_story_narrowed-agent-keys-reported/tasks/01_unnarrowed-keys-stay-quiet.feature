@cli @work @validate
Feature: A key version 2 did not narrow stays quiet
  In order that the warning means "this key reaches less than you think" and nothing else
  an entry keyed by a helper, an entry whose reach version 2 left unchanged,
  and a role entry the solo notice already calls ignored are not warned about

  Rule: R3 · An entry version 2 did not narrow, or that no role agent carries, is not reported

    @executable
    Scenario: E10 · entries keyed by the version 2 helpers are not reported
      Given a project config with "version": "2", runtimes ["claude"] and work.agents.models { "aof-helper-standard": "sonnet", "aof-judge": "opus" }
      When the config is validated
      Then no "agent-key-narrowed" diagnostic is reported

    @executable
    Scenario: E11 · a Codex entry is not reported while Codex's commands still name the role
      Given a project config with "version": "2", runtimes ["claude", "codex"] and work.agents.runtimes.codex.models { "aof-architect": "gpt-5.6" }
      When the config is validated
      Then no "agent-key-narrowed" diagnostic is reported at "work.agents.runtimes.codex.models.aof-architect"

    @executable
    Scenario: E12 · under solo a role entry gets only the solo notice
      Given a project config with "version": "2", runtimes ["claude"], work.agents.mode "solo" and work.agents.models { "aof-architect": "opus" }
      When the config is validated
      Then the "model-map-inert-under-solo" notice is reported
      And no "agent-key-narrowed" diagnostic is reported at "work.agents.models.aof-architect"

    @executable
    Scenario Outline: Version 1 reports nothing new for any role-steering key
      Given a project config with runtimes <runtimes>, no version and <path> set to <value>
      When the config is validated
      Then no "agent-key-narrowed" diagnostic is reported

      Examples:
        | runtimes             | path                                          | value     |
        | ["claude"]           | work.agents.productOwner                      | "agent"   |
        | ["claude"]           | work.agents.models.aof-designer               | "sonnet"  |
        | ["claude"]           | work.agents.models.aof-security               | "opus"    |
        | ["claude"]           | work.agents.effort.aof-qa                     | "high"    |
        | ["claude", "codex"]  | work.agents.runtimes.codex.models.aof-architect | "gpt-5.6" |

    @executable
    Scenario: A key named by no role is left to the existing unknown-role error
      Given a project config with "version": "2", runtimes ["claude"] and work.agents.models { "aof-archtect": "opus" }
      When the config is validated
      Then the "model-map-unknown-role" error is reported at "work.agents.models.aof-archtect"
      And no "agent-key-narrowed" diagnostic is reported at that path
