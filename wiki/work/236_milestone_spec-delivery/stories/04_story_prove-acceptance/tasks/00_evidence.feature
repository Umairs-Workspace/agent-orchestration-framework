@cli @work @validate
Feature: Give every result in SPEC a checkable sign-off

  Rule: R1 · Each result needs current evidence from the right source
    @executable
    Scenario: E1 · A passing header test cannot conceal the wrong order
      Given export 12 promises visible loans in display order and headers on an empty table
      And test 47 passes the header case but run 48 sees rows 7, 19 for a table showing 19, 7
      When I request aof work status 12 done
      Then acceptance is refused for the order result and I can inspect the failed observation
      And neither a signed SPEC nor a delivered capability is published

    @executable
    Scenario: E2 · Accepted evidence remains readable from SPEC
      Given test 47 records one header and zero data rows
      And verify run 48 records the agent, descending filter procedure and matching rows 19, 7
      And all other obligations pass on that revision
      When I accept 12
      Then SPEC shows each result, verifier, observed value and a resolvable evidence reference
      And the sign-off names the accepting actor, time, run and checked revision
      And I can read the accepted outcome without a separate verification document

    @executable
    Scenario: E3 · Only the operator can provide a human approval
      Given a human-only check with a handwritten PASS and an agent observation
      When autonomous verification completes the other checks
      Then 12 remains in review and identifies the pending operator answer
      When the operator accepts that check for the same revision and all gates pass
      Then acceptance identifies the actual response separately from the agent evidence

    @executable
    Scenario Outline: Every entry point enforces the same obligations
      Given the export has <defect>
      When I request completion via <entry>
      Then the refusal identifies the unmet obligation and leaves the milestone open

      Examples:
        | defect                              | entry          |
        | a missing result                    | direct status  |
        | a green run for a different owner   | verification   |
        | a missing mandatory reviewer        | direct status  |
        | an outstanding human approval       | resumed loop   |
        | a failed project regression gate    | verification   |
        | an observation with no procedure    | direct status  |
