---
doc: retrospective
created: 2026-12-28
updated: 2026-12-28
---
# 255/01 · Retrospective

## R1 · Let both sides know before remote work starts

**Kind:** mistake · **Area:** code · **Stage:** build · **Owner:** developer · **Raised by:** verify

**What happened:** The connection could break just as the VM started the item. This machine then recorded a failed set-up, and the clean-up destroyed a VM that was at work.

**Why:** The VM started the work first and reported it afterwards, so a lost answer read as "nothing started".

**Lesson:** Have the remote side wait for a go from the side that will record it, and make giving up and going the same exclusive step.

**Refs:** m255/F-18, m255/F-35.
