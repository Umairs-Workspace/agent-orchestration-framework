@cli @assets @work-stream @executable
Feature: Build in the selected mode from the installed Codex continue skill

  Rule: R3 · Continue respects the operator’s mode and the loop’s ownership
    Scenario: E5 · The default permits bounded helper work and explicit solo starts zero helpers
      Given the version 2 Codex continue skill installed with no configured mode
      When I follow the story-build entry and its linked instructions
      Then the build guide is reachable and the unset mode resolves to orchestrated
      And the session may work inline or select a named build tier within the dispatch bound
      And "--solo" requires all work in the current session with zero helpers
      And changing mode preserves the same gates and review lenses

    Scenario: E6 · A loop-driven builder hands independent review back to the loop
      Given the installed v2 continue procedure for Codex
      When I follow its branch for AOF_RUN_ID with AOF_LOOP_CODE_REVIEW=1
      Then it limits the session to the assigned story and gives the loop ownership of the run
      And it leaves the built story in-progress for the independent review of its captured change

    Scenario: An interactive milestone walk reaches the milestone guide
      When I follow the milestone branch of the installed Codex continue skill
      Then its reference resolves to the installed continue-milestone guide
      And the instructions use the wave returned by "aof work next" and the bound returned by "aof work dispatch --list"
