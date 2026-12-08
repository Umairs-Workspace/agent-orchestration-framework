@cli @assets @planning @executable
Feature: Frame and contract work from the installed Codex refine skill

  Rule: R2 · Refine loads the guidance needed to frame and contract the work
    Scenario: E3 · A milestone touching authentication and personal data reaches both conditional lenses
      Given a version 2 Codex installation with the native refine entry
      When I follow its milestone Decide and Break-down instructions
      Then the installed text directs framing to the framing guide and blocking unknowns to the research guide
      And its authentication-boundary condition leads to the security guide and SECURITY.md
      And its personal-data condition independently leads to the compliance guide and COMPLIANCE.md
      And the story Contract step points to the installed contract guide

    Scenario: E4 · A driven business question retains its identity until answered
      Given the version 2 Codex refine procedure installed with examples enabled
      When I read the instructions for an unanswered business question in a driven interactive cascade
      Then they require one native ask carrying the story and question token
      And they hold that story before its tasks until a recorded answer settles the question and doctor permits formulation
      And the shell owns the run while the session completes independent stories
