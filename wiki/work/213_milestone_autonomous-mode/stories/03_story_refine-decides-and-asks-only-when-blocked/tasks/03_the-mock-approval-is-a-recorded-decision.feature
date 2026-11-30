@executable @docs @assets @design
Feature: The design-mock approval is a recorded decision

  WHY. Refine's design-system step asks the operator to approve the mocks it drew. Under
  `--autonomous` that question is decided like any other (SPEC): Approve when the whole scope is
  drawn on the system, Later otherwise, never Revise, and recorded in the milestone's
  `DECISIONS.md` (ADR-007). The approval reference the import stores is the decision, so an auditor
  can follow the baseline back to it.

  Background:
    Given a fixture project with the design-system practice on

  Rule: R4 · The mock approval is decided

    Scenario: E6 · the whole scope drawn: approved by a decision
      When the refine command is rendered for Claude
      Then its design-system records section says that under "--autonomous" step 4 is not asked
      And that the session decides Approve when every surface, state and breakpoint of the scope is drawn on the system
      And that the decision is a DECISIONS.md entry whose Settles names "refine <NN> mock approval, page <page>" and whose evidence names the canvas version and the scope
      And that step 5's import then runs with `--approval "decision D<n>"`

    Scenario: E7 · part of the scope undrawn: Later, by a decision
      When the refine command is rendered for Claude
      Then its design-system records section says the session decides Later when any surface, state or breakpoint is not drawn
      And that DESIGN.md then names the page as awaiting approval and the binding checklist is the baseline, as on Later today
      And that Revise is never decided, because no one has said what to change

    Scenario: the mocks command renders unchanged
      When `/aof:design-system` is rendered for the same project
      Then its drawing steps are byte-identical to their render before 213
