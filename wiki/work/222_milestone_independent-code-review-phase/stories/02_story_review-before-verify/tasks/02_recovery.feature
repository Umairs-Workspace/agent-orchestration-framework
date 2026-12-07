@cli @work @work-stream
Feature: Recover the precise review or fix still owed

  Rule: R3 · Recover the precise review or fix still owed

    @executable
    Scenario: E8 · Recover a pending first review
      Given the loop stopped after recording a green build and before starting its reviewer
      When the operator resumes the same loop
      Then it starts the outstanding review once with the pinned model and does not rebuild

    @executable
    Scenario: E9 · Recover an admitted fix
      Given the loop recorded the reviewer verdict, prior count and admitted fix but stopped before the maker ran
      When the operator resumes twice
      Then only one maker fix is admitted for that verdict and its original round and prior Blocker count are retained

    @executable
    Scenario: E10 · Recover a clean verdict
      Given a clean matching verdict is durable but the process stopped before the status write
      When the operator resumes the loop
      Then it completes the in-review handoff once without a new build or paid review

    @executable
    Scenario Outline: Reconcile interrupted work
      Given the recorded state is <state>
      When the loop resumes
      Then it <action>

      Examples:
        | state | action |
        | reviewer still active | reconciles the same run before starting another |
        | failed reviewer without a verdict | uses the existing retry or halt policy without promotion |
        | a new fix changed the reviewed tree | requires a fresh delta pass |
        | the same story in a different loop lineage | does not charge an unrelated round |
