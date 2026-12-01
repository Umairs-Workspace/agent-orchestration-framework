@executable @docs @assets @planning
Feature: An autonomous cascade stops once, at the end, and only for what blocks it

  WHY. `--all` cascades a milestone to fully refined and stops once for a review. Under
  `--autonomous` that review stop is dropped (SPEC): the hand-back still presents the whole tree and
  every decision taken, and the session waits for the operator only when something blocks a story
  (ADR-004 §3, §4).

  Rule: R3 · Only an autonomous cascade drops its end review, and it stops only for what blocks it

    Scenario: E5 · nothing blocked, nothing asked
      Given a fixture project with `work.examples.enabled` true
      When the refine command is rendered for Claude
      Then its "--all" block says that with "--autonomous" no question is asked at the end review, and the hand-back is presented without waiting
      And its output section says the hand-back lists every decision taken (its id, the question and the option) apart from the defaults taken and the researched examples

    Scenario Outline: each cascade fragment drops the end-review question under the flag
      Given a fixture project with <practices>
      When the refine command is rendered for <runtime>
      Then its milestone cascade says the open questions are asked at the single end review only without "--autonomous"
      And that with it, they are decided as the discovery beat says, and only blocked stories' questions are asked

      Examples:
        | practices                              | runtime |
        | `work.examples.enabled` true           | claude  |
        | `work.examples.enabled` true           | codex   |
        | examples and `operatorAware` both true | claude  |
        | examples and `operatorAware` both true | codex   |

    Scenario: E8 · without the flag the end review is held as today
      Given a fixture project with `work.examples.enabled` true
      When the refine command is rendered for Claude
      Then its milestone cascade still says every open business question is asked at the single end review, through AskUserQuestion, as a question and never as a default

  Rule: R2 · A completely blocked story waits at its Contract gate, and the rest go on

    Scenario: E4 · the hand-back names each blocked story and its block
      Given a fixture project with `work.examples.enabled` true
      When the refine command is rendered for Claude
      Then its output section says an autonomous hand-back names each story left at the Contract gate and what blocks it
