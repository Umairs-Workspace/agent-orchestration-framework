@executable @cli @work @work-stream
Feature: A blocked session's question parks its item too

  WHY. The operator chose that, in an autonomous loop, a session that is completely blocked and asks
  sets its item aside while the loop keeps driving the others, as a `@uat` does (213/06 Q1). The
  sequential shell reaches that the way a `refine_first` lane already does: the same `awaitAnswer`,
  with an immediate wait, so the ask is posted at once and the halt is still spelled only in
  `parkedHalt` (ADR-006 §5).

  Rule: R3 · A blocked session's question parks its item too

    Scenario: E7 · the question is posted, the item waits, the rest is driven
      Given `aof work loop 7 --autonomous` under concurrency "sequential"
      And 7/2's build prints the NEEDS_INPUT sentinel asking for a credential it lacks
      When the loop handles the ask
      Then the question is posted to the operator at once, as today
      And 7/2's run stays running with its open ask
      And 7/2 is set aside and 7/3 is driven

    Scenario: E8 · without the flag the shell waits in place
      Given `aof work loop 7` under concurrency "sequential"
      And 7/2's build prints the NEEDS_INPUT sentinel
      When the loop handles the ask
      Then it waits for the answer in place, as today, and drives nothing else meanwhile

    Scenario: an answer that comes before the walk ends is still taken
      Given an autonomous loop that parked 7/2's question and is driving 7/3
      When the operator answers 7/2's question
      Then the answer is kept on 7/2's ask for the next re-entry
      And the walk is not interrupted

    Scenario: FF-13104 and FF-13105 keep every assertion and gain the autonomous case
      When the `acd-loop-ask-waits-in-place` control runs
      Then every case it held before 213 still passes unchanged
      And a new case shows an autonomous sequential loop parking an ask at once and driving the next story
      And `session-needs-input` still reaches `haltDecision` only inside `ask.mjs`'s `parkedHalt`
      And the sites that call `awaitAnswer(` are the same as before 213
