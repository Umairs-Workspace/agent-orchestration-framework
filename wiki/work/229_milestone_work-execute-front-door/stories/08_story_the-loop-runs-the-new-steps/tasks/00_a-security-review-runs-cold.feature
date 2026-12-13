@cli @work @work-stream @executable
Feature: A security review runs cold
  In order that a security pass the plan requires happens on every run, judged by a session that did not write the code
  the loop runs the installed review procedure with the security lens alone, records its verdict, and sends a Blocker back to build (229/ADR-003 §2)

  Rule: R1 · A security review runs cold, with the security lens only, and its Blocker goes back to build

    Scenario: E1 · a clean security review is recorded and the story moves on
      Given a story whose plan holds "refine", "build", "security-review", "verify"
      When the loop builds the story to green and the security review returns no finding
      Then a security-review run is recorded with "lens": "security" and a clean verdict for the story's current change
      And the story moves to "in-review"

    Scenario: E2 · a Blocker goes back to build, and the fix is reviewed again cold
      Given the same story, whose security review returns one reproduced Blocker
      When the loop settles the review
      Then a build session is driven with that Blocker as its finding
      And after the fix, a new security-review session reviews the new change, with none of the earlier sessions' history

    Scenario: E3 · Blockers that do not shrink halt the story within the shared bound
      Given the same story, whose security review returns two Blockers on every pass
      When the loop has used the shared review bound
      Then the story halts as a code review halts today, below verify, with its last findings named

    Scenario: the security review is told its lens and its limits
      Given the same story
      When the loop launches its security-review session
      Then the session's input names the security lens, the story, the build run and the change under review
      And it says to report findings only, and to edit no code, test or contract

    Scenario Outline: the order of the two reviews
      Given a story whose plan holds <reviews>
      When the loop builds the story to green with every review clean
      Then the review sessions ran in the order <order>

      Examples:
        | reviews                            | order                           |
        | "code-review" and "security-review" | code-review, then security-review |
        | "security-review" alone            | security-review                 |

    Scenario: a fix prompted by code review is security-reviewed again
      Given a story whose plan holds "code-review" and "security-review", whose code review returns one Blocker
      When the fix is built
      Then both reviews run again on the new change

    Scenario: an incomplete security review is never read as clean
      Given the same story, whose security-review session ends with no valid report
      When the loop settles the review
      Then the pass is recorded as incomplete, and the story does not move to "in-review"
