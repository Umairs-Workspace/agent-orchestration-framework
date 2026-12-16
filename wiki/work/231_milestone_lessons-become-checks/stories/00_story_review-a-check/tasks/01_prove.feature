@cli @work @validate @executable
Feature: Prove the approved check
  Rule: R2 · Only a reviewed and exercised check protects the lesson
    Scenario: E4 · Approval is bound to reviewed project content
      Given a pending proposal
      When I approve a specific revision
      Then verification still requires separate execution permission
      And changed content, an obsolete revision or an escaping path cannot be used

    Scenario: E5 · Track actual protection through reversion
      Given an approved check landed through project review
      When the normal runner passes both named examples
      Then the lesson refers to its control once across repeated retrospectives
      And reversion with a reason preserves the lesson and prior decisions

    Scenario Outline: Incomplete enforcement cannot count as protection
      Given an approved revision
      When the project has <problem>
      Then the check is unprotected

      Examples:
        | problem               |
        | missing check         |
        | disabled registration |
        | skipped example       |
        | missing fitness row   |
        | failed run            |

    Scenario: E6 · A fresh checkout enforces the rule without memory
      Given a fictional printing service with the approved check
      When I run normal checks for the original and renamed library with memory off
      Then artwork in a client job passes for each name
      And embedding either logo in the shared engine fails
