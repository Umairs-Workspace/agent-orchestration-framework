@cli @work @work-stream
Feature: Lease one VM for one run, and release only that one

  @executable
  Scenario: A lease names its run
    When a run leases a VM
    Then the VM's holder names the project, the item and the run

  @executable
  Scenario: A refusal of the pool is explained
    Given a pool that refuses because it is full
    When a run asks for a VM
    Then the run refuses in the pool's own words

  @executable
  Scenario: An expired sign-in reaches the operator
    Given a pool command whose sign-in has expired
    When a run asks for a VM
    Then the operator sees the pool's own advice

  @executable
  Scenario: Someone else's VM is left alone
    Given a VM that another holder has leased since
    When the run releases its VM
    Then that VM is not destroyed
