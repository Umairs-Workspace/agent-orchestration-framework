@cli @adapter @work-stream @executable @bug @finding-F-01
Feature: Use the advertised Codex defaults for a decision review

  Scenario Outline: A reviewer can inherit either choice
    Given an outstanding decision review on Codex with <selection>
    And the native catalogue supplies a compatible default model and effort
    When I run the printed decision review command
    Then one fresh reviewer starts with the compatible selection
    And a valid clean report covers the requested revision on the first attempt

    Examples:
      | selection                             |
      | only the runtime                      |
      | a supported effort and no model       |
      | an advertised model and no effort     |
      | an advertised model and valid effort  |

  Scenario: An unsupported explicit pin still refuses the launch
    Given an outstanding decision review with a model absent from the Codex catalogue
    When I run the printed decision review command
    Then the requested model is identified as unsupported before any session starts
    And the revision remains outstanding
