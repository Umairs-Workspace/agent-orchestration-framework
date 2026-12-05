@cli @work @board
Feature: Board templates ship with AOF and are chosen by name
  Rule: R1 · Board templates ship with AOF and are chosen by name
    @executable
    Scenario: E1 · With no name, init lists the shipped templates
      When "aof work board init" runs with no template name
      Then it lists linear and azure-devops with each template's one-line description
      And nothing is written to the project or the credentials directory

    @executable
    Scenario: E2 · An unknown template is refused
      When "aof work board init jira" runs
      Then it fails with board-template-unknown naming linear and azure-devops
      And nothing is written

    @executable
    Scenario: E3 · A team's own template is installed from a path
      Given a folder ./our-board holding a template.yaml and a board.yaml
      When "aof work board init ./our-board" runs
      Then the folder's files are installed as the project's board

    @executable
    Scenario: Every shipped template loads with the shared definition loader
      When each template under @aof/work's assets/boards/ is loaded
      Then its definition validates and each declared operation and capability names an adapter export
      And the golden lanes read the Linear and Azure definitions from the template folder, not a fixture copy

    @executable
    Scenario: The Linear template uses product terms for work types
      When the Linear template's definition is read
      Then its label group is "Work type" and milestone, story, task, chore, spike, uat and prototype map to Epic, Story, Task, Chore, Research, Acceptance and Prototype
      And every state, project status and label it needs carries a description

    @executable
    Scenario: The provider boundary covers the template folder and the init verb
      When the provider-boundary arch test scans shared code
      Then Linear and Azure detail is accepted under packages/work/assets/boards/ and refused anywhere else
      And the board-init verb module names no provider
