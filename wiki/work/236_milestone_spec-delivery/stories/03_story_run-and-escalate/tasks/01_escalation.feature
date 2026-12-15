@cli @work @work-stream
Feature: Preserve obligations when a spec grows

  Rule: R2 · Escalation preserves identity and owed checks
    @executable
    Scenario: E4 · A confirmed requirement interrupts the direct build
      Given 12 depends on 11 and has edits, feedback, D1 and an outstanding human approval
      When a confirmed project requirement mandates scenario evidence during autonomous build
      Then the affected work pauses with its checkpoint in STATE and the reason for escalation in DECISIONS
      And status and the resume preview show the change to acceptance-criteria and its reason
      When I resume 12 after interruption during reassessment
      Then 12 proceeds to refinement with the same dependency, edits, feedback and D1
      And the plan still owes approval and the old spec pass cannot accept new scenarios
      And repeating resume cannot create a duplicate escalation or change milestone 13

    @executable
    Scenario: E5 · A mandatory review can coexist with spec
      Given 12 needs independent review and no rule requires scenarios
      When the plan is reassessed
      Then it still names spec and requires that review before acceptance

    @executable
    Scenario: E6 · An edited method cannot cancel outstanding work
      Given an active ACD milestone with an outstanding approval
      When its method is edited to spec outside the recorded transition
      Then resume and direct acceptance refuse the inconsistent plan
      And the approval remains outstanding

    @executable
    Scenario Outline: Scope evidence determines the next action
      Given a spec request with <evidence>
      When the method is assessed
      Then the operator sees <action> and the supporting reason

      Examples:
        | evidence                                         | action                                      |
        | a confirmed scenario obligation at intake         | acceptance-criteria before the first build  |
        | a mandatory standalone compliance record          | escalation retaining that record and owner  |
        | a policy requiring a separate security assessment document | escalation retaining that record and owner |
        | an unresolved material classification question   | a hold for clarification                    |
        | an incidental mention of a security review       | no automatic escalation on that word alone  |

    @executable
    Scenario Outline: Changing the method respects the existing commitment
      Given an acceptance-criteria milestone <state>
      When the operator explicitly requests spec delivery
      Then the recorded method is <method> and the operator sees <result>

      Examples:
        | state                                       | method              | result                            |
        | before work starts and policy allows either | spec                | the new method before dispatch    |
        | before work starts with mandatory scenarios | acceptance-criteria | the overriding requirement        |
        | already accepted                            | acceptance-criteria | a refusal with unchanged history  |
