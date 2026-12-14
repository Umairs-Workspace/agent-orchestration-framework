@cli @adapter @work-stream @executable @bug @finding-F-19
Feature: Start a Claude decision reviewer wherever a Claude code reviewer starts

  Scenario Outline: The reviewer launch prepares the checkout as the code drive does
    Given a <checkout> that Claude has not yet trusted
    And the project <opt-in> the auto-approve trust opt-in
    When I run the decision review on Claude
    Then the reviewer <result>

    Examples:
      | checkout       | opt-in   | result                                                     |
      | lane worktree  | lacks    | starts after its worktree is trusted                       |
      | main checkout  | sets     | starts after the repository is trusted                     |
      | main checkout  | lacks    | stops naming the trust screen and aof work auto-approve --trust |
