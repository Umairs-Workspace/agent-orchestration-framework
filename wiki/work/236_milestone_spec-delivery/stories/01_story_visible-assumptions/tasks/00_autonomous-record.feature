@cli @work @planning
Feature: See what the autonomous run relied on

  Rule: R1 · Operators can distinguish an inference from a settled fact
    @executable
    Scenario: E1 · An assumption is visible before sign-off
      Given decision D1 uses a descending order to check the export
      When I inspect the active register
      Then D1 identifies the question, choice, stage, supporting evidence, reason and originating run
      And the assumption that display and storage order differ is visible separately
      And I can see how the verifier will check that assumption

    @executable
    Scenario: E2 · A missing scope decision stays open
      Given the operator said "visible loans" and the table has several pages
      And nothing settles whether to export every matching page
      When the autonomous session reaches the scope decision
      Then it records the open question in STATE and holds the affected work
      And neither a guessed answer nor human approval appears in DECISIONS

    @executable
    Scenario: E3 · A routine run needs no placeholder
      Given a fully specified export with no material judgement calls
      When the run finishes
      Then there is no empty decision register and no missing-register diagnostic
