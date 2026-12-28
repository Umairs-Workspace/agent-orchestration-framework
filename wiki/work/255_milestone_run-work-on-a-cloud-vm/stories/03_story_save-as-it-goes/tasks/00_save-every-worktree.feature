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

  @executable @bug @finding-F-07
  Scenario: A repository inside the work is named
    Given a git repository inside the work that the operator did not send
    When the work is saved
    Then the rest is saved, and that repository is named as not saved

  @executable @bug @finding-F-16
  Scenario: One file that cannot be read does not stop the rest
    Given a file that git cannot read
    When the work is saved
    Then the rest is saved, and that file is named as not saved

  @executable @bug @finding-F-20
  Scenario: Stashed work is saved
    Given work that was put aside with `git stash`, more than once
    When the work is saved
    Then each of them is pushed

  @executable @bug @finding-F-20
  Scenario: What a save cannot hold is named
    Given a folder git cannot open, or a file kept by Git LFS
    When the work is saved
    Then the rest is saved, and each of those is named as not saved

  @executable @bug @finding-F-23
  Scenario: Two savers do not drop each other's work
    Given two saves of one checkout at the same time
    When both have ended
    Then every later save holds the one that was kept

  @executable @bug @finding-F-30
  Scenario: A file kept by Git LFS is named by every saver
    Given a Git LFS file that this run left in a stash, or in a lane that has gone
    When any saver saves the work
    Then the file is named as not saved

  @executable @bug @finding-F-35
  Scenario: Only what can still be fetched is named
    Given a Git LFS file that was sent and only moved, or a repository in a lane that has gone
    When the work is saved
    Then neither is named as not saved
