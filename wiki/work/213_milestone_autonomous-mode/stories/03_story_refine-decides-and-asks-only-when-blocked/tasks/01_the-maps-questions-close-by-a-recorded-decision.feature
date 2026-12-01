@executable @docs @assets @planning
Feature: The example map's questions close by a recorded decision

  WHY. Today a business or `policy` question is never defaulted and always reaches a person. Under
  `--autonomous` it is decided instead, and closed by the recorded decision the map can cite,
  `decided D<n>` (ADR-003, built in 213/02). Research still comes first where the operator's level
  says so, and a sourced finding still closes a fact before any decision is written. This prose is
  the practice's, so it lives in its fragments (ADR-004 §5; 193/ADR-006).

  Rule: R1 · With --autonomous, refine settles every question itself and records each one

    Scenario Outline: E1 · each discovery fragment carries the decided branch
      Given a fixture project with <practices>
      When the refine command is rendered for <runtime>
      Then its discovery beat says that under "--autonomous" no <classes> question is put to a person
      And that each is settled, written as a DECISIONS.md entry whose Settles is the question's token, and labelled "decided D<n>", with each example it settles labelled "[decided D<n>]"
      And that the doctor is run as before, and an `example-decision-unanchored` finding stops the Contract stage as any error does

      Examples:
        | practices                              | runtime | classes                                  |
        | `work.examples.enabled` true           | claude  | business                                 |
        | `work.examples.enabled` true           | codex   | business                                 |
        | examples and `operatorAware` both true | claude  | `policy`, and `domain` at `expert`,      |
        | examples and `operatorAware` both true | codex   | `policy`, and `domain` at `expert`,      |

    Scenario: E2 · an expert-level domain question is decided, not asked
      Given a fixture project with examples and `operatorAware` both true
      When the refine command is rendered
      Then its discovery beat says that under "--autonomous" a `domain` question at `expert` is decided and recorded rather than asked

    Scenario: E3 · research still settles a fact before any decision
      Given a fixture project with examples and `operatorAware` both true
      When the refine command is rendered
      Then its discovery beat says that under "--autonomous" a `domain` question at `working` or `new` still goes to the researcher first, and closes "researched F<n>" when a sourced finding settles it
      And that only a question research leaves open is decided
      And that the batch of researched examples is not put to the operator, and the hand-back lists it

    Scenario: the operator-aware prose stays out of an off render
      Given a fixture project with `work.examples.operatorAware` absent
      When the refine command is rendered for Claude and for Codex
      Then no sentence that only an operator-aware fragment holds appears in it

    Scenario Outline: both map templates teach the new label
      When the <template> is read
      Then its comment says "[decided D<n>]" and "decided D<n>" are written only for an entry in the item's DECISIONS.md that settles that token
      And its worked example map is unchanged

      Examples:
        | template                                  |
        | default `EXAMPLES.md` template            |
        | operator-aware `EXAMPLES.md` variant      |
