@cli @work @memory
Feature: Keep approved checks portable
  Rule: R1 · Keep approved checks portable
    @executable
    Scenario: E1 · Preserve an existing decision
      Given a proposal made with CRLF text
      When a maintainer approves and verifies the files in an LF checkout
      Then the original revision and history remain valid
      And restoring the baseline allows reversion

    @executable
    Scenario: E2 · Refuse content drift
      Given an approved file or a reviewed baseline
      When its content changes beyond the checkout line endings
      Then proof or approval is refused without running a broader suite
