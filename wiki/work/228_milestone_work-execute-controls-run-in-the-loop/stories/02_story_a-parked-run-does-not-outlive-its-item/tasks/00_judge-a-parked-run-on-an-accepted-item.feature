@cli @work @work-stream
Feature: A parked run on an accepted item is judged on staleness
  In order that a question nobody can still answer does not hold a run open forever
  the stale-run scan exempts a parked run only while its item is not done (ADR-003 §1)

  Background:
    Given the heartbeat threshold is 30 minutes

  Rule: R1 · On an accepted item, a parked run is judged on staleness like any other run

    @executable
    Scenario: E1 · a run parked on an accepted item is reclaimed once stale
      Given item 222 is done
      And its verify run "20261207T135637180Z-0005" is running, last beat at "2026-12-07T13:59:31Z"
      And that run's last ask is unanswered
      When a reclaim scan over 222 runs at "2026-12-10T11:00:00Z"
      Then the run is failed with failure reason "runtime_offline" and a reclaimedAt of "2026-12-10T11:00:00Z"
      And 222's status is still done

    @executable
    Scenario: E2 · a run parked on an item still in review is left alone
      Given an item in-review holds a verify run parked on an unanswered ask 3 days ago
      When a reclaim scan over that item runs
      Then the run record is byte-unchanged and still running

    @executable
    Scenario: E3 · a session that has just accepted its item keeps its run
      Given a verify session moved its item to done 5 minutes ago
      And its run last beat 5 minutes ago with no open ask
      When a reclaim scan over that item runs
      Then the run is still running
      And the session's own run-complete then settles it as done

    @executable
    Scenario Outline: the ask exemption holds only until the item is done
      Given an item whose status is <status>
      And it holds a running run last beaten <age> ago whose last ask is <ask>
      When a reclaim scan over that item runs
      Then the run is <result>

      Examples:
        | status      | age    | ask        | result    |
        | blocked     | 3 days | unanswered | running   |
        | in-progress | 3 days | unanswered | running   |
        | not-started | 3 days | unanswered | running   |
        | done        | 29 min | unanswered | running   |
        | done        | 31 min | unanswered | reclaimed |
        | done        | 31 min | answered   | reclaimed |
        | in-progress | 31 min | answered   | reclaimed |
