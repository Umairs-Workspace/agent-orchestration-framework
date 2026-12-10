@cli @work @planning @manual
Feature: Tune's keep-or-delete verdict is measured on this repository and recorded
  In order that tune and the acceptor stay or go on evidence (ADR-005 §2)
  the build measures both on this repository and records the numbers before it applies either outcome

  Rule: R2 · The verdict is measured on this repository and recorded with its numbers

    Scenario: E6 · no commit-eligible proposal means the verdict is delete
      Given this repository at the build's starting commit
      When the builder runs "aof work tune --json" and "aof work acceptor --json"
      And the acceptor reports 0 commit-eligible proposals
      Then the story's VERIFICATION.md records the verdict delete
      And it records tune's proposal count, each standing obstacle with the number of proposals it blocks, and the acceptor's eligible count

    Scenario: E7 · a proposal clear of every bar means the verdict is keep
      Given the acceptor reports a proposal that is admissible, cites at least 2 distinct sources and carries no permanent obstacle
      When the builder records the verdict
      Then the story's VERIFICATION.md records the verdict keep and names that proposal's key

    Scenario: E8 · an unknown that needs more than acceptance dates counts against keep
      Given tune reports accepted-items-absent on the items it reads
      When the builder establishes what clearing it would take
      Then VERIFICATION.md states what accepted-items-absent measures
      And it states whether reading each done item's acceptance date clears it
      And anything more than that is recorded as counting against keep

    Scenario Outline: only a proposal clear of every bar counts toward keep
      Given a proposal whose admissibility is <admissibility>, citing <sources> distinct sources, with <obstacle>
      When the builder counts commit-eligible proposals
      Then that proposal <counts>

      Examples:
        | admissibility  | sources | obstacle                          | counts         |
        | admitted       | 1       | no permanent obstacle             | is not counted |
        | admitted       | 2       | the permanent no-target-to-change | is not counted |
        | not-admissible | 6       | no permanent obstacle             | is not counted |
        | admitted       | 2       | trial-unit-undeclared             | is not counted |
