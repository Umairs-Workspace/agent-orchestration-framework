@executable @bug @finding-F-12 @cli @work @board @adapter
Feature: An update whose outcome was lost is written again, or stops the item for resync

  WHY. 219/03 E7 on VoiceVox (2026-12-07): a status write that never reached Linear left the item
  at the revision AOF last acknowledged. Every retry answered work-board-values-unverified and
  "retry the same status change", and resync answered "no recorded board conflict" (F-12). Only
  a lost create was ever written again (F-02). So one timed-out write left the item stuck, with
  no verb to clear it.

  Rule: R3 · Writes use the board key as the Linear ID, and every tracked change advances the revision
    Scenario: An update that never reached Linear is written again on retry
      Given story 17/02 published and in progress
      And its status write to In Review never reaches Linear
      When the same status change is retried
      Then the retry writes it, and 17/02 is In Review on the board

    Scenario: A teammate's change after an update that never landed stops the item for resync
      Given story 17/02's status write to In Review never reached Linear
      And a teammate then retitles 17/02 on Linear
      When the same status change is retried
      Then it stops with work-board-conflict and the teammate's title stands
      And after "aof work board resync 17/02" the status change writes In Review
