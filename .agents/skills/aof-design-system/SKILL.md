---
name: "aof-design-system"
description: "Run Claude Code interactively from Codex to extract the project's design system or draw a milestone's mocks."
---

<!-- aof-generated: true; aof-runtime: codex -->

Arguments: extract [<exported-mocks-dir>…] | mocks <milestone>

# Design system

Run the requested design-system subcommand by launching the project's Claude Code command yourself. The operator stays in this Codex conversation.

1. Select the requested subcommand:
   - `extract [<exported-mocks-dir>…]` works with zero or more directories, including on a project without a configured design system. Preserve the supplied directory arguments and their quoting. Proceed directly to step 2.
   - `mocks <milestone>` takes exactly one numeric milestone number. Stop on a driven invocation (`AOF_RUN_ID` set). Check that `work.ui.designSystem.enabled` is true. If it is off, point to `$aof-design-system extract`. Run `aof design-system mocks target --item <milestone> --json` and report any refusal before launching Claude. For a capture retry with an approved import and missing frames, run `aof design-system mocks capture --item <milestone> --json` locally and return its result.
   - For an unknown or missing subcommand, show the usage above.
2. Check that the project has `.claude/commands/aof/design-system.md` and that the Claude CLI is installed. If the command file is missing, explain that the project needs the AOF Claude Code command installed alongside the Codex skill.
3. Launch **interactive** Claude Code in the project root. Pass the requested slash command and its arguments as one literal initial prompt. Examples:

   ```sh
   claude "/aof:design-system mocks 12"
   claude "/aof:design-system extract"
   claude '/aof:design-system extract "Brand Mocks" mobile'
   ```

   Run only the requested invocation. Use the terminal execution tool with `tty: true` and a short initial wait. Keep its session handle. When using a shell, quote the entire prompt as literal data for that shell, including any quotes inside directory names. Do not evaluate directory arguments as shell expressions, invoke this Codex skill recursively or use print mode.
4. Poll that terminal while Claude works. Bring screen choices, drawing questions, workspace trust and approval prompts back to the operator. Wait for their answer and send it through terminal input to the **same session**, using the displayed menu controls for a choice. A request to draw starts the session; approval to import comes from the operator's answer at review. On Revise, continue the session through the new review. On Later, report the draft link. On Approve, wait for Claude's import and capture result, then report the page, version and files or the exact failed step.
5. For extract, relay Claude's inventory and system-selection questions through the same session. Report the resulting system link and configuration outcome, or the step where extraction stopped. When the command finishes and Claude returns to its idle prompt, exit that child session. If launch fails or the terminal disconnects, report the failed operation and its recovery action. Keep the session ID, page, board and readable version when available. On retry, reconnect with `claude --resume <session-id>` in the project root when possible. Otherwise use the stored canvas and existing milestone boards. Resume at review for a published draft and require approval before import. A terminal without interactive input cannot run this workflow.
