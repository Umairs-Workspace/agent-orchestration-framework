@manual @cli @work @work-stream
Feature: A real loop on a repository never opened in claude stops by name without the opt-in, and runs with it

  WHY. Every scenario in tasks 00–03 drives a recorded or scripted claude. The failure this story
  exists for came from a real claude (2.1.312 on 2026-11-10) keying trust by the canonical root,
  and only a real claude proves the pre-write lands where it reads. The developer runs this on this
  MacBook with the installed claude, against an ISOLATED claude config (a copy of `~/.claude.json`,
  named through `CLAUDE_CONFIG_DIR` and `AOF_TEST_CLAUDE_HOME` together), so no temporary folder
  reaches the operator's real `~/.claude.json`.

  Amended at aof:verify (2026-11-30). On macOS the sign-in lives in the login keychain under a key
  derived from the config directory, so an isolated config is NOT signed in and is never handed the
  operator's credentials: E4 proves the directive is typed past the prompts, not that the session
  completes. The loop flag is `--cap` (there is no `--max-attempts` on `aof work loop`). claude 2.1.332
  moves the MCP decisions from `~/.claude.json` into `<root>/.claude/settings.local.json` on its first
  start, so E4 reads the decisions back from either place.

  Rule: R1 · Without the opt-in, a lane that meets claude's trust or MCP prompt stops at once, by name, and says what to set

    Scenario: E1 · a never-opened fixture repository halts on attempt 1 with the remedy
      Given a fixture repository with one refined story, a ".claude/settings.json" that pre-approves one tool permission, and a ".mcp.json" declaring two stdio servers
      And the isolated claude config has never seen the fixture's folder
      When "aof work loop <story> --cap 3" runs with no "work.loop.autoApprove"
      Then the lane settles "failed (blocked_screen: trust)" on attempt 1, within 15 seconds of the spawn
      And the halt line names the fixture's folder, "aof work auto-approve --trust" and ".aof/aof.config.local.json"
      And VERIFICATION.md records the claude version, the loop's halt line and the degrade entry's screen

  Rule: R2 · With the opt-in, aof records trust for the repository's main checkout before a lane spawns

    Scenario: E4 · the same repository runs once the opt-in names both servers
      Given "aof work auto-approve --trust --enable <server-a> --decline <server-b>" has run in the fixture
      When "aof work loop <story> --cap 3" starts the story again
      Then the lane's claude reaches its input box with no dialog and the directive is typed
      And the isolated claude config holds the fixture's main checkout as trusted, and "<server-a>" enabled and "<server-b>" disabled under it or in the fixture's ".claude/settings.local.json"
      And VERIFICATION.md records the run id and the config entry as read back
