---
type: story
number: 07
slug: set-up-a-repository-for-claudes-cloud
title: "Set up a repository for Claude's cloud once"
parent: 255
status: not-started
owner: product-owner
created: 2026-12-28
updated: 2027-01-01
schema: 1
aofVersion: 0.1.0
depends: []
reads: [wiki/work/255_milestone_run-work-on-a-cloud-vm/ARCHITECTURE.md#adr-009]
files: []
---
# 255/07 · Set up a repository for Claude's cloud once

## User story

As an operator, I want aof to write and check a repository's cloud setup, so that I create its environment once and never paste a script again.

## Tasks

To be written at `aof:refine 255/07`.

## Notes

- **aof writes** `scripts/claude-cloud-setup.sh` from what the project declares: its Node version, `work.worktree.prepare`, its
  memory and diagram engines, and other repositories it reads. The two scripts written by hand are the examples:
  software-factory (34 s on the real machine) and voice-vox-core.
- **The environment box holds one short line** that runs the repository's own script. A changed script may take up to about two days to
  be used, because the machine is cached.
- **aof prints what to enter** on the website: the name, the sites to allow, and the repositories to add. Anthropic documents no
  way to create or edit an environment except the website.
- **The script is tried in a container** before it is used, as both were by hand. That found a wrong default Node, a missing `uv`
  and a stray file in the checkout.
- What was learnt: a setup script always exits 0, and is cached only when it ends within about five minutes. Docker is installed but must be
  started in the session. .NET is not there. The user is root.
- **The project names its environment in aof's config** (agreed by the operator, 2027-01-01). aof already copies `settings.claude` of `.aof/aof.config.json` into `.claude/settings.json`, so
  `settings.claude.remote.defaultEnvironmentId` works today, and nothing tells anyone. Setup asks for the environment's ID and saves it there. The cloud README names that key in place of editing `.claude/settings.json`,
  which aof generates. `/remote-env` sets the operator's own default, which then counts for every project.
- **`aof cloud claude check` and `run` refuse a project that names no environment**, and say how to set one (agreed by the operator, 2027-01-01). Today it is a note, and the run starts with the operator's default or with one that
  Claude picks. That put a real run on a machine without `aof` (m255/F-40). A project that already uses Claude's cloud has to set its ID once, so the refusal has to give the exact lines.
