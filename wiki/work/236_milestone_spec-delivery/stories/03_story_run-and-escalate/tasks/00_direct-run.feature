@cli @work @planning
Feature: Run the contract recorded on the owner

  Rule: R1 · Schedule the work its recorded method needs
    @executable
    Scenario: E1 · Direct build on a ready spec
      Given 12 has an agreed export result and no stories or extra review obligations
      When I preview aof work start 12 --dry-run
      Then I see build followed by verification and no session starts
      When I start 12
      Then the first working session builds 12 without a breakdown or invented child

    @executable
    Scenario: E2 · An empty ACD item still needs refinement
      Given 12 is a ready spec and 13 uses acceptance-criteria and neither has stories
      When I preview the range 12-13
      Then the first phase for 12 is build and the first phase for 13 is refinement
      And no item is reported complete merely because it has no stories

    @executable
    Scenario: E3 · A dependent spec waits and resumes in place
      Given spec 14 depends on unfinished 12
      When I preview the next available work
      Then 14 is not offered as ready
      When 12 finishes and I start 14, stop after its checkpoint and resume
      Then work continues from the checkpoint on 14 with its original method
      And the recorded staffing and outstanding checks survive

    @executable
    Scenario Outline: Execution choices do not change the contract
      Given a ready spec configured for <staffing> work
      When I start it in <interaction> mode
      Then the selected method remains spec and no scenario breakdown is required

      Examples:
        | staffing     | interaction |
        | solo         | interactive |
        | orchestrated | autonomous  |
