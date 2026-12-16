@cli @work @validate @executable
Feature: Apply the approved rule to Claude and Codex
  Rule: R1 · Apply the approved rule to Claude and Codex
    Scenario: E1 · An approved rule produces scoped Claude and Codex assets with precision loss reported
      Given a rule scoped to the archive connector with an approved revision
      When I apply project assets for both runtimes
      Then Claude receives the path rule and Codex receives scoped guidance with any precision loss reported

    Scenario: E2 · Existing or edited operator files survive apply, repeat and withdrawal
      Given a user-authored Codex document and a conflicting or edited Claude rule
      When I apply the rule, apply again and withdraw approval
      Then operator content is preserved and only unchanged managed guidance can be removed
