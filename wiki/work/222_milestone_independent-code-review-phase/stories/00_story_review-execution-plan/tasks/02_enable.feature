@cli @work @work-stream
Feature: Code review runs only when it is turned on

  Rule: R3 · Code review runs only when it is turned on

    @executable
    Scenario: E6 · Turn code review on in settings
      Given settings carry `work.agents.codeReview: {}` and continue uses Sol at medium
      When the operator inspects the loop plan
      Then code review is on and shows Sol at medium

    @executable
    Scenario: E7 · Turn code review on for one run
      Given settings carry no `codeReview` block
      When the operator runs the loop with `--model code-review=opus:high`
      Then the plan shows code review on with Opus at high for that run only

    @executable
    Scenario: E8 · An unqualified model flag leaves code review off
      Given settings carry no `codeReview` block
      When the operator runs the loop with an unqualified `--model opus:high`
      Then refine, continue and verify use Opus at high and code review stays off

    @executable
    Scenario: E9 · A code-review effort alone is refused
      Given settings carry no `codeReview` block
      When the operator runs the loop with only `--thinking code-review=high`
      Then the loop refuses before minting a run and names `--model code-review=…`

    @executable
    Scenario: E10 · Turn a configured code review off for one run
      Given settings carry a `codeReview` block
      When the operator runs the loop with `--no-code-review`
      Then the plan shows code review off for that run, and a resume keeps it off

    @executable
    Scenario Outline: Say whether code review is on
      Given code review is <state>
      When the operator starts the loop or runs it with `--dry-run`
      Then the start line says <line>

      Examples:
        | state | line |
        | on from settings | code review on, with its effective model and effort |
        | on from the flag | code review on for this run, with its effective model and effort |
        | off | code review off, and how to turn it on |
