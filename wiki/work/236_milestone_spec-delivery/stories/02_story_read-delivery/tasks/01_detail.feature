@ui @work @board
Feature: Inspect the work behind a delivery choice

  Rule: R2 · Detail shows the current decision summary
    @executable
    Scenario: E4 · Follow one outstanding assumption to its source
      Given 12 has three decisions with one unresolved assumption on D1
      When I inspect its detail in the CLI and on the board
      Then both summaries identify the three decisions and the one outstanding assumption
      And I can reach D1 from the board using the keyboard
      And the summary excludes unrelated operator feedback

    @executable
    Scenario: E5 · Escalation updates the open item
      Given I am viewing spec milestone 12
      When the refreshed record for 12 changes to acceptance-criteria
      Then the overview and open detail both report the new method
      And the selected item remains 12

    @executable
    Scenario: E6 · A read error is not a clean register
      Given loading the recorded decisions fails
      When I inspect the summary
      Then it reports unavailable decisions instead of zero open assumptions
      And I can retry without leaving the milestone

    @manual
    Scenario: A reviewer can navigate the mixed board at each supported width
      Given the populated and degraded fixtures in DESIGN
      When I render the overview and detail at 390, 768 and 1280 pixels
      Then I can open the intended item and read its method and decision summary at each width
      And I can return to the same selection after keyboard navigation
