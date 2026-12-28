@cli @work @work-stream
Feature: Clean up only when the work is here

  @executable
  Scenario: The VM, the key and the branches go
    Given work that this machine now holds
    When the collect ends
    Then the VM, the push key and the run's branches in the work repository are gone

  @executable
  Scenario: Work that is only on the VM keeps the VM
    Given a last push that failed and a VM that cannot be reached
    When the operator collects the run
    Then the VM and its key stay

  @executable
  Scenario: A rewritten branch is refused
    Given a branch that no longer holds what was seen there
    When the operator collects the run
    Then it refuses and removes nothing

  @executable @bug @finding-F-01
  Scenario: Work that no save could take in keeps the VM
    Given a VM with work that could not be saved
    When the operator collects the run
    Then the VM and its key stay, and the operator is told what is left and how to reach it

  @executable @bug @finding-F-02
  Scenario: A stopped VM is kept
    Given a VM that stopped with work that was never pushed
    When the operator collects the run
    Then the VM stays, and gives up that work once it has been started again

  @executable @bug @finding-F-02
  Scenario: A lapsed lease does not cost the work
    Given a VM that is up, whose lease has run out
    When the operator collects the run
    Then the VM is asked for its work before it is destroyed

  @executable @bug @finding-F-18
  Scenario: A set-up that failed as the work began is not thrown away
    Given a run recorded as `failed` whose VM did start the work
    When the operator collects the run
    Then the VM is asked, and its work comes home before the VM goes

  @executable @bug @finding-F-22
  Scenario: A silent pool removes nothing
    Given a pool that does not answer when it is asked where the VM is
    When the operator collects the run
    Then the VM and its key stay

  @executable @bug @finding-F-34
  Scenario: A save that failed for a moment is not given up
    Given a VM whose last save failed for a reason that has passed since
    When the operator collects the run again, as the first collect said to do first
    Then the work comes home before the VM goes
