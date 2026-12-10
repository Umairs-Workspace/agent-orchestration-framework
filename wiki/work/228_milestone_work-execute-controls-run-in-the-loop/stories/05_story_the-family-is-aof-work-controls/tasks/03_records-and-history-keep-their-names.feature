@cli @work @validate @executable
Feature: Record ids and delivered history keep their names
  In order that the rename moves the family's own names and nothing that names a control
  record ids and kinds are unchanged, endpoint citations follow the command ids, and a delivered
  document's citation of an old path still resolves (228/ADR-006 §2, §3)

  Rule: R4 · Record ids and delivered history keep their names; only the family's own names move

    Scenario: E14 · an endpoint citation follows its command id
      When I run "aof work controls show --id auditor:instrument-audit"
      Then it lists "command:work:controls-check" among what the record audits
      And it lists no "command:work:loops-validate"

    Scenario: E15 · a record keeps its id
      When I run "aof work controls show --id loop:build-to-green"
      Then it shows the record "loop:build-to-green" of kind "loop"

    Scenario: E16 · a delivered citation of the old path still resolves
      Given the move of ".aof/loops/" to ".aof/controls/" is committed
      And item 61's register cites ".aof/loops/instrument-audit.md"
      When I run "aof work doctor 61 --json"
      Then it reports no "control-unresolved" finding

    Scenario Outline: no registry record cites a retired command id
      When I run "aof work controls show --json"
      Then no record cites "<old>"

      Examples:
        | old                              |
        | command:work:loops-show          |
        | command:work:loops-graph         |
        | command:work:loops-validate      |
        | command:work:loops-groundedness  |
        | command:work:loop-document       |
        | command:work:loop-record         |
