@cli @work @scaffold
Feature: Choose a creation default without migrating projects

  Rule: R1 · New projects opt into spec while existing projects retain their behaviour
    @executable
    Scenario: E1 · A new library project starts on spec
      Given the library has no AOF configuration
      When I initialise work and add the export milestone
      Then work.delivery is "spec"
      And the new SPEC records delivery "spec"

    @executable
    Scenario: E2 · Reinitialising an older shop preserves its missing setting
      Given the shop has an existing configuration without work.delivery
      When I initialise work again and add a milestone
      Then the configuration still omits work.delivery
      And the new SPEC records "acceptance-criteria"

    @executable
    Scenario: E3 · An update preserves the operator's method
      Given the shop selected "acceptance-criteria" and has accepted work
      When I update the installed workflows
      Then the shop keeps its selection
      And the accepted records have not changed
