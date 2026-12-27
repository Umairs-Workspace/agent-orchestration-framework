#!/usr/bin/env node
// The push keys of the container that keeps the work repository: lines of its authorized_keys.
// Usage: git-host-keys.mjs <add|list|remove> [title or id] [key] -- <ssh words>
import { execFileSync } from "node:child_process";

const split = process.argv.indexOf("--");
const [verb, first, key] = process.argv.slice(2, split);
const ssh = (command, input = "") => execFileSync("ssh", [...process.argv.slice(split + 1), command], { encoding: "utf8", input });
const title = (line) => line.trim().split(" ").at(-1);
const file = ".ssh/authorized_keys";
if (verb === "add") { ssh(`flock .ssh/lock sh -c "cat >> ${file}"`, `${key}\n`); process.stdout.write(first); }
if (verb === "list") process.stdout.write(JSON.stringify(ssh(`cat ${file}`).split("\n").filter((line) => title(line).startsWith("aof-cloud:")).map((line) => ({ id: title(line), title: title(line) }))));
if (verb === "remove") ssh(`flock .ssh/lock sed -i '/ ${first}$/d' ${file}`);
