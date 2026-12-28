// `cloud` in the machine's own config (ADR-002). Never a project's: that arrives with a clone, and
// these commands run with the operator's sign-ins.
import { readFile } from "node:fs/promises";
import { commandError } from "@aof/contracts/error";

// How long a run may work.
export const DEFAULT_HOURS = 4;
export const MAX_HOURS = 12;

const GITHUB_REPO = /^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/u;
const isObject = (value) => value != null && typeof value === "object" && !Array.isArray(value);

export async function readCloudSetting(configPath) {
  const invalid = (what) => commandError(`${configPath}: ${what}`, "cloud-config-invalid", 400);
  const missing = () => commandError(`This machine is not set up for runs on a pool VM. Add a "cloud" key to ${configPath}; packages/cloud/README.md shows one.`, "cloud-not-configured", 409);
  let text;
  try { text = await readFile(configPath, "utf8"); } catch (error) { if (error.code === "ENOENT") throw missing(); throw error; }
  let cloud;
  try { cloud = JSON.parse(text)?.cloud; } catch (error) { throw invalid(`this is not valid JSON: ${error.message}`); }
  if (cloud === undefined) throw missing();
  if (!isObject(cloud)) throw invalid("cloud must be an object");

  // Values are never echoed: a token pasted where its command belongs must not reach a terminal or a log.
  const command = (value, name, needs = []) => {
    if (!Array.isArray(value) || value.length === 0 || value.some((word) => typeof word !== "string" || word === "")) {
      throw invalid(`${name} must be a command, written as a list of words`);
    }
    for (const word of needs) if (!value.some((entry) => entry.includes(word))) throw invalid(`${name} must use ${word}`);
    return Object.freeze([...value]);
  };

  if (!isObject(cloud.pool)) throw invalid("cloud.pool must be an object");
  const { pool } = cloud;
  const destroy = command(pool.destroy, "cloud.pool.destroy", ["{id}", "{holder}"]);
  if (destroy.some((word) => /^-+f(orce)?$/iu.test(word))) throw invalid("cloud.pool.destroy must not force: it could destroy a VM that someone else holds");
  const ssh = command(typeof pool.ssh === "string" ? [pool.ssh] : pool.ssh, "cloud.pool.ssh");
  if (!/\{(name|id)\}/u.test(ssh.at(-1))) throw invalid("cloud.pool.ssh must end with the VM's address, using {name} or {id}");

  let { workRepo } = cloud;
  if (isObject(workRepo)) {
    if (typeof workRepo.url !== "string" || workRepo.url === "") throw invalid("cloud.workRepo.url must be a git address");
    workRepo = Object.freeze({
      url: workRepo.url,
      addKey: command(workRepo.addKey, "cloud.workRepo.addKey"),
      listKeys: command(workRepo.listKeys, "cloud.workRepo.listKeys"),
      removeKey: command(workRepo.removeKey, "cloud.workRepo.removeKey"),
    });
  } else if (typeof workRepo !== "string" || !GITHUB_REPO.test(workRepo)) {
    throw invalid("cloud.workRepo must name a GitHub repository as owner/name");
  }

  return Object.freeze({
    workRepo,
    claudeToken: command(cloud.claudeToken, "cloud.claudeToken"),
    pool: Object.freeze({
      create: command(pool.create, "cloud.pool.create", ["{holder}", "{hours}"]),
      list: command(pool.list, "cloud.pool.list"),
      destroy,
      ssh,
      keepAwake: command(pool.keepAwake, "cloud.pool.keepAwake", ["{minutes}"]),
      requires: pool.requires === undefined ? Object.freeze([]) : command(pool.requires, "cloud.pool.requires"),
    }),
  });
}
