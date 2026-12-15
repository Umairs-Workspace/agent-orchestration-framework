# 238 · Outcome

## Delivered

### --force overwrites managed files
`aof work update --force` and `aof work init --force` overwrite every AOF-managed file whatever its state, delete retired generated files even when edited, and remove the retired `.aof/loops/` folder; without `--force` the refusals and drift warnings stand, and co-authored merges and out-of-root targets refuse either way.
