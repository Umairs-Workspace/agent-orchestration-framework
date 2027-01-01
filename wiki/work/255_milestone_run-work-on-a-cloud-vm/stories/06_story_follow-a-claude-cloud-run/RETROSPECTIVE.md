---
doc: retrospective
created: 2027-01-01
updated: 2027-01-01
promotionFrom: 1
---
# 255/06 · Retrospective

## R1 · Try an item's own checks before giving it away

**Kind:** mistake · **Area:** process (agent instructions) · **Stage:** verify · **Owner:** the session that verifies · **Raised by:** verify · **Promoted to:** none

**What happened:** The chore written for the real run asked for the whole work stream to be valid and for no other file to change. The stream was not valid before it, so the session stopped with a question, and the run had to be repeated.

**Why:** Only `aof work validate 07` was run before the chore was committed, and not the command its last box named.

**Lesson:** Before an item goes to a session that nobody answers, run each check it names on the commit that is sent, and make each one about the item itself.

**Refs:** VERIFICATION.md of 255, the second run of 06.

## R2 · That it worked last time does not clear a warning

**Kind:** mistake · **Area:** process (verification) · **Stage:** verify · **Owner:** the session that verifies · **Raised by:** verify · **Promoted to:** none

**What happened:** The check noted that no environment was set. The first real run of 05 had coped with that, so the next was started all the same, and had no `aof` on its machine.

**Why:** The earlier run had coped only because the operator gave it access to another repository when it asked.

**Lesson:** When an earlier run got past a known warning, find out how before relying on it again.

**Refs:** m255/F-38, m255/F-40.

## R3 · Close a hole for every text that can come through it

**Kind:** near-miss · **Area:** security · **Stage:** build · **Owner:** developer · **Raised by:** review · **Promoted to:** none

**What happened:** Three security reviews in a row were needed for one pull request text. The first found the session's question in the operator's name, the second a file's name and a VM's reason, and the third a reason that is not text.

**Why:** Each fix was for the text that had been reported, and not for all that came from the same source.

**Lesson:** When untrusted text reaches a place where it counts as the operator's, list everything in that place that the source can choose, and treat it all in one function.

**Refs:** m255/F-39, review runs 20261229T144507290Z-0002, 20261229T144944555Z-0004 and 20261229T150305667Z-0006.
