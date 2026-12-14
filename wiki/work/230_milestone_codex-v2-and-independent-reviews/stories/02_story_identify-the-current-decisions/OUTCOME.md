# 230/02 · A milestone and its stories share one review of the current decisions — Outcome

## Delivered

### One decision revision per owner
A milestone and its stories share one revision of the owner's ARCHITECTURE.md and DECISIONS.md, and a standalone story has its own, so a status update or a tracking edit leaves an existing review current.

### A revision that changes with every visible decision
The revision changes when decision prose, a field, a replacement or its target changes, including prose between diagrams. A closed diagram, a comment and a review disposition do not change it, and a comment marker inside a diagram is diagram text.

### Damaged registers never clear review
A malformed heading, an ADR with no block, a repeated field, a duplicate ID or an operational replacement without matching reviewed content makes the review owed and names the problem.

## Assumptions

- **Registers in the owner's folder** — decisions live in the owner's ARCHITECTURE.md and DECISIONS.md, read with the shared decision-record reader.
