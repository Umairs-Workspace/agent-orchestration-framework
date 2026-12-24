import grpc from "@grpc/grpc-js";
import protoLoader from "@grpc/proto-loader";
import descriptor from "./contract.generated.mjs";

// A client and a gateway must share the major version. A minor version only adds.
export const CONTRACT = Object.freeze({ major: 1, minor: 0 });
export const MAX_MESSAGE_BYTES = 16 * 1024 * 1024;
export const CHANNEL_OPTIONS = Object.freeze({
  "grpc.max_receive_message_length": MAX_MESSAGE_BYTES,
  "grpc.max_send_message_length": MAX_MESSAGE_BYTES,
});

const definition = protoLoader.fromJSON(descriptor, { longs: Number, enums: String, defaults: true, arrays: true, objects: true, oneofs: true });
export const AgentGateway = grpc.loadPackageDefinition(definition).agentgateway.v1.AgentGateway;
export { grpc };

// The `*_json` fields: absent and empty both read as nothing.
export const encodeJson = (value) => value === undefined ? "" : JSON.stringify(value);
export function decodeJson(value) {
  return value == null || value === "" ? undefined : JSON.parse(value);
}

// A question is text (Claude) or the runtime's own record (Codex). Both survive the trip unchanged.
export function encodeQuestion(question) {
  if (question == null) return undefined;
  if (typeof question === "string") return { text: question };
  return { text: String(question.text ?? ""), ...(question.token == null ? {} : { token: String(question.token) }), nativeJson: JSON.stringify(question) };
}
export function decodeQuestion(message) {
  if (message == null) return undefined;
  return message.nativeJson ? JSON.parse(message.nativeJson) : message.text;
}

const RESULT_FIELDS = ["outcome", "failureReason", "sessionId", "processStarted", "question"];
export function encodeResult(result) {
  const details = Object.fromEntries(Object.entries(result).filter(([key]) => !RESULT_FIELDS.includes(key)));
  return {
    outcome: String(result.outcome),
    ...(result.failureReason == null ? {} : { failureReason: String(result.failureReason) }),
    ...(result.sessionId == null ? {} : { sessionId: String(result.sessionId) }),
    ...(typeof result.processStarted === "boolean" ? { processStarted: result.processStarted } : {}),
    ...(result.question == null ? {} : { question: encodeQuestion(result.question) }),
    detailsJson: JSON.stringify(details),
  };
}
export function decodeResult(message) {
  return {
    outcome: message.outcome,
    ...(message.failureReason == null ? {} : { failureReason: message.failureReason }),
    sessionId: message.sessionId ?? null,
    ...(message.processStarted == null ? {} : { processStarted: message.processStarted }),
    ...(message.question == null ? {} : { question: decodeQuestion(message.question) }),
    ...decodeJson(message.detailsJson),
  };
}
