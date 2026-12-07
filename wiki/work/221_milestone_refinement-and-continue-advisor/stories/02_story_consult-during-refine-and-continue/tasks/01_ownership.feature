@executable @cli @assets @work-stream
Feature: Check advice against the project record and retain operator authority

  Rule: R2 · Check advice against the project record and retain operator authority

    Scenario: E4 · Use an operator attachment
      Given a Claude operator attached a native advisor with /advisor and the project has no advisor block
      When an autonomous continue decision qualifies
      Then the parent uses that native tool once and AOF leaves the operator's setting alone

    Scenario: E5 · Prefer the session tool
      Given the session exposes its native tool and the project configures a one-shot fallback
      When the parent reaches a consult point
      Then it uses the native tool once and never starts the one-shot

    Scenario: E6 · Reject unsupported advice
      Given the advisor proposes weakening a locked criterion despite contrary evidence
      When the parent verifies the criterion in the contract
      Then it records the conflict and follows the existing amendment or operator path

    Scenario: E7 · Continue when advice is unavailable
      Given the native tool is absent and the verb reports a native route
      When the parent reaches a consult point
      Then it proceeds from primary evidence and records the decision without launching another advisor

    Scenario Outline: Route and record the outcome
      Given at a material decision the parent encounters <case>
      When it follows the procedure
      Then the record shows <action>

      Examples:
        | case | action |
        | no native tool and configured one-shot | one consultation and the checked source |
        | one-shot times out | ordinary decision after one attempt |
        | both routes absent | ordinary decision with available evidence |
        | conflicting sources require a product choice | the exact open question |
        | advisor offers UAT approval or credentials | existing human or permission gate |
        | advisor recommends an irreversible action | required operator authorization |
