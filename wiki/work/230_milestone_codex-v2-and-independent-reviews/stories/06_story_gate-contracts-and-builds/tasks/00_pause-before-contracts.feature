@cli @planning @work-stream
Feature: Check for decisions while refinement is still open

  Rule: R1 · Decide pauses before the first contract when review is owed
    @executable
    Scenario: E1 · Decide creates the first obligation after intake
      Given decision review is enabled and the intake plan for 7 has no decisions or review step
      When driven refine with --all records ADR-003 at Decide
      Then the plan shows one budgeted decision-review step between refine and build
      And the checkpoint preserves revision A, the remaining scope and the cascade mode
      And the deciding turn yields before a fresh reviewer starts
      And no task file or contract writer exists while the report is outstanding

    @executable
    Scenario: E2 · A standalone story checks before formulation without a saved plan
      Given standalone 8 has D1 and review enabled in settings
      When I enter interactive refine of 8 directly at formulation
      Then the handoff identifies 8, the reviewer, the reason and "aof work drive decision-review 8"
      And the checkpoint run has closed before I can use the command
      And inline self-review leaves formulation on hold

    @executable
    Scenario: E3 · Suppression leaves the pause in place
      Given the plan requires review of 7 and Decide has produced ADR-003
      When I start with --no-decision-review and later resume
      Then I see the outstanding obligation, the suppression and the review-only remedy
      And neither invocation starts a reviewer, a contract writer or a build automatically

    @executable
    Scenario Outline: Entry routes stop at the first dependent boundary
      Given <source> requires review and 7 has an uncovered refinement decision
      When I enter through <entry>
      Then the owner handoff identifies the review and its reason before <work>
      And the original mode and requested scope survive the pause

      Examples:
        | source                    | entry                          | work                      |
        | settings                  | interactive milestone refine   | breakdown continues       |
        | a required plan step      | interactive refine with --all  | any writer starts         |
        | a one-run model selection | driven autonomous refine       | contract authoring        |
        | settings                  | direct refine of 7/02          | formulation of 7/02       |
        | a required plan step      | resumed per-story loop         | the next dependent task   |
        | settings                  | whole-item loop without a plan | the first contract        |
