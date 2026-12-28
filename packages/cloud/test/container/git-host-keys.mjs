// The push keys of the container that keeps the work repository: lines of its authorized_keys.
import { exec } from "../../src/exec.mjs";

const FILE = ".ssh/authorized_keys";
const title = (line) => line.trim().split(" ").at(-1);

// askKeys([ssh words], ["add" | "list" | "remove", title or id, key]) → { code, stdout, stderr }
export async function askKeys(sshWords, [verb, first, key]) {
  const ssh = (command, input = "") => exec(["ssh", ...sshWords, command], { input });
  if (verb === "remove") return ssh(`flock .ssh/lock sed -i '/ ${first}$/d' ${FILE}`);
  const done = verb === "add" ? await ssh(`flock .ssh/lock sh -c "cat >> ${FILE}"`, `${key}\n`) : await ssh(`cat ${FILE}`);
  if (done.code !== 0) return done;
  return { ...done, stdout: verb === "add" ? first : JSON.stringify(done.stdout.split("\n").filter((line) => title(line).startsWith("aof-cloud:")).map((line) => ({ id: title(line), title: title(line) }))) };
}
