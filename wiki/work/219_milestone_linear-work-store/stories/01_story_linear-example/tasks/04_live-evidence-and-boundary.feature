@cli @work @board @adapter
Feature: The adapter's assumptions are measured on a live workspace, and Linear stays out of shared code
  @manual
  Scenario: Linear's change and ordering behaviour is recorded before the adapter relies on it
    Given an operator-designated Linear workspace and team, and an OAuth app with client credentials switched on
    When A1, A2 and A5 from RESEARCH are measured against it
    Then the story's VERIFICATION records which tracked changes advance updatedAt, whether Linear rebalances an integer sortOrder, and whether project history names an actor
    And each adapter rule that depends on them cites the recorded result

  @manual
  Scenario: The poll interval is set from the measured cost of a poll
    Given the same workspace holding 50 and then 250 linked items
    When the complexity of a poll and of a full read is measured (A3)
    Then VERIFICATION records both costs
    And the definition's poll.intervalMs is the shortest interval that keeps every control node within a quarter of the hourly budget

  @manual
  Scenario: Two control nodes hold app tokens at the same time
    Given a token minted on this control node
    When a second token is minted from another node's credentials (A4)
    Then the first token still answers, and an expired or revoked token answers 401 with a reason the adapter names
    And VERIFICATION records the exchange with no token in it

  @executable
  Scenario: The provider boundary control covers Linear
    When the provider-boundary arch test scans shared code
    Then it fails on a Linear endpoint, a Linear GraphQL document, a Linear OAuth endpoint or the Linear credentials path outside the Linear example
    And it passes on the tree as built

  @executable
  Scenario: The README names the administrator's setup and performs none of it
    When the Linear example's README is read
    Then it names the workflow states, project statuses and label group the team needs, the OAuth app's client-credentials switch, the credentials file and its permissions, and that only control nodes hold it
    And the adapter's validation names the same items when one is missing
