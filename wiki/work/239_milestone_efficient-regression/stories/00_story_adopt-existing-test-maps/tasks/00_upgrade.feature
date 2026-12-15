@cli @work @scaffold
Feature: Adopt verification without remapping a project
  Rule: R1 · Upgrade an existing project without losing test policy
    @executable
    Scenario: E1 · Keep runner capabilities on both runtimes
      Given a TAP project that only reports cases and a runner that reports counts per file
      When I map tests and update the Claude and Codex workflows
      Then I can identify the required invocation granularity and prerequisites
      And existing custom commands and opt-outs are preserved

    @executable
    Scenario: E2 · Reconcile stale guidance without rewriting it
      Given a local guide that mandates a full run and an optional custom gate
      When I preview and apply the update twice
      Then I see how to reconcile the policy with my guide
      And the guide is unchanged and the second update has no new edits
