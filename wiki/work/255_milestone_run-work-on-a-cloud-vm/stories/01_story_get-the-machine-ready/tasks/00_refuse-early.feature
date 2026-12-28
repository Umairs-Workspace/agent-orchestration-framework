@cli @work @work-stream
Feature: Refuse what cannot run before a VM is created

  @executable
  Scenario: An item that cannot be sent creates nothing
    Given an item whose folder has uncommitted changes
    When the operator runs it on a VM
    Then the run refuses and no VM is created

  @executable
  Scenario: An item that already has a VM gets that run back
    Given a run of the item that already holds a VM
    When the operator runs the item again
    Then the existing run is returned and no second VM is created

  @executable
  Scenario: A full pool says who holds it
    Given a pool at its cap
    When the operator runs an item
    Then the refusal names who holds the VMs
