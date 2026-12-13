# 06 · aof:continue is aof:build — build plan

## Mechanism

There are three layers, built in this order.

1. **The translation table first.** It is a pure module in `@aof/contracts`, holding the values that
   run records and assignments were written with and their current names. Every reader of a
   recorded phase goes through it: the declaration's recovery, the resume, the execution record,
   observe, run-status, presence and the episodic index. The three display maps that already turn
   `continue` into "build" collapse into it. Land this and its arch-test before renaming anything,
   so that every later step reads old records correctly from the start.
2. **The closed sets and the keys.** Rename the member in each phase set, then the config keys in
   the schema, the resolvers and the local overlay. Then the flags' phase parser, the drive's
   phases, the assignment phases and the CLI door. Each set is one edit, and the compiler-free way
   to find the rest is the arch-test plus the suites going red. The `config-key-renamed` refusal sits
   where the session launch is resolved, so the loop, start and the drive all meet it.
3. **The assets.** `git mv` the command and the guide in v1 and v2, the Codex workflow sections,
   the bundle entries and the manifest. Then re-render this repository with `aof work update`, and
   let the golden lane name the remaining differences.

`aof work update` gains a renamed-key table beside `migrateMemoryConfig`, with the same dry-run and
apply shape. 07 adds its one key to the same table.

## Verification step

On a scratch clone of a consumer repository set up by the previous aof, with
`work.agents.session.effort.continue` set:
- `aof work loop <ref>` must refuse as `config-key-renamed`;
- `aof work update` must rewrite the key and replace the command;
- the loop must then start.

In this repository, `aof work controls record 228` must still credit its runs to
`loop:build-to-green`. If it credits them to the cascade, a reader bypassed the table.

## Out of scope

- `aof:autonomous`, `loop:autonomous-cascade` and `work.autonomous.*`: 07.
- Editing run records, delivered features or archived documents: ADR-007 §5.
- The `--autonomous` flag and `AOF_LOOP_CODE_REVIEW`: they keep their names.

## Known traps

- About 40 `"continue"` literal comparisons sit in `src`, mostly in work-loop. A JavaScript
  `continue` statement is not one of them. Search for the quoted string.
- `git mv` the asset files rather than deleting and re-adding them. The citation resolver reads
  git's rename records (228/05's trap).
- `.claude/settings.json` frozen-set rules follow the frozen set. Change its source, not only the
  rendered copy.
