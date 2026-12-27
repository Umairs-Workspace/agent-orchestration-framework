// A run's own SSH key pair, made and kept in memory (ADR-004, ADR-007). `ssh-keygen` can only write one to a
// file, so the private half is put in OpenSSH's format here, for `ssh-add -` to read.
import { generateKeyPairSync, randomBytes } from "node:crypto";

const text = (value) => { const body = Buffer.from(value); const size = Buffer.alloc(4); size.writeUInt32BE(body.length); return Buffer.concat([size, body]); };
const number = (value) => { const bytes = Buffer.alloc(4); bytes.writeUInt32BE(value); return bytes; };

export function createPushKey(comment) {
  const { d, x } = generateKeyPairSync("ed25519").privateKey.export({ format: "jwk" });
  const [seed, point] = [Buffer.from(d, "base64url"), Buffer.from(x, "base64url")];
  const type = "ssh-ed25519";
  const publicBlob = Buffer.concat([text(type), text(point)]);
  const check = randomBytes(4);
  const secret = Buffer.concat([check, check, text(type), text(point), text(Buffer.concat([seed, point])), text(comment)]);
  const padding = Buffer.from(Array.from({ length: (8 - (secret.length % 8)) % 8 }, (_, index) => index + 1));
  const body = Buffer.concat([Buffer.from("openssh-key-v1\0"), text("none"), text("none"), text(""), number(1), text(publicBlob), text(Buffer.concat([secret, padding]))]);
  const lines = body.toString("base64").match(/.{1,70}/gu).join("\n");
  return {
    publicKey: `${type} ${publicBlob.toString("base64")} ${comment}`,
    privateKey: `-----BEGIN OPENSSH PRIVATE KEY-----\n${lines}\n-----END OPENSSH PRIVATE KEY-----\n`,
  };
}
