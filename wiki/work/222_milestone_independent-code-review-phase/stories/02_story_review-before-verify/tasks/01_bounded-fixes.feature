@cli @work @work-stream
Feature: Return reproduced Blockers to continue within the existing bounds

  Rule: R2 · Return reproduced Blockers to continue within the existing bounds

    @executable
    Scenario: E4 · Review the fix independently
      Given the first review reports the same evidenced production defect through two lenses
      When the loop admits a fix and continue corrects it
      Then one Blocker reaches the maker and a fresh reviewer checks the fix before promotion

    @executable
    Scenario: E5 · Halt on a non-decreasing Blocker count
      Given the previous admitted fix had one Blocker and the delta review still reproduces one
      When the loop evaluates the report
      Then it records the non-decreasing-count halt with both counts and starts no further fix or verify

    @executable
    Scenario: E6 · Respect the hard ceiling
      Given the run has already consumed MAX_REVIEW_ROUNDS admitted fixes and the reviewer still finds a Blocker
      When the shell evaluates the next fix
      Then the existing hard-cap halt preserves the findings and prevents another fix

    @executable
    Scenario Outline: Use the shared policy
      Given a completed independent review reports <case>
      When the loop evaluates that result
      Then it <action>

      Examples:
        | case | action |
        | only an Important and a Nit | records their established dispositions without a Blocker cycle |
        | a decreasing positive count within the hard cap | uses the existing admissible Blocker fix route |
        | an increased Blocker count | halts for no progress |
        | a clean pass after the last admitted fix | promotes once without consuming another fix round |

    @executable
    Scenario: E7 · Use the existing configured cap and exception
      Given the configured limit is one, the hard limit is three, and a delta review after one admitted fix reproduces one of the two previous Blockers
      When the loop evaluates the strictly smaller count
      Then it admits round two using the existing Blocker exception and records the original configured limit and new count
