@cli @work @validate
Feature: Validate warns about a role-steering key version 2 narrowed, and names what it still reaches
  In order that an operator who opts into version 2 knows a key no longer reaches refine,
  and does not remove one that shatter still reads,
  `aof project validate` warns about each such key, naming the commands version 2 took from it and the
  commands that still read or name it, both read from the rendered commands

  Rule: R1 · At version 2, validate warns about productOwner, naming the commands version 2 took from it and the ones that still read it

    @executable
    Scenario: E1 · productOwner at version 2 is no longer read by refine, and still read by five commands
      Given a project config with "version": "2", runtimes ["claude"] and work.agents.productOwner "agent"
      When the config is validated
      Then a warning with code "agent-key-narrowed" is reported at "work.agents.productOwner"
      And it says refine no longer reads the key
      And it names add-milestone, add-story, insert-milestone, insert-story and shatter as still reading it

    @executable
    Scenario: E2 · the same key at version 1 is not reported
      Given a project config with runtimes ["claude"] and work.agents.productOwner "agent", and no version
      When the config is validated
      Then no "agent-key-narrowed" diagnostic is reported

    @executable
    Scenario: E3 · productOwner is reported whatever its value
      Given a project config with "version": "2", runtimes ["claude"] and work.agents.productOwner "inline"
      When the config is validated
      Then the "agent-key-narrowed" warning at "work.agents.productOwner" names the same commands as for "agent"

    @executable
    Scenario: E4 · solo mode does not silence the productOwner warning
      Given a project config with "version": "2", runtimes ["claude"], work.agents.mode "solo" and work.agents.productOwner "agent"
      When the config is validated
      Then the "agent-key-narrowed" warning at "work.agents.productOwner" is reported as for E1

  Rule: R2 · At version 2, validate warns about each role-keyed model or effort entry the same way, with lists read from the render

    @executable
    Scenario: E5 · an architect model entry is no longer reached by continue and refine
      Given a project config with "version": "2", runtimes ["claude"] and work.agents.models { "aof-architect": "opus" }
      When the config is validated
      Then a warning with code "agent-key-narrowed" is reported at "work.agents.models.aof-architect"
      And it says continue and refine no longer name aof-architect
      And it names assimilate-code and migrate as still naming it

    @executable
    Scenario: E6 · a QA effort entry is no longer reached by continue, refine and verify
      Given a project config with "version": "2", runtimes ["claude"] and work.agents.effort { "aof-qa": "high" }
      When the config is validated
      Then a warning with code "agent-key-narrowed" is reported at "work.agents.effort.aof-qa"
      And it says continue, refine and verify no longer name aof-qa
      And it names assimilate-code as still naming it

    @executable
    Scenario: E7 · a designer model entry now reaches nothing
      Given a project config with "version": "2", runtimes ["claude"] and work.agents.models { "aof-designer": "sonnet" }
      When the config is validated
      Then the "agent-key-narrowed" warning at "work.agents.models.aof-designer" says continue, refine and verify no longer name aof-designer
      And it says the entry now reaches no installed command

    @executable
    Scenario: E8 · an entry no command names is reported as reaching nothing
      Given a project config with "version": "2", runtimes ["claude"] and work.agents.models { "aof-security": "opus" }
      When the config is validated
      Then the "agent-key-narrowed" warning at "work.agents.models.aof-security" says the entry reaches no installed command

    @executable
    Scenario Outline: Each role-keyed map at version 2 is reported at its own path
      Given a project config with "version": "2", runtimes <runtimes> and <path> set to <value>
      When the config is validated
      Then a warning with code "agent-key-narrowed" is reported at "<path>"

      Examples:
        | runtimes             | path                                              | value  |
        | ["claude"]           | work.agents.models.aof-researcher                 | "opus" |
        | ["claude"]           | work.agents.effort.aof-developer                  | "high" |
        | ["opencode"]         | work.agents.models.aof-product-owner              | "opus" |
        | ["claude", "codex"]  | work.agents.runtimes.claude.models.aof-qa         | "opus" |
        | ["claude", "codex"]  | work.agents.runtimes.claude.effort.aof-designer   | "high" |

    @executable
    Scenario: E9 · every command the warnings name is read from the rendered text
      Given a project config with "version": "2", runtimes ["claude", "opencode"], work.agents.productOwner "agent" and a model entry for every role agent the bundle installs
      When the config is validated
      Then for each "agent-key-narrowed" warning, every command it names as still reaching the key is a command or skill whose version 2 render for those runtimes names the key
      And every command or skill whose version 2 render names the key is named as still reaching it
      And every command it names as no longer reaching the key names it in the version 1 render and not in the version 2 render

  Rule: R4 · The warning never makes a config invalid

    @executable
    Scenario Outline: A narrowed key leaves the config valid
      Given a project config with "version": "2", runtimes ["claude"] and <path> set to <value>
      When the config is validated
      Then the config is valid
      And no diagnostic of severity error is reported

      Examples:
        | example | path                                 | value     |
        | E13     | work.agents.productOwner             | "agent"   |
        | E13     | work.agents.productOwner             | "inline"  |
        | E13     | work.agents.models.aof-architect     | "opus"    |
        | E13     | work.agents.effort.aof-qa            | "high"    |
        | E13     | work.agents.models.aof-designer      | "sonnet"  |
        | E13     | work.agents.models.aof-security      | "opus"    |

    @manual
    Scenario: The warning reads plainly to the operator who opted in
      Given a scratch project on this MacBook with "version": "2", work.agents.productOwner "agent" and work.agents.models { "aof-architect": "opus" }
      When `aof project validate` is run in it
      Then each warning names its key, the commands version 2 took from it and the commands it still reaches, by their command names
      And a reader who knows only the config can tell from it whether removing the key would change shatter
