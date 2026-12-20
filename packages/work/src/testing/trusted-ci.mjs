import { createPublicKey, verify } from "node:crypto";
import { lstat, readFile } from "node:fs/promises";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";

const exactFields = (record, names) => record && typeof record === "object" &&
  Object.keys(record).length === names.length && names.every(name => Object.hasOwn(record, name));

function completePass(row) {
  return exactFields(row, ["id", "suite", "total", "passed", "failed", "skipped", "exit", "complete"]) &&
    typeof row.id === "string" && /^[A-Za-z0-9][A-Za-z0-9_-]{0,95}$/u.test(row.id) &&
    Number.isSafeInteger(row.passed) && row.passed > 0 && Number.isSafeInteger(row.skipped) && row.skipped >= 0 &&
    row.total === row.passed + row.skipped && row.failed === 0 && row.exit === 0 && row.complete === true;
}

// The operator places a public key beside the signed receipts, outside every
// worktree. No project-supplied path, trust key, command or ledger write.
export async function trustedCI({ ledger, ref, suites, binding }) {
  if (!ledger?.ok || typeof ledger.store !== "string" || !path.isAbsolute(ledger.store) ||
      typeof ledger.content !== "string" || !/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/u.test(ledger.content) ||
      typeof binding !== "string" || !/^[a-f0-9]{64}$/u.test(binding) || !ref ||
      !Array.isArray(suites) || !suites.length || new Set(suites).size !== suites.length) return [];
  const { environment, content } = ledger;
  if (!environment?.platform || !environment.arch || !Number.isSafeInteger(environment.node) || environment.node < 1) return [];

  const owner = path.dirname(ledger.store);
  const dir = path.join(owner, "trusted-ci");
  const key = path.join(dir, "public.pem");
  const file = path.join(dir, content + ".json");
  try {
    // Reject symlinks back into the checkout, including either parent directory.
    if (!(await lstat(owner)).isDirectory() || !(await lstat(dir)).isDirectory() ||
        !(await lstat(key)).isFile() || !(await lstat(file)).isFile()) return [];
    const pem = await readFile(key, "utf8");
    if (!pem.startsWith("-----BEGIN PUBLIC KEY-----")) return [];
    const publicKey = createPublicKey(pem);
    if (publicKey.asymmetricKeyType !== "ed25519") return [];
    const envelope = JSON.parse(await readFile(file, "utf8"));
    if (!exactFields(envelope, ["payload", "signature"])) return [];
    const { payload, signature } = envelope;
    if (typeof signature !== "string" || !/^[A-Za-z0-9+/]{86}==$/u.test(signature)) return [];
    const bytes = Buffer.from(signature, "base64");
    if (bytes.toString("base64") !== signature ||
        !verify(null, Buffer.from(JSON.stringify(payload)), publicKey, bytes)) return [];

    if (!exactFields(payload, ["version", "source", "item", "content", "binding", "environment", "instant", "suites"]) ||
        payload.version !== 1 || payload.source !== "ci" || payload.item !== ref ||
        payload.content !== content || payload.binding !== binding ||
        !isDeepStrictEqual(payload.environment, environment) ||
        !Array.isArray(payload.suites) || payload.suites.length !== suites.length) return [];
    const instant = payload.instant;
    const time = Date.parse(instant);
    if (!Number.isFinite(time) || time > Date.now() || new Date(time).toISOString() !== instant) return [];

    const expected = new Set(suites);
    const ids = new Set();
    const rows = [];
    for (const row of payload.suites) {
      if (!completePass(row) || !expected.delete(row.suite) || ids.has(row.id)) return [];
      ids.add(row.id);
      rows.push({ id: "ci-" + row.id, instant, source: "ci", item: ref, selected: [row.suite],
        testedContent: content, environment, binding, verifiedCount: row.passed, skippedCount: row.skipped });
    }
    return rows;
  } catch {
    // Missing, unreadable, malformed or unverifiable receipts prove nothing.
    return [];
  }
}
