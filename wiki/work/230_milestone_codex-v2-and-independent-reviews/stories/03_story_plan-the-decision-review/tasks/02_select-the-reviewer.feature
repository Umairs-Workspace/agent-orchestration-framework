@cli @adapter @validate
Feature: Choose a compatible model, runtime and effort

  Rule: R3 · Resolve each reviewer setting from the plan, flags, project and refine in that order
    @executable
    Scenario: E7 · A plan model and a flag effort win independently
      Given the step selects sonnet and work.agents.decisionReview sets effort medium
      When I start with --model decision-review=opus:high
      Then the reviewer choice is Claude sonnet at high effort
      And the start line shows the winning model and effort

    @executable
    Scenario: E8 · A runtime switch uses the new runtime's default
      Given refine uses Claude sonnet at medium effort
      And decision review settings select only codex
      And Codex advertises gpt-6.1-sol as its default with medium effort supported
      When I start the item
      Then the selected reviewer is Codex gpt-6.1-sol at medium effort

    @executable
    Scenario: E9 · A model cannot override a stronger incompatible runtime
      Given the plan pins decision-review to claude without naming a model
      When I request --model decision-review=gpt-6.1-sol
      Then the refusal identifies the review step, Claude and gpt-6.1-sol before launch

    @executable
    Scenario Outline: An omitted choice inherits only compatible defaults
      Given refine uses Claude sonnet at medium and review is enabled
      And the Codex catalogue supports gpt-6.1-sol at medium and high
      When I combine project settings <settings> with model flag <flags> and plan choice <step>
      Then the reviewer choice is <choice> and the refine choice stays unchanged

      Examples:
        | settings          | flags                       | step          | choice                     |
        | empty             | none                        | none          | Claude sonnet medium       |
        | opus and high     | none                        | none          | Claude opus high           |
        | Claude runtime    | decision-review=gpt-6.1-sol | effort high   | Codex gpt-6.1-sol high     |
        | gpt-6.1-sol       | none                        | none          | Codex gpt-6.1-sol medium   |
        | opus              | decision-review=sonnet:high | effort medium | Claude sonnet medium       |

    @executable
    Scenario Outline: Unsupported settings identify the failing choice
      Given Codex offers only gpt-6.1-sol at medium
      When I request decision review with <input>
      Then the operator sees <problem> and its source before any session starts

      Examples:
        | input                                  | problem                           |
        | project runtime unknown                | work.agents.decisionReview.runtime |
        | empty project model name               | work.agents.decisionReview.model  |
        | Codex model gpt-6.2-sol                | model absent from catalogue       |
        | Codex runtime inheriting high effort   | unsupported effort                |
        | plan runtime codex with plan model opus | incompatible model and runtime   |
