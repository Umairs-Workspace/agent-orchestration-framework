@cli @work @validate
Feature: Admit a build only against the decisions in its checkout

  Rule: R3 · Every build route requires current clearance from the decision owner
    @executable
    Scenario: E7 · A direct child build gives a remedy that works after restart
      Given the run that refined 7 required review and 7/02 has existing task contracts
      And the current decisions of 7 have no clearance and there is no child plan
      When I run "aof work drive build 7/02"
      Then I receive "decision-review-missing" naming 7 and "aof work drive decision-review 7"
      And no build run, baseline, lane or builder session starts
      When a new process runs the printed command and obtains a checked clean result
      Then the contracts are unchanged and retrying the build can start with its own baseline

    @executable
    Scenario: E8 · The actual lane is checked again before its first edit
      Given a reasoned operator skip of revision A cleared refinement and admitted a lane for 7/02
      When ADR-003 changes in the lane before its resumed build starts writing
      Then the lane stops with "decision-review-missing" for 7 before any implementation edit
      And the skip remains recorded only for A

    @executable
    Scenario: E9 · A parked question takes precedence over a fresh review
      Given finding F2 is parked on the owner 7
      When I request a build of 7/02
      Then the refusal shows F2, "aof work questions" and the answer command for 7
      And neither a new reviewer nor a builder starts

    @executable
    Scenario Outline: Outstanding decisions block every path into implementation
      Given 7 has an outstanding review for the current revision and no open question
      When <route> attempts to build 7/02 without clearing it
      Then "decision-review-missing" names 7 and "aof work drive decision-review 7"
      And there is no new build lane, build run, builder session or implementation write

      Examples:
        | route                                 |
        | the local work build phase command    |
        | a remote work build assignment        |
        | a hand-run run-start declaring build  |
        | direct dispatch of a build lane       |
        | work start with no saved plan         |
        | a sequential loop with suppression    |
        | a wave of ready children              |
        | a resumed loop entering build         |
        | a retry using an existing lane        |

    @executable
    Scenario Outline: Evidence is scoped to its subject
      Given a required decision review and <record> for 7
      When the build admission check runs for 7/02
      Then the decision check <result>

      Examples:
        | record                                                       | result                     |
        | current clean review followed by a status change              | passes                     |
        | current retained findings and updated operator reasons        | passes                     |
        | current reasoned skip and unrelated review records            | passes                     |
        | clean review then only operational build and verify entries    | passes                     |
        | clean review then a refinement choice added or superseded      | blocks                     |
        | retained choices then an ADR removed                           | blocks                     |
        | clean review then the only reviewed register deleted           | blocks                     |
        | clean review then a reviewed choice relabelled operational     | blocks                     |
        | an unreadable or malformed register                            | blocks                     |
        | a clean report for the same decisions on another owner         | blocks                     |
        | a generic plan skip or launch suppression alone                | blocks                     |
        | current code and security reviews alone                        | blocks                     |

    @executable
    Scenario Outline: A decision verdict grants no unrelated authority
      Given a current clean decision review and an outstanding <requirement>
      When I try to pass that gate
      Then <requirement> remains outstanding

      Examples:
        | requirement     |
        | code review     |
        | security review |

    @executable
    Scenario Outline: Acceptance reads the same owner disposition without spending another attempt
      Given the plan requires decision review and every other requirement is satisfied
      When I request acceptance with <evidence>
      Then the plan gate <effect> and starts no reviewer

      Examples:
        | evidence                            | effect                         |
        | a current checked clean review      | accepts the decision step      |
        | all current findings kept           | accepts the decision step      |
        | a reasoned skip on this revision    | accepts the decision step      |
        | a prior revision's clean review     | keeps the decision step open   |
        | only a generic plan skip            | keeps the decision step open   |
