@cli @work @work-stream
Feature: Report findings without fixing the reviewed code

  Rule: R2 · Report findings without fixing the reviewed code

    @executable
    Scenario: E4 · Report a reproduced Blocker
      Given a loop-owned reviewer finds a locked contract violation in a changed file
      When it completes review
      Then the result identifies the story, build/change and review run with severity, location, evidence and a classified Blocker and leaves implementation and tests untouched

    @executable
    Scenario: E5 · A completion signal alone cannot pass a story
      Given the review session exits successfully but its durable result is absent
      When the shell consumes the result
      Then review is incomplete and no clean verdict or promotion is recorded

    @executable
    Scenario: E6 · Hand an operator their findings
      Given an operator used teach, built the story and requested review
      When the reviewer reproduces a Blocker
      Then it reports the finding to the operator and starts no continue fix

    @executable
    Scenario Outline: Respect the standalone review contract
      Given the review is for <context>
      When the procedure finishes
      Then the result is <outcome>

      Examples:
        | context | outcome |
        | a manual build with a Blocker | findings returned to the operator with status unchanged |
        | a clean whole operator-built story | existing in-review handoff |
        | an operator-built task | task findings with no parent promotion |
        | a milestone ref | refusal with no run |
        | a milestone ref given to the code-review drive | refusal before any run is minted |

    @executable
    Scenario Outline: Validate the report before consumption
      Given a loop-owned review returns <output>
      When the shell matches the report against its pass
      Then the result is <outcome>

      Examples:
        | output | outcome |
        | well-formed empty findings for this change | clean pass |
        | malformed findings | incomplete review |
        | another story or build ID | incomplete review |
        | findings for an earlier change | incomplete review |
        | a Blocker lacking required evidence | incomplete review |
