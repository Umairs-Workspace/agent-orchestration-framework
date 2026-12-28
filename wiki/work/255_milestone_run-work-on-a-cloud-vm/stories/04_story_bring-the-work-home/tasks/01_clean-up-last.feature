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
