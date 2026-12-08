@cli @work @work-stream
Feature: Name the whole change a review must echo

  Rule: R6 · The review pass names each identifier whole

    @executable @bug @finding-F-04
    Scenario: E15 · The pass names the change as both trees
      Given a review pass over a change between two snapshot trees
      When the loop composes the reviewer's launch text
      Then it names the whole change id, both trees and the separator, and a report naming one tree is still stale
