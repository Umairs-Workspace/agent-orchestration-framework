@cli @assets @executable
Feature: A practice's role prose reaches a version 2 session
  In order that turning a practice on in a version 2 project does what it does in version 1
  each of the seven brief fragments has a version 2 twin in a version 2 command, at the step that
  acts on it, while the brief itself is unchanged

  Scenario Outline: Each brief's twin lands in the version 2 command at its step
    Given a project at prompt version 2 with <keys> true
    When its bundle is rendered for Claude Code
    Then the version 2 <command> command holds <brief>'s twin in the slot <slot>
    And the <brief> brief still holds its own fragment, unchanged

    Examples:
      | brief                    | keys                                                  | command | slot                 |
      | discovery product owner  | work.examples.enabled                                 | refine  | contract.discovery   |
      | discovery architect      | work.examples.enabled                                 | refine  | contract.discovery   |
      | discovery QA             | work.examples.enabled                                 | refine  | contract.formulation |
      | operator-aware PO        | work.examples.enabled, work.examples.operatorAware    | refine  | contract.discovery   |
      | operator-aware architect | work.examples.enabled, work.examples.operatorAware    | refine  | contract.discovery   |
      | operator-aware researcher| work.examples.enabled, work.examples.operatorAware    | refine  | contract.discovery   |
      | design-system designer   | work.ui.designSystem.enabled                          | refine  | decide.designer      |

  Scenario: Operator-aware's twins replace discovery's, as its briefs replace discovery's briefs
    Given a project at prompt version 2 with work.examples.enabled and work.examples.operatorAware true
    When its bundle is rendered for Claude Code
    Then the refine command holds the operator-aware product owner and architect twins
    And it holds neither the discovery product owner twin nor the discovery architect twin
    And it still holds the discovery QA twin, which operator-aware does not replace

  Scenario Outline: A twin reaches the runtimes its brief reaches, within Claude Code and OpenCode
    Given a project at prompt version 2 with every practice on
    When its bundle is rendered for <runtime>
    Then the refine command <specByExample> the specification-by-example twins
    And it <designer> the design-system designer twin

    Examples:
      | runtime     | specByExample | designer      |
      | Claude Code | holds         | holds         |
      | OpenCode    | holds         | does not hold |
      | Codex       | does not hold | does not hold |

  Scenario: A twin does not widen the runtimes a practice reaches
    Given the shipped bundle
    When the runtimes each practice reaches are worked out, at prompt version 1 and at prompt version 2
    Then design-system reaches Claude Code and Codex at both versions, as it did before the twins
    And an OpenCode-only version 1 project with design-system on is still told "practice-no-effect"

  Scenario: A twin carries only what the version 2 command and its guides do not already say
    Given a project at prompt version 2 with every practice on
    When the prompt audit's duplicate-sentence rule runs over its rendered refine command and the version 2 guides
    Then it reports no sentence that a twin and the command, or a twin and a guide, both hold

  Scenario: With the practice off, a version 2 render holds none of its twins
    Given a project at prompt version 2 with every practice off
    When its bundle is rendered for Claude Code and OpenCode
    Then the refine command is byte-identical to the same render with every twin deleted from the descriptor

  Scenario: The controls that judge scoped prose judge each fragment at the versions it is for
    Given the shipped bundle with its twins
    When the runtime-scoped prose control and the every-runtime control run
    Then each judges a "promptVersions": [2] fragment against a version 2 load, and passes
    And a twin whose body is missing for a runtime it names still fails them

  @docs
  Scenario: The version 2 description says where practice prose goes
    Given wiki/planning/work-prompts-v2/prompt-version-2.md
    Then it says that a practice's role prose reaches a version 2 session through twins in the version 2 commands
    And it names the seven twins and the slot each one fills
