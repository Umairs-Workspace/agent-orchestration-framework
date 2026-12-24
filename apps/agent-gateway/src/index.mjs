// What `agentGateway.module` names: a module that provides the runtimes for the program that loads it.
// `createRuntimes({ composePrompt, reportDegrade })` answers one adapter per runtime, each with
// `drive`, `canResume` and, where the CLI offers a catalogue, `inspectCapabilities`.
export { createSessionRuntimes as createRuntimes } from "./runtimes.mjs";
