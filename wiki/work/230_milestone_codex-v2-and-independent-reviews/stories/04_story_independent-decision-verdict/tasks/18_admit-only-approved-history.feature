@cli @work @work-stream @executable @bug @finding-F-44
Feature: Admit only approved history and code sources

  Scenario Outline: A refine brief names <reference> for the reviewer
    Given an outstanding decision review on a real coordinated run
    When the refine brief offers <reference> as <kind>
    Then the review is refused before any session starts

    Examples:
      | reference                         | kind    |
      | the original request              | history |
      | the owner's own story document    | history |
      | a Markdown note                   | source  |
