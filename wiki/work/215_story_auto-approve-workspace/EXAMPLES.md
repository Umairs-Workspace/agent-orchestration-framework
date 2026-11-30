# 215 · A workspace can opt in to auto-approving claude's repository prompts — example map

## R1 · Without the opt-in, a lane that meets claude's trust or MCP prompt stops at once, by name, and says what to set

- E1 · Loop 14 on voice-vox-company-portal, no opt-in. Lane 14/04's claude shows "Quick safety check" (the variant listing 5 pre-approved tool permissions). The run settles `failed (blocked_screen: trust)` on attempt 1 of 3, the loop halts `run-not-retryable` within seconds of the dialog drawing, and the halt line names the opt-in key, the file it goes in and the alternative of answering the prompts once in `claude` at the main checkout [stated Q2]
- E2 · Same loop, root already trusted, no opt-in. The lane shows "2 new MCP servers found in this project" (portal-api, aspire). It halts on attempt 1 as `blocked_screen: mcp-approval`, and the halt line names both servers and the key [proposed]
- E3 · No opt-in, and the operator has already run `claude` once in the main checkout and answered both prompts. Every lane reaches claude's input box and runs; aof records no trust for the main checkout [proposed]

## R2 · With the opt-in, aof records trust for the repository's main checkout before a lane spawns

- E4 · Opt-in on. Lane worktree `<portal>/.aof/mesh/dispatch-worktrees/dispatch-14-04`; aof records `hasTrustDialogAccepted` under the canonical root `<portal>` (followed through the worktree's `commondir`), and the lane reaches claude's input box with no dialog [proposed]
- E5 · Opt-in on, and `~/.claude.json` already trusts `<portal>`: the file is not rewritten [proposed]
- E6 · Opt-in on, but `~/.claude.json` is unreadable. A degrade is reported, the lane meets the trust dialog and stops by name as in E1, never after three 60-second timeouts [proposed]

## R3 · With the opt-in, aof records only the MCP decisions the operator wrote down

- E7 · The opt-in enables `aspire` and declines `portal-api`; the project's `.mcp.json` holds both. aof records aspire enabled and portal-api declined under `<portal>`, and the lane reaches the input box [proposed]
- E8 · The opt-in enables `aspire` only; `.mcp.json` also holds `portal-api`, which nobody has decided. The lane halts on attempt 1, and the halt line names portal-api as undecided and the key's `enable` / `decline` lists [stated Q3]
- E9 · The project has no `.mcp.json`: aof records trust only, and no MCP field [proposed]
- E10 · The operator's own session already declined `portal-api` for `<portal>`, and the opt-in names only `aspire`: aof leaves that decision as it is, and the lane runs [proposed]

## R4 · The opt-in is a decision about this machine, and a repository cannot make it for you

- E11 · A teammate clones the portal and runs `aof work loop 14` with no opt-in of their own. Their lanes stop as in E1; nothing they did not write trusts the repository on their machine [stated Q1]
- E12 · The portal's committed `.aof/aof.config.json` carries `work.loop.autoApprove`. It is not honoured: lanes stop as in E1, and validation names the key as one that belongs in `.aof/aof.config.local.json` [stated Q1]

## Questions

- Q1 · business · answered · Where does the opt-in live — in the per-person, never-committed `.aof/aof.config.local.json`, or in the project's committed `.aof/aof.config.json`, where it applies to every teammate who runs a loop? Settles E11, E12. Answered: the per-person local file.
- Q2 · business · answered · Without the opt-in, does a lane stop on claude's trust prompt, or does aof keep answering "Yes, I trust this folder" itself as it has since milestone 138? On current claude that answer trusts the whole repository, including the operator's own sessions and the project's pre-approved permissions. Settles E1. Answered: stop the lane at once.
- Q3 · business · answered · With the opt-in, what happens to a project MCP server the operator neither enabled nor declined and has never decided — the lane stops naming it, or aof records it declined so the lane runs without it? Settles E8. Answered: the lane stops, naming the server.
- Q4 · technical · defaulted PLAN.md#mechanism · Does the per-worktree trust write stay for claude versions that key trust by worktree? Yes: it trusts only that one worktree, never the repository, so Q2's concern does not reach it. Only the canonical-root write and the MCP decisions are behind the opt-in.
- Q5 · technical · defaulted PLAN.md#mechanism · When the trust dialog appears despite the opt-in, does the door still walk the menu to "Yes, I trust this folder"? No: `trust` becomes a `fail` screen, so the pre-write is the only answer aof gives and a dialog that appears anyway stops by name. On 2026-11-10 the walk entered the dialog and then waited to the 60-second cap, three times per lane.
- Q6 · technical · defaulted PLAN.md#mechanism · The key's name and shape: `work.loop.autoApprove` = `{ "trust": true, "mcpServers": { "enable": [...], "decline": [...] } }`, declared in `packages/contracts/src/loop-bounds.mjs` like every `work.loop.*` key, and added to the local file's allow-list (`packages/contracts/src/local-config.mjs`) per Q1.
- Q7 · technical · defaulted PLAN.md#mechanism · The canonical root is the parent of `git rev-parse --path-format=absolute --git-common-dir` run in the lane's worktree, spelled through `claudeProjectKey`.
