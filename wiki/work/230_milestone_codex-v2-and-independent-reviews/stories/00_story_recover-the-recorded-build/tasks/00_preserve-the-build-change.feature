@cli @work @work-stream
Feature: Recover the change made by one build

  Rule: R1 · Each build preserves its own change for later review
    @executable
    Scenario: E1 · Deferred review sees only the edits made by B1
      Given price.js contains a local edit before a direct build with automatic review off
      When B1 changes another line and adds an untracked price.test.js
      And I request review after restarting AOF
      Then the diff shows the new line change and the new test without attributing the earlier edit to B1
      And capture has left my staged changes intact

    @executable
    Scenario: E2 · The merged lane can be reviewed after its worktree closes
      Given B2 built 7/2 in a wave while 7/3 changed stock.js in another lane
      When both changes have merged and both worktrees have closed
      Then a review of 7/2 can still read both B2 snapshots and their diff
      And the diff excludes stock.js and run bookkeeping

    @executable
    Scenario: E3 · A fix answers the previous Blocker without losing the original review scope
      Given B2 added price.test.js and review reported a rounding Blocker
      When B3 fixes only price.js and I recover its review after restart
      Then the reviewer gets the rounding Blocker and only the B3 fix delta
      And changing price.test.js after a clean fix review prevents acceptance
      And the original contract ratchet still compares against the first story snapshot

    @executable
    Scenario Outline: Review preserves both ends of a change across build routes
      Given <route> begins with an unrelated staged edit and a pre-existing ratchet base
      When the builder makes <change> before successful completion
      Then after restart the review shows <result> relative to that build's original start
      And the earlier staged edit is absent from the diff

      Examples:
        | route                                      | change                              | result                         |
        | an interactive run-start marked for build  | a deletion of old.js                | the deletion of old.js         |
        | a loop with automatic review suppressed    | a rename of a.js to b.js            | both paths of the rename       |
        | a wave lane                                | a mode change on check.sh           | the old and new modes          |
        | a direct build                             | an edit outside the declared writes | the undeclared edit            |
        | a build interrupted and resumed after edit | edits before and after the pause    | both edits                     |
