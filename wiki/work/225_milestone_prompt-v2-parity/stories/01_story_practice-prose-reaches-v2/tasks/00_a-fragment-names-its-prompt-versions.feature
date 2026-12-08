@cli @assets @executable
Feature: A fragment names the prompt versions it is for
  In order that a practice can put prose into a version 2 command without touching a version 1 render
  a fragment may carry "promptVersions", and selection drops a fragment the rendered version is not in,
  the way it already drops one the rendered runtime is not in

  Scenario Outline: A fragment's promptVersions decides which versions render it
    Given a fixture practice that is on, with a fragment for a command slot whose "promptVersions" is <declared>
    When the bundle is loaded at prompt version <version>
    Then the command <holds> the fragment's body

    Examples:
      | declared | version | holds         |
      | absent   | 1       | holds         |
      | absent   | 2       | holds         |
      | [2]      | 1       | does not hold |
      | [2]      | 2       | holds         |
      | [1]      | 1       | holds         |
      | [1]      | 2       | does not hold |
      | [1, 2]   | 1       | holds         |
      | [1, 2]   | 2       | holds         |

  Scenario Outline: A promptVersions value the loader cannot mean is refused at load, by name
    Given a fixture fragment "planted" whose "promptVersions" is <value>
    When the bundle is loaded at prompt version 1
    Then the load is refused with a message naming the fragment "planted" and its package
    And the message says <why>

    Examples:
      | value     | why                                       |
      | []        | it names no prompt version                |
      | "2"       | it is not a list                          |
      | [3]       | 3 is not a known prompt version (1, 2)    |
      | ["2"]     | "2" is not a known prompt version (1, 2)  |
      | [2, 2]    | it names 2 more than once                 |

  Scenario: A version 2 fragment that targets a slot no version 2 text carries is refused at a version 2 load
    Given a fixture fragment with "promptVersions": [2] for a slot only the version 1 text of its command carries
    When the bundle is loaded at prompt version 2
    Then the load is refused, naming the fragment and the slot
    And a load at prompt version 1 is not refused for it

  Scenario: A replacing twin replaces only at the versions it is for
    Given a practice fragment A with "promptVersions": [2], and a second practice's fragment B with "promptVersions": [2] that replaces A
    And both practices are on
    When the bundle is loaded at prompt version 2
    Then the command holds B's body and not A's
    And at prompt version 1 the command holds neither

  Scenario: The runtimes rule still applies inside a version
    Given a fixture fragment with "promptVersions": [2] and "runtimes": ["claude"]
    When the bundle is loaded at prompt version 2 and rendered for Claude Code, OpenCode and Codex
    Then only the Claude Code text holds its body

  Scenario: A version 1 render with every practice on is byte-identical to before
    Given every declared practice is on
    When the shipped bundle is rendered at prompt version 1 for Claude Code, Codex and OpenCode
    Then every file is byte-identical to the same render with every "promptVersions": [2] fragment deleted from the descriptor
    And the golden init baselines are unchanged

  Scenario: FF-22501 · no version 2 prose leaks into a version 1 render
    Given the shipped bundle, every practice on
    Then no sentence held only by a "promptVersions": [2] fragment appears in any version 1 render, on any runtime
    And every "promptVersions": [2] fragment targets a member the version 2 overlay installs or replaces
    And the control is registered in test/arch/practices/index.mjs

  Scenario: FF-22501's red probe · a version 2 sentence pasted into a version 1 source is caught
    Given a test-only reader that pastes a sentence of a shipped version 2 twin into the version 1 refine source
    When FF-22501 runs over that bundle
    Then it fails, naming the sentence, the twin and the version 1 member
