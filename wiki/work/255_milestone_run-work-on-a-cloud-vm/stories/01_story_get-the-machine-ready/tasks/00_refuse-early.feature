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

  @executable @bug @finding-F-08
  Scenario: A work repository that is not fit is refused first
    Given a work repository that is public, has Actions on, or cannot be read
    When the operator runs an item on a VM
    Then the run refuses before there is a VM or a push key

  @executable @bug @finding-F-15
  Scenario: A moved item is not committed yet
    Given an item whose folder was moved and not committed
    When the operator runs it on a VM
    Then the run refuses

  @executable @bug @finding-F-15
  Scenario: Ctrl+C ends the wait for a VM
    Given a run that is waiting for a VM
    When the operator presses Ctrl+C
    Then the wait ends and no push key is left

  @executable @bug @finding-F-21
  Scenario: A run's own stopped VM is not given up for room
    Given a full pool in which a stopped VM belongs to a run that has not been collected
    When the operator runs another item
    Then the run refuses and names the run to collect
