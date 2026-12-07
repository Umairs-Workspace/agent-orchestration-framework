import os from "node:os";
import path from "node:path";
import { chmod, mkdir, readFile, rename, stat, writeFile } from "node:fs/promises";

// The Linear example's transport (219/ADR-004): one `send(document, variables)` over `fetch` to
// Linear's GraphQL endpoint, signed in as the OAuth app with the client-credentials grant. Each
// control node mints its own app token from the credentials file in the executing user's home,
// holds it until `expires_in`, and re-mints once on a 401. No secret or token is ever put into an
// error, a result or a log. Board setup (219/05) signs in with typed credentials before they are
// written. The initiative scopes let AOF file each project under its product (219/ADR-008).
const GRAPHQL_URL = "https://api.linear.app/graphql";
const TOKEN_URL = "https://api.linear.app/oauth/token";
export const SCOPE = "read,write,initiative:read,initiative:write";
// The workspace label group whose label names the repo an item belongs to (219/ADR-008).
export const REPO_GROUP = "Repo";

export class LinearBoardError extends Error {
  constructor(message, { code, status, uncertain = false } = {}) {
    super(message);
    this.code = code;
    this.status = status;
    this.uncertain = uncertain;
  }
}

export function credentialsPath(home = os.homedir()) {
  return path.join(home, ".aof", "credentials", "linear.json");
}

const missing = message => new LinearBoardError(message, { code: "linear-board-auth-missing", status: 401 });
const refused = message => new LinearBoardError(message, { code: "linear-board-auth-refused", status: 401 });

export async function readCredentials(file, platform = process.platform) {
  let text;
  try {
    if (platform !== "win32" && ((await stat(file)).mode & 0o077) !== 0) {
      throw missing(`The Linear credentials file ${file} can be read by other users. Run "chmod 600 ${file}" so only its owner can read it.`);
    }
    text = await readFile(file, "utf8");
  } catch (error) {
    if (error instanceof LinearBoardError) throw error;
    throw missing(`No Linear credentials at ${file}. Create it with the OAuth app's clientId and clientSecret, readable only by its owner.`);
  }
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw missing(`The Linear credentials file ${file} is not valid JSON. It holds {"clientId": …, "clientSecret": …}.`);
  }
  for (const key of ["clientId", "clientSecret"]) {
    if (typeof parsed?.[key] !== "string" || parsed[key] === "") throw missing(`The Linear credentials file ${file} has no ${key}.`);
  }
  return { clientId: parsed.clientId, clientSecret: parsed.clientSecret };
}

// The credentials file and its directory are readable by their owner alone, and the file is
// replaced whole, so a reader never sees half of it.
export async function writeCredentials(file, { clientId, clientSecret }, platform = process.platform) {
  await mkdir(path.dirname(file), { recursive: true, mode: 0o700 });
  if (platform !== "win32") await chmod(path.dirname(file), 0o700);
  const temp = `${file}.${process.pid}.tmp`;
  await writeFile(temp, `${JSON.stringify({ clientId, clientSecret }, null, 2)}\n`, { mode: 0o600 });
  if (platform !== "win32") await chmod(temp, 0o600);
  await rename(temp, file);
}

export function createLinearGraphql({
  request = globalThis.fetch, now = Date.now, home = os.homedir(), platform = process.platform,
  scope = SCOPE, credentials = null,
} = {}) {
  const file = credentialsPath(home);
  let token;
  let pending;

  async function mint() {
    const { clientId, clientSecret } = credentials ?? await readCredentials(file, platform);
    let response;
    try {
      response = await request(new URL(TOKEN_URL), {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(30_000),
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ grant_type: "client_credentials", client_id: clientId, client_secret: clientSecret, scope }).toString(),
      });
    } catch {
      throw new LinearBoardError("The Linear sign-in request failed before a response was received.", { code: "linear-board-transport", uncertain: true });
    }
    if (!response.ok) {
      const error = refused(`Linear refused the app's client-credentials grant (HTTP ${response.status}). Check that the grant is switched on for the app and that ${file} holds its current secret.`);
      error.grantStatus = response.status;
      throw error;
    }
    const reply = await response.json().catch(() => ({}));
    if (typeof reply.access_token !== "string" || !reply.access_token || !(Number(reply.expires_in) > 0)) {
      throw refused("Linear answered the client-credentials grant without a usable token.");
    }
    return { value: reply.access_token, expires: now() + Number(reply.expires_in) * 1000 };
  }

  async function credential() {
    if (token?.expires > now()) return token.value;
    pending ??= mint().then(result => { token = result; }).finally(() => { pending = null; });
    await pending;
    return token.value;
  }

  async function post(value, document, variables) {
    try {
      return await request(new URL(GRAPHQL_URL), {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(30_000),
        headers: { Authorization: `Bearer ${value}`, "Content-Type": "application/json" },
        body: JSON.stringify({ query: document, variables }),
      });
    } catch {
      throw new LinearBoardError("A Linear request failed before a response was received.", { code: "linear-board-transport", uncertain: true });
    }
  }

  // A 401 drops the token and mints once more; a second 401 is the grant's refusal, never a third mint.
  async function send(document, variables = {}) {
    let value = await credential();
    let response = await post(value, document, variables);
    if (response.status === 401) {
      if (token?.value === value) token = undefined;
      value = await credential();
      response = await post(value, document, variables);
      if (response.status === 401) {
        token = undefined;
        throw refused("Linear refused the app's token after one fresh sign-in. The app's secret may have been rotated or revoked.");
      }
    }
    if (!response.ok) {
      // A refused query is a 400 whose body still says why ("Query too complex"); name it.
      const reasons = await response.json().then(body => (body?.errors ?? []).map(entry => entry?.message).filter(Boolean), () => []);
      throw new LinearBoardError(`Linear answered HTTP ${response.status}${reasons.length ? `: ${reasons.join("; ")}` : ""}.`, { code: "linear-board-http", status: response.status, uncertain: response.status >= 500 });
    }
    let reply;
    try {
      reply = await response.json();
    } catch {
      throw new LinearBoardError("Linear returned an unreadable response.", { code: "linear-board-response", uncertain: true });
    }
    if (reply.errors?.length) {
      const error = new LinearBoardError(`Linear refused the request: ${reply.errors.map(entry => entry.message).join("; ")}.`, { code: "linear-board-graphql" });
      error.graphql = reply.errors;
      throw error;
    }
    return reply.data;
  }

  // 219/ADR-007: a diagram's bytes go to the signed URL Linear's file upload returned. That URL is
  // its own credential, so the app's token is never sent with it.
  async function upload(url, bytes, headers) {
    let response;
    try {
      response = await request(new URL(url), { method: "PUT", redirect: "error", signal: AbortSignal.timeout(60_000), headers, body: bytes });
    } catch {
      throw new LinearBoardError("A Linear upload failed before a response was received.", { code: "linear-board-transport", uncertain: true });
    }
    if (!response.ok) throw new LinearBoardError(`Linear's upload answered HTTP ${response.status}.`, { code: "linear-board-upload", status: response.status, uncertain: response.status >= 500 });
  }

  return { send, upload, credentialsPath: file };
}
