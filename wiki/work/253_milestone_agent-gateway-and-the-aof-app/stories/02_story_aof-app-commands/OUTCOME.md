# 253/02 · The app has its own commands — Outcome

## Delivered

### The desktop app is managed with `aof app`
`aof app install`, `aof app run` and `aof app stop` manage the app. `aof mesh desktop install|run|stop` run nothing, exit 1 and name the new command. With no build named, `install` keeps the app already in place.
