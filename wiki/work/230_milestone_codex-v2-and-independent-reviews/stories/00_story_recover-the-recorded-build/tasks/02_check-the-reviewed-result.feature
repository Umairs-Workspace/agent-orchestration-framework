@cli @work @work-stream
Feature: Recheck the reviewed result through acceptance

  Rule: R3 · Only a valid verdict for the unchanged build clears code review
    @executable
    Scenario: E7 · Recording progress leaves a clean verdict current
      Given B2 has a complete clean review and all other acceptance checks pass
      When I record review evidence, move 7/2 to in-review and finish unrelated story 7/3
      Then accepting 7/2 succeeds with the original review run

    @executable
    Scenario: E8 · A test edit invalidates the verdict without a new build
      Given B2 has a complete clean review required by its plan
      When I edit price.test.js without starting another build and request acceptance
      Then acceptance refuses with code-review-missing and leaves 7/2 open

    @executable
    Scenario: E9 · A late verdict cannot clear the next build
      Given review of B2 is outstanding when B3 starts
      When a clean B2 report arrives while B3 is unfinished
      Then it cannot count for B3 and acceptance cannot fall back to B2
      And completing B3 with identical file contents still requires its own review

    @executable
    Scenario Outline: The review result must describe this pass
      Given a build owes only code review and has no earlier verdict
      When the review ends with <result>
      Then the code review requirement is <state>

      Examples:
        | result                                      | state     |
        | only Important findings and Nits            | satisfied |
        | an unresolved Blocker                       | open      |
        | success but no report                       | open      |
        | malformed JSON                              | open      |
        | a different story ref                       | open      |
        | a different build run ID                    | open      |
        | a different review run ID                   | open      |
        | only the ending tree as change ID           | open      |
        | a clean security review alone               | open      |
        | a clean decision review alone               | open      |
        | a clean report after a reviewer edits code  | open      |
        | a clean report after a reviewer edits tests | open      |
        | a clean report after a task contract edit   | open      |

    @executable
    Scenario: Drift during review is caught at settlement
      Given the reviewer started on the sealed result of B2
      When a reviewed implementation file changes before the matching clean report arrives
      Then the settled review is incomplete
      And restoring the file after settlement cannot turn the report into a pass

    @executable
    Scenario Outline: Content drift after a clean pass reopens review
      Given code review passed for the latest build
      When <change> occurs before acceptance
      Then acceptance refuses with code-review-missing

      Examples:
        | change                                         |
        | an implementation edit                         |
        | a mode change to a reviewed file               |
        | restoration of a removed path after a rename   |
        | deletion of a file the build added             |
        | creation of a previously absent declared file  |
        | modification of a task feature                 |
        | addition of a task feature                     |
        | removal of a task feature                      |

    @executable
    Scenario: An explicit waiver remains distinct from a passing review
      Given 7/2 owes only code review
      When the operator requests acceptance with --skip-code-review and a blank reason
      Then AOF refuses the waiver
      And retrying with the reason "manual emergency check" records that reason without a clean verdict
