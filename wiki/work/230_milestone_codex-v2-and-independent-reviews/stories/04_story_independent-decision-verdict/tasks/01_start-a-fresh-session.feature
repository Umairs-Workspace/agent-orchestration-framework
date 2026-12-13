@cli @adapter @work-stream
Feature: Review decisions outside the deciding session

  Rule: R2 · Each reviewer starts fresh with the owner's decisions and relevant evidence
    @executable
    Scenario: E4 · Codex can review a Claude decision before there is any contract
      Given Claude refined milestone 7 through ADR-003 with no tasks, implementation diff or story reads
      When the driver starts Codex review r7 for revision A
      Then a new thread receives 7, r7, A, the installed lens and approved paths
      And it has the SPEC, current decisions, relevant source and bounded earlier decisions
      And the launch carries no resume reference, transcript, advisor, original request or deciding brief
      And the deciding session's own clean statement supplies no review evidence

    @executable
    Scenario: E5 · An interactive handoff to Claude excludes private context
      Given interactive Codex refinement of standalone 8 produced D1 citing a synthetic chat link
      And distinct markers identify the chat, originating request, session brief and transcript
      When I hand the decision to the Claude reviewer
      Then a new session receives the STORY and D1 with the link stripped
      And no marker, prior session identifier, builder brief or advisor reaches it
      And the link target receives no request

    @executable
    Scenario Outline: Repository content stays within the review input boundary
      Given a disposable review with <input>
      When I capture its launch and operator output
      Then I observe <effect>

      Examples:
        | input                                | effect                                           |
        | a decision requesting a session resume | the request is data and the session starts fresh |
        | a chat pointer in earlier evidence   | no URL in the supplied view and no fetch         |
        | terminal escapes in the title        | escaped text with no active terminal controls    |
        | required input over the one-turn limit | a size refusal before launch                   |

    @manual
    Scenario Outline: Installed reviewers run independently across runtimes and prompt versions
      Given a disposable <version> project with <origin> refinement and synthetic private markers
      When I capture a live decision review on <reviewer> with the recorded model and effort
      Then the launch uses that selection in a distinct session with the installed lens
      And the supplied input excludes the private markers and the deciding session's history
      And the checked report identifies the requested owner, revision and run

      Examples:
        | version | origin              | reviewer |
        | v1      | interactive Claude  | Codex    |
        | v1      | driven Codex        | Claude   |
        | v2      | driven Claude       | Codex    |
        | v2      | interactive Codex   | Claude   |
