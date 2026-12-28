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

  @executable @bug @finding-F-03
  Scenario: Collecting again brings what came later
    Given a run that was collected before all of its work had arrived
    When the operator collects it again
    Then the branch has the later work

  @executable @bug @finding-F-03
  Scenario: A branch the operator uses is left alone
    Given a collected branch that the operator has checked out or changed
    When the operator collects the run again
    Then that branch has not moved, and the later work is on a branch beside it

  @executable @bug @finding-F-04
  Scenario: What is here never goes back
    Given work fetched from the VM that the work repository does not have
    When the operator collects the run again
    Then that work is still here

  @executable @bug @finding-F-12
  Scenario: A log cannot end a run that is still going
    Given a log that says the run has ended, and a VM that is still at work
    When the operator collects the run
    Then it refuses and removes nothing

  @executable @bug @finding-F-14
  Scenario: Text from a VM cannot disturb what is shown
    Given file names and reasons that hold terminal codes
    When the operator collects the run
    Then the codes are gone from what is printed

  @executable @bug @finding-F-14
  Scenario: An unmerged lane has its risky files named
    Given a lane that was not merged and changes a file that runs by itself
    When the operator collects the run
    Then that file is named with its lane

  @executable @bug @finding-F-19
  Scenario: Only this machine can call a set-up failed
    Given a log that says the run `failed`, and a VM that is at work
    When the operator collects the run
    Then it refuses and removes nothing

  @executable @bug @finding-F-32
  Scenario: A stash comes home with its new files
    Given a stash that holds new files
    When the operator collects the run
    Then those files are counted, the risky ones are named, and so is the command that brings the stash back
