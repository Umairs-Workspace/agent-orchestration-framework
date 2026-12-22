@cli @assets @distribution
Feature: One command completes a work item in the session it runs in
  In order to finish an item in one conversation the operator can watch
  `/aof:start` must coordinate the phases itself, and `/aof:generate-goal` must print the goal that runs it

  Rule: R1 · `/aof:start` coordinates in session

    @executable
    Scenario Outline: E1 · the installed command coordinates the phases and launches no loop
      Given a project on prompt version <version>
      When aof renders the bundle for Claude Code, Codex and OpenCode
      Then each runtime has a start command that forbids launching a loop, approving, signing off and pushing
      And every phase it sends the session to is installed beside it

      Examples:
        | version |
        | 1       |
        | 2       |

    @manual
    Scenario: E2 · a milestone goes from not started to accepted in one session
      Given a spec milestone whose results are a named test and an agent check
      When the operator runs `/aof:start <ref>`
      Then the milestone is done, built and reviewed by subagents, and no loop run is recorded on it

  Rule: R2 · `/aof:generate-goal` prints the goal

    @executable
    Scenario: E3 · the installed command holds one goal line that runs start and names its end
      When aof renders the bundle for Claude Code, Codex and OpenCode
      Then the command holds the whole goal on one line, and tells the session to start no work and write no file

    @manual
    Scenario: E4 · the printed line sets the goal and completes the item
      Given an open work item
      When the operator pastes the line `/aof:generate-goal <ref>` prints into a new session
      Then the session sets the goal, runs `/aof:start <ref>`, and the item is accepted

    @manual
    Scenario: E5 · a finished item gets no goal line
      Given a work item that is already done
      When the operator runs `/aof:generate-goal <ref>`
      Then it says the item is done and prints no goal
