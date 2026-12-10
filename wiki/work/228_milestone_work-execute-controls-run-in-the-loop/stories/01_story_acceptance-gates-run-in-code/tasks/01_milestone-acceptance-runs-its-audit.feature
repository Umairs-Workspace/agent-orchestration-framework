@cli @work @validate
Feature: A milestone's acceptance runs its own scoped audit
  In order that a milestone whose own controls stopped measuring is not accepted (ADR-002 §2)
  the move of a milestone to done must run the audit scoped to that milestone

  Background:
    Given milestone 230 at "in-review" whose stories are all "done"
    And 230's regression gate, document budget and code reviews admit its acceptance

  Rule: R3 · A milestone's move to done runs its own scoped audit: an error refuses, a warning is reported
    @executable
    Scenario: E8 · a warning-only audit lets the milestone be accepted and is reported
      Given 230's scoped audit finds the warning "evidence-registration-unchecked" and no error
      When I run "aof work status 230 done"
      Then 230 is "done"
      And the output names the warning "evidence-registration-unchecked"

    @executable
    Scenario: E9 · an error-severity audit finding refuses the move
      Given 230's fitness register records FF-23001 as green
      And FF-23001's control now fails
      When I run "aof work status 230 done --json"
      Then the move is refused with code "audit-red"
      And the refusal names the finding "evidence-contradicted" for FF-23001
      And 230 is still "in-review"

    @executable
    Scenario Outline: the scoped audit's findings decide the move
      Given 230's scoped audit finds <findings>
      When I run "aof work status 230 done"
      Then the move <result>

      Examples:
        | example | findings                                       | result                                       |
        | E10     | the warning "evidence-no-register" only        | succeeds and names "evidence-no-register"    |
        |         | no finding                                     | succeeds                                     |
        |         | one warning and one error                      | is refused with "audit-red" naming the error |
        |         | the error "evidence-unrunnable" for FF-23001   | is refused with "audit-red"                  |

    @executable
    Scenario: E11 · a repository-wide census finding does not refuse a milestone
      Given the repository holds a suite no runner registers
      And 230's own fitness controls all hold
      When I run "aof work status 230 done"
      Then 230 is "done"
      And no "audit-suite-unregistered" finding is reported

    @executable
    Scenario Outline: only a milestone's move to done runs the audit
      Given an audit whose findings would refuse a milestone
      When I move <item> to "<target>" with "--json"
      Then the move succeeds and its result carries no audit report

      Examples:
        | item                              | target      |
        | story 231/00 at "in-review"       | done        |
        | milestone 231 at "in-progress"    | in-review   |
        | milestone 231 at "in-progress"    | blocked     |

    @manual
    Scenario: accepting a real milestone costs seconds
      Given a scratch copy of this repository with milestone 227 returned to "in-review"
      When I run "aof work status 227 done --gate-override <reason>" and time it
      Then the audit's warning is printed
      And the move completes in under 30 seconds
