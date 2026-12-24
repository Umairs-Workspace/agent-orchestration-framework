// Writes src/contract.generated.mjs from proto/agent_gateway.proto. The descriptor is a module, not a
// file read at run time, so a bundled or single-file install of a caller needs no .proto beside it.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import protobuf from "protobufjs";

const PROTO = new URL("./proto/agent_gateway.proto", import.meta.url);
const OUTPUT = new URL("./src/contract.generated.mjs", import.meta.url);

export function renderContract(source = readFileSync(PROTO, "utf8")) {
  const root = protobuf.parse(source, { keepCase: false }).root;
  return `// Generated from proto/agent_gateway.proto by generate-contract.mjs. Do not edit.\nexport default ${JSON.stringify(root.toJSON(), null, 1)};\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(OUTPUT, renderContract());
  console.log("wrote src/contract.generated.mjs");
}
