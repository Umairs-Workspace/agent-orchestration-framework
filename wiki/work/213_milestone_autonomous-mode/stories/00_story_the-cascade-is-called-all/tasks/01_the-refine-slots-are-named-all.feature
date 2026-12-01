@executable @cli @assets @scaffold
Feature: The refine command's cascade slots are named `all`

  WHY. Two bundle slots in the refine command carry the cascade's prose: the milestone cascade and
  its hand-back. They are named for the old `autonomous`, and 213/03 writes autonomous-mode prose
  beside them (ADR-001 §2). A fragment finds its slot by id, so the command, the Codex variant, the
  manifest and every fragment must move together.

  Scenario: the command and its Codex variant declare the renamed slots
    When the refine command asset and the Codex refine variant are read
    Then each declares the slots "all.milestone" and "output.all"
    And neither declares "autonomous.milestone" or "output.autonomous"

  Scenario: every fragment that filled the old slots fills the new ones
    When the specification-by-example manifest and its refine fragments are read
    Then every member that targeted "autonomous.milestone" targets "all.milestone"
    And every member that targeted "output.autonomous" targets "output.all"
    And each of the four refine fragments marks its sections "fragment:all.milestone" and "fragment:output.all"
    And no bundle asset names "autonomous.milestone" or "output.autonomous"

  Scenario Outline: each practice's cascade prose still renders where it did
    Given a fixture project with <practices>
    When `aof work init` renders the refine command for <runtime>
    Then the cascade section holds the prose of <fragment>

    Examples:
      | practices                                 | runtime | fragment                          |
      | `work.examples.enabled` true              | claude  | the discovery fragment            |
      | `work.examples.enabled` true              | codex   | the discovery Codex fragment      |
      | examples and `operatorAware` both true    | claude  | the operator-aware fragment       |
      | examples and `operatorAware` both true    | codex   | the operator-aware Codex fragment |

  Scenario: the off-renders control names the renamed slots
    When the control that proves an off practice renders no prose lists refine's slots
    Then it lists "all.milestone" and "output.all"
