# 254 · Outcome

## Delivered

### Starting an item runs each phase's own command
`/aof:start` runs `aof:refine`, `aof:build` and `aof:verify` in the session, and leaves acceptance to `aof:verify`.

### Asking for a verify is the approval before verify
`/aof:verify` records the operator's request as the approval before verify once every other check passes. `aof work approve` refuses a session that a loop started.

### An approval outlives the loop that asked for it
`aof work approve` settles an approval left by a stopped loop on that loop's own run, and `aof work questions` lists it with the command that settles it. An approval a loop is still asking goes through its question, and one asked on another node is refused with that node's name.
