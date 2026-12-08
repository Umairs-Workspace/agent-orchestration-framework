@cli @assets @work-stream @executable
Feature: Review from the installed Codex procedure

  Rule: R4 · Interactive and loop-owned reviews identify who judged the change
    Scenario: E7 · Interactive review is labelled inline self-review
      Given the v2 review entry in an interactive Codex project with orchestrated mode
      When I follow its references to the installed continue procedure and lens guides
      Then the instructions require the gate ladder before structural and behavioural review
      And they require the reporting bar and the label "inline self-review"
      And they assign judgement to the current session with no QA, judge or build-helper substitute

    Scenario: E8 · The independent session writes the loop’s review report
      Given the installed Codex review procedure and a loop-owned REVIEW PASS
      When I follow its procedure with AOF_REVIEW_RESULT set
      Then it reviews the supplied build change or fix delta and preserves the loop's run and status ownership
      And it requires one report at that path with the supplied story, build run, change and review run identities
      And it returns findings to the loop, leaving status moves and fixes to the loop's owner

    Scenario: The operator guide describes the available Codex review routes
      When I consult the project's prompt-version-2 guide to choose a review route
      Then it lists the four native skills and the two available Codex build helpers
      And it identifies inline self-review and independent loop review and explains why the Codex judge is absent
