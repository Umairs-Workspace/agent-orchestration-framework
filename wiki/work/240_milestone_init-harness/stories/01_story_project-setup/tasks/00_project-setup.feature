@cli @work @scaffold
Feature: Initialize a project safely
  Rule: R1 · Initialize the harness without losing project settings
    @executable
    Scenario: E1 · Keep setup inside the project
      Given a project without AOF and empty user runtime directories
      When I preview and then initialize the project
      Then the user runtime directories remain empty

    @executable
    Scenario: E2 · Preview and initialize once
      Given a project with no work installation
      When I preview and then initialize the selected runtimes
      Then the preview describes the project writes and only initialization creates the work lock and fills missing memory settings

    @executable
    Scenario Outline: E3 · Stop before overwriting an operator file
      Given a project containing <obstacle>
      When I try to initialize it
      Then setup stops before writing any other file
      Examples:
        | obstacle |
        | an unrelated command at the same path |
        | a linked destination |
        | a work directory outside the project |

    @executable
    Scenario: E4 · Keep existing installations and report missing members
      Given an existing installation with custom settings
      When I repeat setup before and after an installed member disappears
      Then the lock and settings keep their original content and I can identify the missing member
