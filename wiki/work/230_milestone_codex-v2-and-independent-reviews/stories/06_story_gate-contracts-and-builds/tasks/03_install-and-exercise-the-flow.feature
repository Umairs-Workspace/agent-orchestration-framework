@cli @assets @distribution
Feature: Use the installed workflow for decision review

  Rule: R4 · Installed prompts preserve the lifecycle across versions and runtimes
    @executable
    Scenario: E10 · Updated prompts describe a complete and usable handoff
      Given disposable installations of v1 and v2 for Claude and Codex
      When I run "aof work update" twice on each
      Then each installed refine procedure checks before contracts and explains how to resume
      And each build procedure declares build purpose before edits and explains the owner remedy and operator-only skip
      And each workflow and its decision template distinguish Stage values refine, build and verify
      And the second update leaves identical guidance

    @executable
    Scenario: E11 · Ordinary work continues when no review is owed
      Given 7 has ADR-003 with review off and 8 has review enabled with no decision history
      When each proceeds through refinement and build
      Then no decision reviewer launches or consumes an attempt
      And neither item is blocked by decision review

    @manual
    Scenario: E12 · A live reviewer challenges the decisions before the first task
      Given disposable v1 and v2 projects start without ADRs and record two decisions at Decide
      When I exercise Claude authorship with a fresh Codex reviewer on v1 and the reverse on v2
      And each reviewer reports two findings before the first task
      And I keep the first with a reason, stop, restart and return the second
      Then refine supersedes only the second choice and one fresh review examines the revision
      And the unchanged finding keeps its answer and the remaining contracts and build proceed after clearance
      And the evidence identifies distinct sessions, the two revisions, the answers and the ordering of the first task and build

    @executable
    Scenario Outline: An unrelated operation cannot start a decision reviewer
      Given decision review is configured
      When I request <operation>
      Then no decision review is charged or launched
      And <outcome>

      Examples:
        | operation                                      | outcome                                          |
        | a chore start                                  | the normal chore path remains available           |
        | a spike start                                  | the normal spike path remains available           |
        | a dry run with decisions                       | the review is described without writing evidence  |
        | a lifecycle run-start with no build purpose    | the run is not recorded as a build                |
        | a verify run-start on an unreviewed owner      | the command does not capture a build baseline     |
