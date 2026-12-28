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

  @executable @bug @finding-F-09
  Scenario: A changed workflow is read before it is published
    Given a run that changed a CI workflow file
    When the operator adds `--pr` before those files have been named
    Then nothing is pushed, and the files are named

  @executable @bug @finding-F-01
  Scenario: An incomplete run is not published
    Given a run whose VM may still have work
    When the operator adds `--pr`
    Then nothing is pushed

  @executable @bug @finding-F-24
  Scenario: The later work is what is published
    Given later work that came on a branch beside the operator's own
    When the operator adds `--pr`
    Then the branch with the later work is published

  @executable @bug @finding-F-27
  Scenario: Work that ever held the token is not published
    Given a run whose VM found the token in its work, and a token that has been replaced since
    When the operator adds `--pr`
    Then nothing is pushed

  @executable @bug @finding-F-31
  Scenario: A leaked token is remembered after the VM has gone
    Given a run whose VM alone knew that its work had held the token
    When the operator collects it, and later adds `--pr`
    Then nothing is pushed

  @executable @bug @finding-F-33
  Scenario: A token that the collect itself found is remembered
    Given a VM whose supervisor died before it saw the token in the work
    When the operator collects the run, replaces the token, collects again and adds `--pr`
    Then nothing is pushed
