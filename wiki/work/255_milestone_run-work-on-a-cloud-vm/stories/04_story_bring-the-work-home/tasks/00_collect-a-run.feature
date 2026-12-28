@cli @work @work-stream
Feature: Collect a run as one branch

  @executable
  Scenario: The branch holds the loop's own commits
    Given a finished run
    When the operator collects it
    Then a local branch has the loop's commits, and one more for what it left uncommitted

  @executable
  Scenario: Collecting works after the VM has gone
    Given a lost run
    When the operator collects it
    Then its last saved work comes back

  @executable
  Scenario: A run still going is not collected
    Given a run that is still going
    When the operator collects it
    Then it refuses

  @executable
  Scenario: Files that run by themselves are named
    Given a branch that changes a workflow file or a hook
    When the operator collects it
    Then those files are named
