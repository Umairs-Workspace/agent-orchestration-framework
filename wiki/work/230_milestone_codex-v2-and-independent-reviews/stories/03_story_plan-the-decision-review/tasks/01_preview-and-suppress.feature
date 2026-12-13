@cli @work @work-stream
Feature: See the review cost and control automatic launch

  Rule: R2 · Operators can preview and suppress launch without clearing the obligation
    @executable
    Scenario: E4 · An unqualified model leaves optional review off
      Given standalone story 8 has D1 and no review setting or requirement
      When I preview aof work start 8 --model sonnet --dry-run
      Then the usual phases and budgets are unchanged and decision review is off
      And the run needs no reviewer settings or evidence

    @executable
    Scenario: E5 · A one-run choice previews deferred review without spending an attempt
      Given 8 has no decisions or saved plan and review is off in settings
      When I run aof work start 8 --model decision-review=opus --dry-run
      Then the preview explains that the flag enables Claude opus once decisions exist
      And it shows the effort and attempt budget and what happens at Decide
      And no model starts, no evidence is written and the project settings stay unchanged

    @executable
    Scenario: E6 · Suppression explains the stop and keeps the required review visible
      Given 8's plan requires decision-review for D1 and code-review after build
      When I start 8 with --no-decision-review
      Then the start line and refine handoff identify the outstanding review and its reason
      And the handoff explains how to run it without suppression
      And no automatic decision reviewer is scheduled or credited and code review stays enabled

    @executable
    Scenario Outline: Incompatible requests are refused before a run exists
      Given review is off in settings and no plan requires it
      When I submit <choices> as the execution choices for story 8
      Then the refusal names the conflicting option and explains <correction>
      And no run is minted or session started

      Examples:
        | choices                                             | correction                |
        | --thinking decision-review=high                     | how to enable review      |
        | runtime decision-review=codex                       | how to enable review      |
        | --no-decision-review --model decision-review=opus   | remove one of the options |
        | --no-decision-review --thinking decision-review=low | remove one of the options |
        | --no-decision-review and runtime decision-review=codex | remove one of the options |

    @executable
    Scenario Outline: Operators see the same obligation before and during the run
      Given 8 has D1 and review is enabled by <source>
      When I compare the dry run with the start line and refine handoff using <option>
      Then each identifies <state>, the reason, reviewer, effort, budget and next action
      And the preview alone started no model and wrote no evidence

      Examples:
        | source                | option                       | state                       |
        | empty settings object | --no-code-review             | decision review outstanding |
        | required step         | no override                  | decision review outstanding |
        | project model         | --no-decision-review         | suppressed and still owed   |
        | one-run model         | --model decision-review=opus | decision review outstanding |

    @executable
    Scenario: A dry run can name a runtime default without proving it
      Given review is enabled for Codex with no model selected or catalogue available
      When I preview the run
      Then I see that the Codex default still needs validation
      And no reviewer or capability probe starts a model
