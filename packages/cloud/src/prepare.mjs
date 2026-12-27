// Getting a machine ready (ADR-005). Each step skips what is already there, so moving one into the pool's
// image needs no change here. A failure names its step.
import { commandError } from "@aof/contracts/error";

export const HOME = ".aof-cloud";

// The lowest Node with an unflagged node:sqlite, which aof needs.
const AOF_NODE = "22.13.0";

// A Node beside the machine's own, never instead of it: a project's commands keep the Node they expect.
const INSTALL_NODE = `
node_fits() { "$1" -e 'const [a,b]=[process.versions.node,process.argv[1]].map(v=>v.split(".").map(Number));process.exit(a[0]===b[0]&&(b.length<3||a.join()===b.join())?0:1)' "$2" 2>/dev/null; }
install_node() {
  want=$1; dir=$2
  if [ -x "$dir/bin/node" ] && node_fits "$dir/bin/node" "$want"; then return; fi
  case "$(uname -m)" in x86_64) arch=x64 ;; aarch64|arm64) arch=arm64 ;; *) echo "no Node build for $(uname -m)" >&2; exit 1 ;; esac
  case "$want" in *.*) from="v$want" ;; *) from="latest-v$want.x" ;; esac
  work=$(mktemp -d)
  curl -fsSL --retry 3 "https://nodejs.org/dist/$from/SHASUMS256.txt" -o "$work/sums"
  file=$(awk '{print $2}' "$work/sums" | grep -E "^node-v[0-9.]+-linux-$arch.tar.xz$" | head -1)
  curl -fsSL --retry 3 "https://nodejs.org/dist/$from/$file" -o "$work/$file"
  (cd "$work" && grep " $file\\$" sums | sha256sum -c --quiet -)
  rm -rf "$dir"; mkdir -p "$dir"
  tar -xJf "$work/$file" -C "$dir" --strip-components=1
  rm -rf "$work"
}`;

const STEPS = {
  node: `
if "$root/node/bin/node" -e 'require("node:sqlite")' 2>/dev/null; then exit 0; fi
if own=$(command -v node) && "$own" -e 'const [a,b]=[process.versions.node,process.argv[1]].map(v=>v.split(".").map(Number));process.exit(a[0]>b[0]||(a[0]===b[0]&&a[1]>=b[1])?0:1)' "$1"; then
  mkdir -p "$root/node/bin"; ln -sfn "$(readlink -f "$own")" "$root/node/bin/node"; exit 0
fi
install_node "$2" "$root/node"`,

  "claude-code": `
want=$1
if command -v claude >/dev/null && claude --version 2>/dev/null | grep -qF "$want"; then exit 0; fi
if [ -x "$root/bin/claude" ] && "$root/bin/claude" --version 2>/dev/null | grep -qF "$want"; then exit 0; fi
npm=$(command -v npm || echo "$root/node/bin/npm")
PATH="$PATH:$root/node/bin" "$npm" install --global --no-fund --no-audit --prefix "$root/claude" "@anthropic-ai/claude-code@$want" >&2
mkdir -p "$root/bin"; ln -sfn "$root/claude/bin/claude" "$root/bin/claude"
PATH="$PATH:$root/node/bin" "$root/bin/claude" --version | grep -qF "$want"`,

  aof: `
commit=$1; dir="$root/aof"
if [ "$(cat "$dir/.git/aof-cloud-ready" 2>/dev/null)" = "$commit" ]; then exit 0; fi
export PATH="$root/node/bin:$PATH"
cd "$dir"
git checkout --quiet --detach --force "$commit"
node scripts/prepare-worktree.mjs --native >&2
mkdir -p "$root/bin"
printf '#!/bin/sh\\nexec "%s" "%s" "$@"\\n' "$root/node/bin/node" "$dir/packages/core/bin/aof.mjs" > "$root/bin/aof"
chmod +x "$root/bin/aof"
"$root/bin/aof" --version >&2
echo "$commit" > "$dir/.git/aof-cloud-ready"`,

  project: `
dir=$1; branch=$2; commit=$3
cd "$dir"
git checkout --quiet --force -B "$branch" "$commit"
git config user.name "aof cloud"; git config user.email "aof-cloud@localhost"
# The Node a project names is the one its commands get; a project that names none keeps the machine's.
want=$(cat .node-version .nvmrc 2>/dev/null | head -1 | tr -d ' v\\r' || true)
case "$want" in ''|*[!0-9.]*) exit 0 ;; esac
if own=$(command -v node) && node_fits "$own" "$want"; then exit 0; fi
install_node "$want" "$root/project-node"`,

  "project-prepare": `
cd "$1"; shift
export PATH="$root/bin:$root/project-node/bin:$PATH"
"$@" >&2`,

  "claude-setup": `
dir=$1; shift
"$root/node/bin/node" - <<'JS'
const fs = require("node:fs"), file = process.env.HOME + "/.claude.json";
let held = {};
try { held = JSON.parse(fs.readFileSync(file, "utf8")); } catch (error) { if (error.code !== "ENOENT") throw error; }
fs.writeFileSync(file, JSON.stringify({ ...held, hasCompletedOnboarding: true }));
JS
cd "$dir"
"$root/bin/aof" work auto-approve --trust "$@" >&2`,
};

// `make` runs before the git push of a step that sends a repository, because git needs somewhere to send it.
const MAKE_REPOSITORY = `[ -d "$1/.git" ] || { mkdir -p "$1"; git init --quiet "$1"; }`;

export async function prepareMachine({ machine, claudeVersion, nodeVersion, aof, project, log = () => {} }) {
  let step = "reach";
  const run = (script, args = [], timeoutMs = 15 * 60_000) => machine.run(`set -eu\nroot="$HOME/${HOME}"; mkdir -p "$root"\n${INSTALL_NODE}\n${script}`, { args, timeoutMs });
  const begin = (name) => { step = name; log(name); };
  try {
    begin("reach");
    const home = await run(`command -v git curl tar >/dev/null || { echo "git, curl and tar must be installed" >&2; exit 1; }\nprintf %s "$HOME"`, [], 60_000);
    const [aofDir, projectDir] = [`${home}/${HOME}/aof`, `${home}/work/${project.name}`];

    begin("node");
    await run(STEPS.node, [AOF_NODE, nodeVersion]);
    begin("claude-code");
    await run(STEPS["claude-code"], [claudeVersion]);

    begin("aof");
    await run(MAKE_REPOSITORY, [aofDir]);
    await machine.push(aof.dir, aof.commit, aofDir);
    await run(STEPS.aof, [aof.commit], 30 * 60_000);

    begin("project");
    await run(MAKE_REPOSITORY, [projectDir]);
    await machine.push(project.dir, project.commit, projectDir);
    await run(STEPS.project, [projectDir, project.branch, project.commit]);

    if (project.prepare) {
      begin("project-prepare");
      await run(STEPS["project-prepare"], [projectDir, project.prepare.command, ...project.prepare.args ?? []], project.prepare.deadlineMs);
    }
    begin("claude-setup");
    await run(STEPS["claude-setup"], [projectDir, ...project.mcpServers.flatMap((server) => ["--decline", server])]);
    return { home, aofDir, projectDir };
  } catch (error) {
    throw Object.assign(commandError(`Setting up the VM failed at "${step}": ${error.message}`, "cloud-setup-failed", 409), { detail: { step } });
  }
}
