@cli @work @validate @executable
Feature: check validates the registry, then reports its groundedness
  In order that one verb answers whether the controls are well formed and how they are grounded
  "aof work controls check" runs the validation and then the groundedness report, and only the
  validation can fail it (228/ADR-006 §1)

  Rule: R2 · `aof work controls check` validates the registry, then reports groundedness, and fails only on a validation error

    Scenario: E6 · warnings and unanchored loops are reported and do not fail the check
      Given this repository's registry, with 0 errors, 33 warnings and 4 unanchored loops
      When I run "aof work controls check"
      Then it prints "0 error(s), 33 warning(s)"
      And then it prints "4 unanchored loop(s)"
      And it exits 0

    Scenario: E7 · a validation error fails the check
      Given a registry holding one record with no frontmatter and nothing ungrounded
      When I run "aof work controls check"
      Then it reports "loop-record-unparseable" as an error
      And it exits 1

    Scenario Outline: only a validation error decides the exit
      Given a registry with <errors> validation error(s), <warnings> warning(s) and <unanchored> unanchored loop(s)
      When I run "aof work controls check"
      Then it exits <exit>

      Examples:
        | errors | warnings | unanchored | exit |
        | 0      | 0        | 0          | 0    |
        | 0      | 0        | 2          | 0    |
        | 1      | 0        | 0          | 1    |
        | 2      | 5        | 4          | 1    |

    Scenario: the JSON answer carries both reports in one result
      When I run "aof work controls check --json"
      Then the result holds the validation summary and the groundedness report as two keys
