@cli @adapter @work-stream @executable @bug @finding-F-16
Feature: Launch the decision reviewer as an automated session

  Scenario Outline: A decision reviewer cannot act as the operator
    Given a direct decision review launched on <runtime>
    When the reviewer's session runs <command> on another owner
    Then the command is refused as not the operator
    And the other owner's skip and answers are unchanged

    Examples:
      | runtime | command                                                        |
      | Claude  | aof work drive decision-review <owner> --skip-decision-review |
      | Codex   | aof work drive decision-review <owner> --skip-decision-review |
      | Claude  | aof work answer <owner> on a decision finding                  |
      | Codex   | aof work answer <owner> on a decision finding                  |
