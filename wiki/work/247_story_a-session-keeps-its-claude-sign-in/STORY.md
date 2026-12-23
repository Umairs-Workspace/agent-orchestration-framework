---
type: story
number: 247
slug: a-session-keeps-its-claude-sign-in
title: "A session AOF starts keeps the Claude sign-in it was given"
status: in-progress
owner: product-owner
created: 2026-12-22
updated: 2026-12-22
schema: 1
aofVersion: 0.1.0
reads: [packages/execution/src/session-model.mjs, packages/execution/src/session-driver.mjs, packages/execution/src/conversation-session.mjs, packages/execution/src/model-ask.mjs]
files: [packages/execution/src/session-model.mjs, packages/execution/test/session-model.suite.mjs, test/loop/warm-start-local-drive.test.mjs, test/loop/unattended-launch-envelope.test.mjs]
---
# 247 · A session AOF starts keeps the Claude sign-in it was given

## User story

As **the operator who runs AOF on a machine with no browser sign-in**,
I want **the Claude sign-in I put in the environment to reach every session AOF starts**,
so that **unattended work on a fresh machine can sign in, instead of every session dying as "not logged in".**

## Tasks

- [x] `tasks/00_the-sign-in-reaches-the-session.feature` — The sign-in and provider variables reach every session AOF starts; a parent session's identity still never does

## Notes

From spike 245 (Finding 1). AOF removes every `CLAUDE_CODE_*` variable before it starts a session, because
inheriting a parent session's identity makes the child write no transcript. That rule also removes
`CLAUDE_CODE_OAUTH_TOKEN` (what `claude setup-token` is for) and the switches that select Bedrock, Vertex
or Foundry. `ANTHROPIC_API_KEY` was never affected.

The kept names are a short, exact list. A new `CLAUDE_CODE_*` variable is still removed until it is added.
