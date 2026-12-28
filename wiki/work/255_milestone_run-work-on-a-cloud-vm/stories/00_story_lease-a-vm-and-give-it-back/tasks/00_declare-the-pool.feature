@cli @work @work-stream
Feature: Declare the pool in the machine's own config

  @executable
  Scenario: The machine's config declares the pool
    Given `~/.aof/aof.config.json` with a `cloud` key
    When a cloud command runs
    Then it uses the pool commands, work repository and token command named there

  @executable
  Scenario: A project cannot declare one
    Given a project whose own config has a `cloud` key
    When a cloud command runs there
    Then that key is not used

  @executable
  Scenario: A machine that declares nothing is told what to add
    Given no `cloud` key
    When a cloud command runs
    Then it refuses and says what to add, and where

  @executable
  Scenario: Checking a machine creates nothing
    Given a machine that is not ready in several ways
    When the operator runs `aof cloud check`
    Then each problem is named with what to do, and no VM is created
