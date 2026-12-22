@cli @work @planning
Feature: A story with no plan owes the story steps its milestone's plan requires
  In order that a milestone's required security review is enforced however its stories were built
  a story with no plan of its own must run, and be accepted against, its milestone's story steps, and
  every refusal must name the verb that records the step

  Rule: R1 · Acceptance

    @executable
    Scenario: E1 · a planless story owes its milestone's security review, and a hand review clears it
      Given milestone 22's plan requires security-review and story 22/05 has no plan
      When the operator runs `aof work status 22/05 done`
      Then it is refused `plan-step-missing`, naming `aof work drive review 22/05 --lens security` and no loop
      When a clean security review of 22/05 is recorded
      Then `aof work status 22/05 done` moves it to done, citing that review

    @executable
    Scenario: A story's own plan is kept, and a milestone's item steps are not handed down
      Given milestone 22's plan requires security-review and an approval, and story 22/05 has its own plan requiring neither
      Then `aof work status 22/05 done` moves it to done

    @manual
    Scenario: Each refusal names the verb that records its step
      Given a plan requiring a security review, a benchmark and an approval with no records
      Then the refusals name `aof work drive review <story> --lens security`, `aof work benchmark <ref>` and `aof work approve <ref>`

  Rule: R2 · The loop

    @executable
    Scenario: A planless story runs the security review its milestone's plan requires
      Given milestone 03's plan requires security-review and story 03/01 has no plan
      When the loop builds 03/01
      Then the build is security-reviewed with the security lens
