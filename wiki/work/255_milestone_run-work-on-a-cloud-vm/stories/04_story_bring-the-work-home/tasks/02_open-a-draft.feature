@cli @work @work-stream
Feature: Open a draft pull request when asked

  @executable
  Scenario: A draft says nobody has reviewed it
    Given a collected run
    When the operator adds `--pr`
    Then the branch is pushed and a draft opens that says nobody has reviewed it

  @executable
  Scenario: A branch with the token is not published
    Given a collected branch that holds the Claude token
    When the operator adds `--pr`
    Then it is not pushed to the project
