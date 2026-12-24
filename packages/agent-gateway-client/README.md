# @aof/agent-gateway-client

How a program reaches the agent gateway: the contract, the connection settings, and a client. It
imports nothing from the rest of this repository.

| Export | What it gives you |
| --- | --- |
| `/connection` | `resolveConnection(setting)`: turns the setting below into an endpoint, or throws |
| `/client` | `openGateway(connection)`: `info`, `session` and the other calls, with coded errors |
| `/runtime-adapter` | `createGatewayRuntimes({ connection })`: the gateway presented as `claude` and `codex` adapters, with the same `drive`, `canResume` and `inspectCapabilities` as the in-process ones |
| `/contract` | The generated service definition and message helpers |

## The setting

```json
{
  "mode": "integrated",
  "module": "../src/my-gateway/index",
  "service": true,
  "use": "macos",
  "connectTimeoutMs": 2000,
  "profiles": {
    "macos": { "endpoint": "unix://~/.agent-gateway/gateway.sock" },
    "windows": { "endpoint": "http://127.0.0.1:4190", "tokenFile": "~/.agent-gateway/token" }
  }
}
```

Every key is optional.

| Key | Meaning |
| --- | --- |
| `mode` | `integrated` (the default) runs sessions inside the calling program. `grpc` sends them to the service. |
| `module` | For `integrated`: the module that provides the runtimes. Left out, the program uses its own. |
| `service` | Whether the desktop app runs the service on this machine. On unless it is `false`, whatever the mode. |
| `use` | Force a profile. Normally left out: Windows takes `windows` and every other system takes `macos`. |
| `profiles` | Where the service listens. The values above are built in. An endpoint must be on this machine, and a port needs a `tokenFile`. |

An unknown key, mode or profile is an error with code `agent-gateway-config-invalid`. A misread
setting must not start work somewhere you did not choose.

### A module

`module` is a path: absolute, or starting with `~/`, `./` or `../`. A relative path starts at the
folder of the file that holds the setting. The extension may be left out. The module exports one
function:

```js
export function createRuntimes({ composePrompt, reportDegrade }) {
  return { claude: { drive, canResume }, codex: { drive, canResume, inspectCapabilities } };
}
```

`drive(brief, options)` runs one session and answers its result, as the adapters in
`@aof/agent-gateway` do. `apps/agent-gateway/src/index.mjs` is a working example.

`resolveConnection` takes a plain object. Which file holds it is the caller's decision.
`schema/connection.schema.json` states the same rules for other languages, and a test keeps the two
in agreement.

## The contract

`proto/agent_gateway.proto` is the source of truth, and what a Rust caller generates from. After
changing it, run `yarn workspace @aof/agent-gateway-client generate` to rebuild the Node descriptor;
a test fails if the two differ.

`RunSession` is one two-way stream per session. The first message is `start`, the last event is
`result`. Three rules matter to anyone writing a client:

- An event with `ack_required` holds the session until you answer it with the same sequence number.
- Ending the call ends the session.
- `*_json` fields carry what one runtime needs beyond the common fields. Pass them through unread.

## Adding another mode

A mode is code, not configuration. Add its name to `GATEWAY_MODES` and the JSON schema, write an
adapter that offers the same three functions as `runtime-adapter`, select it where the caller chooses
(in AOF, `packages/core/src/application/agent-gateway.mjs`), and add it to the conformance test's
`ROUTES` in `apps/agent-gateway`.

## Errors

| Code | Meaning |
| --- | --- |
| `gateway_unavailable` | Nothing is answering, or the token file is missing |
| `gateway_unauthenticated` | The token was refused |
| `gateway_incompatible` | The gateway speaks another major version of the contract |
| `gateway_unsupported_option` | The caller asked for something the contract cannot carry; nothing started |
| `runtime_offline` | The connection was lost while a session was running |

## Tests

`yarn workspace @aof/agent-gateway-client test`
