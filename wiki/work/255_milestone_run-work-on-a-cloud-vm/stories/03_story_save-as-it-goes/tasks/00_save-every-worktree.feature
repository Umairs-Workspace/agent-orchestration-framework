@cli @work @work-stream
Feature: Save every worktree without disturbing the loop

  @executable
  Scenario: Uncommitted and new files are saved
    Given uncommitted changes and new files
    When the work is saved
    Then both are pushed, and HEAD, the index and the branches have not moved

  @executable
  Scenario: Every lane is saved
    Given a lane worktree beside the main checkout
    When the work is saved
    Then the lane's work is pushed too, and stays when the lane goes

  @executable
  Scenario: Nothing changed means nothing pushed
    Given no change since the last save
    When the work is saved
    Then nothing is pushed

  @executable
  Scenario: A dead VM loses at most one save
    Given a VM that is killed between two saves
    When the operator collects the run
    Then everything up to the last save is there
