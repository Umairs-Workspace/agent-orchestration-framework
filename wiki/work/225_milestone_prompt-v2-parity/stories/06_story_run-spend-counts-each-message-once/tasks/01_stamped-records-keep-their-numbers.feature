@cli @work @work-stream
Feature: A run stamped before the fix keeps its numbers
  In order that a run's spend stays stamped once, as milestone 68 decided,
  a record stamped with the row-counted spend is never recounted or rewritten by the fix

  Rule: R4 · A run record stamped before this fix keeps its numbers

    @executable
    Scenario: E8 · a run stamped with the row-counted spend is not re-stamped
      Given a settled run whose record carries spend of 80,019 output tokens and $5.66
      And its session transcript is still on disk, holding 23,960 output tokens counted once per message
      When the run's spend is settled from its transcript again
      Then the ingest reports the run as already settled
      And the record still carries 80,019 output tokens and $5.66

    @executable
    Scenario: A read returns the stamped numbers without recounting
      Given a settled run whose record carries spend of 80,019 output tokens and $5.66
      When the item's runs are read
      Then the run's spend is 80,019 output tokens and $5.66, exactly as stamped
