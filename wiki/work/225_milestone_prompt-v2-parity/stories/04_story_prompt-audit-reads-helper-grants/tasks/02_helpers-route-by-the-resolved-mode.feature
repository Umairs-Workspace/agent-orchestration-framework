@cli @work @validate @executable
Feature: At version 2 the audit routes the helpers by the project's resolved mode
  In order that a helper told to run what it cannot is an error where the session will start that
  helper, and a warning where it will not
  the audit routes the three helpers as spawned at prompt version 2 when the resolved agent mode is
  orchestrated, and routes nothing new at version 1

  Scenario Outline: The helpers' routing follows the prompt version and the resolved mode
    Given a project config whose "version" is <version> and whose "work.agents.mode" is <mode>
    When the audit resolves its role routing
    Then aof-judge, aof-helper-light and aof-helper-standard are <routed>
    And a capability gap naming aof-judge is reported at <severity>

    Examples:
      | version  | mode           | routed            | severity |
      | "2"      | "orchestrated" | routed as agents  | error    |
      | "2"      | unset          | routed as agents  | error    |
      | 2        | "orchestrated" | routed as agents  | error    |
      | "2"      | "solo"         | not routed        | warn     |
      | "2"      | "inline"       | routed as agents  | error    |
      | unset    | "orchestrated" | not routed        | warn     |
      | "1"      | unset          | not routed        | warn     |
      | "3"      | "orchestrated" | not routed        | warn     |

  Scenario: The roles' routing is unchanged at either version
    Given a project config whose "version" is "2", whose "work.agents.mode" is "orchestrated" and whose "work.agents.productOwner" is "agent"
    When the audit resolves its role routing
    Then aof-product-owner is routed as an agent
    And the three helpers are routed as agents
    And no other role agent is routed

  Scenario Outline: A version 1 project resolves exactly the routing it resolved before
    Given a project config <config>
    When the audit resolves its role routing
    Then the routing is <routing>

    Examples:
      | config                                                                | routing                           |
      | work.agents: mode "orchestrated", productOwner "agent"                | aof-product-owner as an agent     |
      | work.agents: mode "orchestrated", productOwner "inline"               | nothing                           |
      | work.agents: mode "solo", productOwner "agent"                        | nothing                           |
      | no work.agents at all                                                 | nothing                           |
      | work.agents: mode "orchestrated", "aof-architect" "agent"             | aof-architect as an agent         |
      | this repository's own .aof/aof.config.json                            | nothing                           |

  Scenario: The live version 2 text holds no capability error
    Given this repository's bundle rendered at prompt version 2, with no agent mode set, for Claude Code, Codex and OpenCode into an empty project
    When its prompt layer is audited with the role routing the audit resolves from that project's config
    Then no error-severity capability finding is returned
    And no capability finding names aof-judge, aof-helper-light or aof-helper-standard
