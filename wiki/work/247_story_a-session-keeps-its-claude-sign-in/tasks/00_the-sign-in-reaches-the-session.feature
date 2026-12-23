@work
Feature: A session AOF starts keeps the Claude sign-in it was given
  In order that unattended work can run on a machine with no browser sign-in
  every session AOF starts must receive the sign-in from its environment, and still none of a parent session's identity

  Rule: R1 · The sign-in and the provider choice reach the session

    @executable
    Scenario Outline: E1 · <variable> reaches every kind of session AOF starts
      Given <variable> is set in the environment AOF runs in
      When AOF starts a driven session, an unattended run, a board conversation and a one-question model call
      Then each of the four receives <variable> with its value unchanged

      Examples:
        | variable                |
        | CLAUDE_CODE_OAUTH_TOKEN |
        | CLAUDE_CODE_USE_BEDROCK |
        | CLAUDE_CODE_USE_VERTEX  |
        | CLAUDE_CODE_USE_FOUNDRY |

  Rule: R2 · A parent session's identity never does

    @executable
    Scenario: E2 · everything else a parent Claude Code session exports is still removed
      Given the environment also holds a parent session's id, child marker, messaging socket, messaging token, editor port and effort level
      When AOF starts a session
      Then none of them reaches it

    @executable
    Scenario: E3 · a name that only resembles a sign-in variable is still removed
      Given the environment holds CLAUDE_CODE_OAUTH_TOKEN_FILE_DESCRIPTOR and a CLAUDE_CODE_ variable AOF has never heard of
      When AOF starts a session
      Then neither reaches it
