@cli @work @validate
Feature: Close only the revision that passed

  Rule: R2 · Evidence belongs to one accepted revision
    @executable
    Scenario: E4 · A later code change requires another check
      Given the export passed test 47
      When I change the export and request acceptance with test 47
      Then I see that test 47 is stale and the affected result must be checked again

    @executable
    Scenario: E5 · A newer failure defeats the older success
      Given test 47 passed and test 49 failed the same required result on the same revision
      When I attempt to accept using test 47
      Then test 49 is the reason the result remains open

    @executable
    Scenario: E6 · Retrying a close does not duplicate sign-off
      Given every check passed and publication was interrupted before acceptance
      When I query delivered work in a new session
      Then a fresh reader cannot recall the draft as delivered work
      When I retry the close without changing the tested inputs
      Then there is one accepted outcome and one sign-off tied to the pre-close revision
      And the generated sign-off itself does not require another run

    @executable
    Scenario Outline: A changed basis invalidates apparent success
      Given all required checks passed before <change>
      When I try to accept without addressing that change
      Then the previous evidence cannot discharge the affected requirement

      Examples:
        | change                                      |
        | the promised order is edited                |
        | a material assumption is superseded         |
        | the operator withdraws approval             |
        | the source changes during publication      |
