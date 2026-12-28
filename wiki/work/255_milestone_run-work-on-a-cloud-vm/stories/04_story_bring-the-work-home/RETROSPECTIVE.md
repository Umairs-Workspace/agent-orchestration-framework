---
doc: retrospective
created: 2026-12-28
updated: 2026-12-28
---
# 255/04 · Retrospective

## R1 · Ask the holder before destroying the only copy

**Kind:** mistake · **Area:** code · **Stage:** build · **Owner:** developer · **Raised by:** verify

**What happened:** `collect` destroyed VMs that still held work, in several ways. Each time it had trusted something about the VM: a log, a state name, a lease or one unanswered question.

**Why:** The rule was "destroy after the last push is confirmed", and many things could look like that confirmation.

**Lesson:** Destroy only when the machine itself names what it holds and all of it has arrived. Treat no answer as "keep".

**Refs:** m255/F-01, m255/F-02, m255/F-12, m255/F-19, m255/F-22.

## R2 · Advice to a person can lose work too

**Kind:** mistake · **Area:** code · **Stage:** build · **Owner:** developer · **Raised by:** verify

**What happened:** The code kept the VM, and its message told the operator to destroy it when running the command again would have saved the work.

**Why:** One message covered every reason, written for the worst one.

**Lesson:** Review what a message tells a person to do as if the program did it, and put the step that loses nothing first.

**Refs:** m255/F-30, m255/F-34.

## R3 · Have someone else plant the violations

**Kind:** mistake · **Area:** process (testing) · **Stage:** build · **Owner:** architect · **Raised by:** verify

**What happened:** The control for destroying a VM failed on every violation its author had planted, and passed with six of the reviewer's seven.

**Why:** The author planted the mistakes the control was written for.

**Lesson:** Before trusting a control that guards against losing work, have an independent reviewer plant violations in it.

**Refs:** m255/F-28.
