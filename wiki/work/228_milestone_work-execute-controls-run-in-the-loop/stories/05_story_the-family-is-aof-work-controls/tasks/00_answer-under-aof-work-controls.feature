@cli @work @work-stream @executable
Feature: The control family answers under aof work controls
  In order that the governance controls are found by one name and never mistaken for aof work loop
  the family's verbs, command ids and help move to "controls", with no aliases (228/ADR-006 §1, §5)

  Rule: R1 · The family answers as `aof work controls <verb>` and lists itself in help; its old spellings are unknown commands

    Scenario: E1 · show reads the registry from its new home
      Given this repository's registry of 17 records under ".aof/controls"
      When I run "aof work controls show"
      Then it lists the 17 records read from ".aof/controls"
      And it exits 0

    Scenario: E2 · the old family spelling is an unknown command
      When I run "aof work loops show"
      Then it answers "Unknown work command \"loops\"."
      And it exits 1

    Scenario: E3 · the old record verb is an unknown command
      When I run "aof work loop-record 228"
      Then it answers "Unknown work command \"loop-record\"."
      And it exits 1

    Scenario: E4 · the family answers --help with its five verbs
      When I run "aof work controls --help"
      Then it lists "show", "map", "check", "document" and "record"
      And it exits 0

    Scenario: E5 · aof work's usage names the family
      When I run "aof work no-such-verb"
      Then the usage it prints names "aof work controls"

    Scenario Outline: each verb answers under its new route and command id
      When I run "aof work controls <verb> --help"
      Then it names the command "<id>"
      And it exits 0

      Examples:
        | verb     | id                     |
        | show     | work:controls-show     |
        | map      | work:controls-map      |
        | check    | work:controls-check    |
        | document | work:controls-document |
        | record   | work:controls-record   |

    Scenario Outline: every other old spelling is an unknown command too
      When I run "<old>"
      Then it answers "Unknown work command \"loops\"."
      And it exits 1

      Examples:
        | old                         |
        | aof work loops graph        |
        | aof work loops validate     |
        | aof work loops groundedness |
        | aof work loops document     |
        | aof work loops --help       |

    Scenario: a bare aof work controls prints the same usage as --help
      When I run "aof work controls"
      Then it lists "show", "map", "check", "document" and "record"
      And it exits 0
