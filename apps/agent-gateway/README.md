# Agent gateway service

A local gRPC service that starts and drives `claude` and `codex` for programs on the same machine. It
wraps `@aof/agent-gateway` (the drivers) and speaks the contract in `@aof/agent-gateway-client`. It
ships inside AOF for now and is kept separable, so it can move to its own repository later.

## Run it

The AOF desktop app runs it, beside the mesh web UI, on every machine. The app's window shows it as
**Agent gateway**, with a stop and start button. By hand:

```
aof mesh gateway            # is it running, where, and where this machine's sessions run
aof mesh gateway --serve    # run it in the foreground
aof mesh logs mesh-gateway  # its log
```

Ctrl-C or SIGTERM stops every session it started, then exits. The exit code is 1 if a session did not
confirm that it ended.

To keep the desktop app from starting it, set `"service": false` in the setting below and restart the
app.

## Endpoints

| Profile | Endpoint | Who can connect |
| --- | --- | --- |
| `macos` (Linux too) | `~/.agent-gateway/gateway.sock` | This user: the folder is `0700`, the socket `0600` |
| `windows` | `127.0.0.1:4190` | A caller that sends the token in `~/.agent-gateway/token`, new at every start |

It refuses to start if the folder is open to other users, if another gateway already answers, or if a
file that is not a socket is in the way. It never listens beyond this machine.

## Where AOF's own sessions run

The service running does not mean AOF uses it. AOF's sessions run inside AOF until this machine's
`~/.aof/aof.config.json` says otherwise:

| Setting | AOF's sessions run |
| --- | --- |
| nothing, or `{ "mode": "integrated" }` | in AOF, with its built-in runtimes |
| `{ "mode": "integrated", "module": "~/src/aof/apps/agent-gateway/src/index" }` | in AOF, with the runtimes that module provides |
| `{ "mode": "grpc" }` | in this service |

```json
{ "agentGateway": { "mode": "integrated" } }
```

AOF reads this when each session starts, so switching needs no restart. A module that is already
loaded stays loaded until AOF's daemons restart. The full set of keys, and what a module must export,
are in the [client's README](../../packages/agent-gateway-client/README.md).

AOF ignores the key in a project's config. That file arrives with a clone, and this setting decides
which code runs and who receives your prompts and environment.

If the service is not answering, or the module cannot be used, the session fails and says why. AOF
does not quietly run it another way.

## What goes through it

Supervised runs: the loop, mesh assignments and decision reviews. These still run inside AOF whatever
the setting says: board conversations, one-shot model questions, and the terminal a person opens.

A session belongs to its call. If the caller goes away, the gateway stops the session. There is no
detaching and reattaching.

## Layout

| Module | What it does |
| --- | --- |
| `src/listen` | Binds the socket or port, checks the folder, writes the token |
| `src/service` | The four calls, admission, and stopping everything on shutdown |
| `src/session` | One session over one call: events out, acknowledgements and input in |
| `src/index` | `createRuntimes`: the drivers as a module, for `"mode": "integrated"` |
| `src/runtimes` | Builds the drivers for a session. Its imports from `@aof/execution` are what has to go before this moves out |

## Keeping it small

`test/arch/gateway/acd-agent-gateway-stays-small.test.mjs` names every dependency, loaded module and
call the service has, and which AOF module may run it. The lists are compared exactly. To grow the
gateway, edit the list and say why.

## Tests

`yarn workspace @aof/agent-gateway-service test`

`test/conformance.test.mjs` runs the same scenarios three ways: integrated, over a socket, and over a
port. `packages/core/test/agent-gateway.test.mjs` covers the setting, the module and `aof mesh gateway`. A new way of reaching the gateway is one more entry in `ROUTES`, and is ready when the same
scenarios pass. The tests use stand-in executables and start no real agent.
