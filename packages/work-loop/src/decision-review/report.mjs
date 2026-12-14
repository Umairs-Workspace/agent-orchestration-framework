import { constants, open, lstat } from "node:fs/promises";

export const REPORT_BYTES = 64 * 1024;
const fields = ["decisionId", "citation", "affected", "consequence", "question"];
const exact = (value, keys) => value && typeof value === "object" && !Array.isArray(value)
  && Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key));
const text = value => typeof value === "string" && value.trim() && !/[\x00-\x1f\x7f-\x9f]/u.test(value);

// JSON.parse keeps only the last occurrence of a name. Once the closed shapes
// pass, every extra member separator in the original JSON proves a duplicate.
function memberCount(raw) {
  let count = 0, quoted = false;
  for (let i = 0; i < raw.length; i++) {
    if (quoted && raw[i] === "\\") i++;
    else if (raw[i] === '"') quoted = !quoted;
    else if (!quoted && raw[i] === ":") count++;
  }
  return count;
}

export function checkReport(raw, expected, members) {
  const report = JSON.parse(raw);
  const keys = [...Object.keys(expected), "verdict", "findings"];
  if (!exact(report, keys)
      || !Object.entries(expected).every(([key, value]) => report[key] === value)
      || !Array.isArray(report.findings)
      || report.verdict !== (report.findings.length ? "findings" : "clean")) return null;
  for (const finding of report.findings) {
    if (!exact(finding, fields) || !fields.every(field => text(finding[field]))
        || !members.some(member => member.id === finding.decisionId)) return null;
  }
  if (memberCount(raw) !== keys.length + fields.length * report.findings.length) return null;
  return { ...report, status: "complete", members,
    findings: report.findings.map((finding, index) => ({ ...finding, id: "F" + (index + 1) })) };
}

// Bound the actual read as well as the initial size. Never consume a linked handoff.
export async function readReport(file, expected, members) {
  const info = await lstat(file);
  if (!info.isFile() || info.nlink !== 1 || info.size > REPORT_BYTES) return null;
  const handle = await open(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const actual = await handle.stat();
    if (actual.ino !== info.ino || actual.dev !== info.dev || !actual.isFile()) return null;
    const buffer = Buffer.alloc(REPORT_BYTES + 1);
    const { bytesRead } = await handle.read(buffer);
    if (bytesRead !== info.size || bytesRead > REPORT_BYTES) return null;
    return checkReport(new TextDecoder("utf8", { fatal: true }).decode(buffer.subarray(0, bytesRead)), expected, members);
  } finally {
    await handle.close();
  }
}
