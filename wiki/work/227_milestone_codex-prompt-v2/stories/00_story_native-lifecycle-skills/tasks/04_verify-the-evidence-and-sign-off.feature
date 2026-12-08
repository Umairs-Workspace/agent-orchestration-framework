@cli @assets @validate @executable
Feature: Verify a story with the installed Codex acceptance procedure

  Rule: R5 · Verify preserves the evidence each acceptance gate requires
    Scenario: E9 · Design self-review and human acceptance have distinct evidence
      Given a v2 Codex installation and a UI story with executable, manual and human acceptance scenarios
      When I follow the installed verify procedure and its referenced guidance
      Then it requires the executable results and the agent-run manual evidence
      And it routes the captured screenshot and committed mock or binding checklist to labelled inline self-review
      And it leaves the human acceptance scenario open until the operator supplies the verdict
      And no reachable Codex design guidance directs a writable helper to judge the screenshot

    Scenario: E10 · Missing code review holds acceptance of the current change
      When I read the installed Codex verify procedure for a story that owes independent code review
      Then it reports "code-review-missing" and gives the native review remedy
      And it requires a clean review on the current change or the operator's explicit one-story skip reason
      And a skip without a reason or one covering a whole milestone cannot stand in for that evidence
