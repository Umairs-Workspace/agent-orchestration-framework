@cli @work @work-stream
Feature: The execution record credits each inner loop, and the shell once, per loop run
  In order that "Declared, never ran" names only loops that really did not run
  the projection must group runs by loop run and loop id, and credit the parent once (ADR-004 §3)

  Rule: R2 · The execution record credits each inner loop, and the shell once, per loop run

    @executable
    Scenario: E5 · a full loop run names every loop it ran
      Given story 228/03 holds the runs of loop run "lr-1": refine, continue at cycle 1, continue at cycle 2, review and verify, each declared as ADR-004's table says
      When I run "aof work loop-record 228/03"
      Then "What ran" lists "loop:autonomous-cascade" once for "lr-1"
      And it lists "loop:build-to-green" for "lr-1" with 2 cycles and 2 attempts
      And it lists "loop:review-fix-rereview" and "loop:verify-triage-accept" for "lr-1"
      And "Declared, never ran" names none of those four loops

    @executable
    Scenario: E6 · review inside a continue session is not credited to the review loop
      Given story 228/03 holds only continue runs of loop run "lr-2", minted with code review off
      When I run "aof work loop-record 228/03"
      Then "What ran" lists "loop:build-to-green" and "loop:autonomous-cascade" for "lr-2"
      And "Declared, never ran" still names "loop:review-fix-rereview"

    @executable
    Scenario: E7 · two loop runs are two engagements of each loop
      Given story 228/03 holds continue runs of loop runs "lr-1" and "lr-2"
      When I run "aof work loop-record 228/03"
      Then "What ran" lists "loop:build-to-green" once for "lr-1" and once for "lr-2"
      And it lists "loop:autonomous-cascade" once for "lr-1" and once for "lr-2"

    @executable
    Scenario Outline: coverage still counts run records, not engagements
      Given story 228/03 holds <declared> runs carrying a loop declaration and <bare> runs carrying none
      When I run "aof work loop-record 228/03"
      Then the coverage line reads "<found> runs found for this item, <declared> carrying a loop declaration (<ratio>)"

      Examples:
        | declared | bare | found | ratio |
        | 5        | 0    | 5     | 100%  |
        | 3        | 1    | 4     | 75%   |
        | 0        | 2    | 2     | 0%    |

    @manual
    Scenario: The SPEC's outsider check on a freshly looped item
      Given a small item in this repository, never looped before, with code review on
      When "aof work loop" drives it through build, review and verify
      And I run "aof work loop-record" on the item that held the build
      Then "What ran" names "loop:build-to-green" and "loop:review-fix-rereview"
      And the record and the command line are kept in the story's VERIFICATION.md
